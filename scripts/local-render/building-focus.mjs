import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'

// Content rectangle and SHA-256 from check-native-tooltip-layout.py --hud-buildings.
// The 4px outer border is outside the glyph canvas.
const reference = {
  hut: [158, 38, '8bbfbcc52064cfda3dee6a5809ad70fdbf92df5b8da26f65d9d0789d812efd53'],
  guardPost: [236, 38, '90d284aef67ae0294a0ca12cdbf92a4002118619c3f5940040a44c4729f0d4ba'],
}

export default async function ({ page, output }) {
  const events = []
  const record = (event, data) => {
    events.push({ event, data })
    writeFileSync(join(output, 'building-focus.json'), JSON.stringify(events, null, 2))
  }
  await page.setViewportSize({ width: 1024, height: 768 })
  const button = name => page.getByRole('button', { name })
  const hut = button(/^Hut, 3 wood$/),
    guard = button(/^Guard Post, no wood$/)
  const buildings = button(/^buildings B$/)
  async function ready() {
    await bindGame(page)
    await settleOpeningMessages(page)
    const resume = button(/^Resume game$/)
    if (await resume.isVisible()) await resume.click()
    await page.waitForFunction(() => {
      const s = window.testScene
      return !s.cameraMotion.active && !s.world.paused && !s.world.inputMask
    })
    await buildings.click()
  }
  await openCampaignFromMainMenu(page)
  await button(/^Start Mission 1$/).click()
  await ready()
  const observe = () =>
    page.evaluate(() => {
      const s = window.testScene,
        w = s.world
      return {
        turn: w.turn,
        camera: { ...s.cameraPosition },
        motion: s.cameraMotion.active,
        mode: w.mode,
        chain: w.guardPostChain,
        panels: [...s.objectPanels.buildingRecords.keys()],
        huts: w.buildings
          .filter(b => b.kind === 'hut' && b.team === 'blue' && b.hp > 0 && !b.preparation)
          .map(b => ({
            id: b.id,
            x: Math.round((b.x + 8) * 256) & 65535,
            y: Math.round((-b.z - 8) * 256) & 65535,
          })),
        posts: w.secondaryEffects.order
          .map(i => w.secondaryEffects.slots[i])
          .filter(o => o?.kind === 'guardPost')
          .map(o => ({
            x: o.position.x,
            y: o.position.y,
            age: o.age,
            serial: o.serial,
            slot: w.secondaryEffects.slots.indexOf(o),
          })),
      }
    })
  const turns = async n => {
    const start = await page.evaluate(() => window.testScene.world.turn)
    await page.waitForFunction(end => window.testScene.world.turn >= end, start + n)
  }
  for (const [id, control, label] of [
    ['hut', hut, 'Hut: Left-click select. Right-click zoom to Huts.'],
    ['guardPost', guard, 'Guard Post: Left-click select. Right-click zoom to Guard Posts.'],
  ]) {
    assert.equal(await control.getAttribute('title'), null)
    await expect(control).toHaveAccessibleDescription(
      id === 'hut'
        ? 'With battlefield focus, Space rotates the plan. Right-click to focus on your huts.'
        : 'Ctrl-click the battlefield to keep placing. Right-click to focus on your Guard Posts.'
    )
    await control.hover()
    await page.waitForFunction(label => {
      const s = window.testScene
      return (
        s.tooltipController.output?.kind === 'hud' &&
        !s.tooltipElement.hidden &&
        s.tooltipElement.getAttribute('aria-label') === label
      )
    }, label)
    const bitmap = await page.evaluate(async () => {
      const c = window.testScene.tooltipCanvas
      const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      return [
        c.width,
        c.height,
        Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b =>
          b.toString(16).padStart(2, '0')
        ).join(''),
      ]
    })
    await page.screenshot({ path: join(output, id + '.png') })
    record(id, bitmap)
    assert.deepEqual(bitmap, reference[id])
  }
  const tower = button(/^Guard Tower,/)
  await expect(tower).toBeDisabled()
  await expect(tower).toHaveAccessibleDescription('')
  assert.equal(await tower.getAttribute('title'), null)
  await tower.hover({ force: true })
  await turns(22)
  assert.equal(await page.evaluate(() => window.testScene.tooltipElement.hidden), true)
  const empty = await observe()
  assert.equal(empty.posts.length, 0)
  await guard.click({ button: 'right' })
  await turns(3)
  assert.deepEqual((await observe()).camera, empty.camera)

  const rect = await page.locator('.world-viewport canvas.battlefield').boundingBox()
  for (const [dx, dy] of [
    [-65, 40],
    [50, -56],
  ]) {
    await guard.click()
    await expect(guard).toHaveAttribute('aria-pressed', 'true')
    const x = rect.x + rect.width / 2 + dx,
      y = rect.y + rect.height / 2 + dy
    await page.mouse.move(x, y)
    await turns(2)
    await page.mouse.click(x, y)
    await expect(guard).toHaveAttribute('aria-pressed', 'false')
  }
  await turns(3)
  const stock = await observe()
  record('stock', stock)
  assert.equal(stock.huts.length, 2)
  assert.equal(stock.posts.length, 2)
  assert.ok(stock.posts.every(p => p.age > 0))
  const nearest = state => {
    const distance = ({ x, y }) =>
      Math.floor(Math.hypot(((x - state.camera.x) << 16) >> 16, ((y - state.camera.y) << 16) >> 16))
    return [...state.huts].sort((a, b) => distance(a) - distance(b))
  }
  async function check(control, target, name) {
    await control.hover()
    const before = await observe()
    await page.mouse.down({ button: 'right' })
    try {
      await turns(17)
      const held = await observe()
      record(name + '-held', held)
      assert.equal(held.motion, 0)
      assert.deepEqual(held.camera, { x: target.x, y: target.y, angle: before.camera.angle })
      if (control === hut) assert.ok(held.panels.includes(target.id))
      await page.screenshot({ path: join(output, name + '.png') })
    } finally {
      await page.mouse.up({ button: 'right' })
    }
    await turns(4)
    const after = await observe()
    record(name + '-released', after)
    assert.equal(after.motion, 0)
    assert.deepEqual(after.camera, { x: target.x, y: target.y, angle: before.camera.angle })
    assert.equal(after.mode, null)
    assert.deepEqual(after.chain, before.chain)
  }
  const [first, second] = nearest(stock)
  await check(hut, first, 'first-hut')
  await check(guard, stock.posts[0], 'first-post')
  await page.keyboard.press('Home')
  await page.keyboard.press('Insert')
  await check(hut, second, 'second-hut')
  await check(guard, stock.posts[1], 'second-post')
  await button(/^Game settings$/).click()
  await button(/^Save Game$/).click()
  await button(/^Save checkpoint$/).click()
  await page.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await button(/^Load Game$/).click()
  await ready()
  const loaded = await observe()
  record('loaded', loaded)
  assert.deepEqual(loaded.huts, stock.huts)
  // 004ee300 rebuilds the list in descending physical slot order on Load.
  const identity = ({ serial, slot, x, y }) => ({ serial, slot, x, y })
  const restored = stock.posts.map(identity).sort((a, b) => b.slot - a.slot)
  assert.deepEqual(loaded.posts.map(identity), restored)
  await check(hut, nearest(loaded)[0], 'loaded-hut')
  await check(guard, restored[0], 'loaded-post')
  await check(guard, restored[1], 'loaded-next-post')
  await hut.click()
  await expect(hut).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(hut).toHaveAttribute('aria-pressed', 'false')
  return events
}
