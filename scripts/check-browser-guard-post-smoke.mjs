// Mission 1, ordinary panel and ground input. Control only camera, draw
// timestamps and a reversible visibility comparison in a disposable profile.
import { chromium } from '@playwright/test'
import {
  bindGame,
  openGame,
  settleOpeningMessages,
  clearSelectionWithEscape,
} from './browser-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out, 'Supply a destination directory')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 1)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await clearSelectionWithEscape(page)
  await page.evaluate(() => {
    const s = window.testScene
    cancelAnimationFrame(s.frame)
    s.focus(s.world.units.find(u => u.kind === 'shaman' && u.team === 'blue'))
    s.startGroundView(3)
    for (let i = 0; i < 18; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
  })
  page.setDefaultTimeout(7500)
  await page
    .locator('.dock-tabs')
    .getByRole('button', { name: /^buildings/i })
    .click({ timeout: 5000 })
  await page
    .getByRole('button', { name: 'Guard Post, no wood', exact: true })
    .click({ timeout: 5000 })
  const rect = await page.locator('.world-viewport canvas.battlefield').boundingBox()
  let placed
  for (const [x, y] of [
    [60, 80],
    [-65, 40],
    [50, -56],
    [-48, -53],
    [93, 45],
    [-94, 83],
  ]) {
    await page.mouse.click(rect.x + rect.width / 2 + x, rect.y + rect.height / 2 + y)
    placed = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world
      const post = w.secondaryEffects.slots.find(p => p?.kind === 'guardPost')
      return { post, mode: w.mode, turn: w.turn, paused: w.paused, mask: w.inputMask }
    })
    if (placed.post) break
    if (placed.mode !== 'guardPost')
      await page.getByRole('button', { name: 'Guard Post, no wood', exact: true }).click()
  }
  assert.ok(placed.post)
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.mouse.move(1100, 810)
  const rows = []
  for (let i = 0; i < 22; i++) {
    const r = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world
      s.animate(s.previous + 1000 / 12)
      cancelAnimationFrame(s.frame)
      const smoke = w.secondaryEffects.slots.filter(p => p?.kind === 'guardPostSmoke')
      return {
        turn: w.turn,
        posts: s.guardPostMeshes?.size,
        smoke: smoke.map(p => [
          p.serial,
          p.counter,
          p.position.speed,
          p.position.h,
          p.position.remaining,
          p.position.object,
          p.position.f1,
        ]),
        draws: [...s.hutSmokePuffs]
          .filter(([, g]) => g.name === 'guard-post-smoke' && g.visible && g.parent === s.objects)
          .map(([id]) => id),
      }
    })
    if (i === 5 || i === 15)
      r.pixels = await page.evaluate(() => {
        const s = window.testScene,
          gl = s.renderer.getContext()
        const draw = () => {
          s.view.painter.render(s.renderer, s.scene, s.camera)
          const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
          gl.readPixels(
            0,
            0,
            gl.drawingBufferWidth,
            gl.drawingBufferHeight,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            data
          )
          return data
        }
        const groups = [...s.hutSmokePuffs.values()].filter(g => g.name === 'guard-post-smoke')
        const visible = draw()
        for (const g of groups) g.visible = false
        const hidden = draw()
        for (const g of groups) g.visible = true
        const restored = draw()
        let diff = 0,
          repeat = 0
        for (let i = 0; i < visible.length; i += 4) {
          if (
            visible[i] !== hidden[i] ||
            visible[i + 1] !== hidden[i + 1] ||
            visible[i + 2] !== hidden[i + 2]
          )
            diff++
          if (
            visible[i] !== restored[i] ||
            visible[i + 1] !== restored[i + 1] ||
            visible[i + 2] !== restored[i + 2]
          )
            repeat++
        }
        return { diff, repeat }
      })
    rows.push(r)
    assert.deepEqual(
      r.draws.toSorted((a, b) => a - b),
      r.smoke.map(([id]) => id).toSorted((a, b) => a - b)
    )
    assert.equal(r.posts, 1)
    assert.ok(r.smoke.length <= 4)
    if (r.pixels) {
      assert.ok(r.pixels.diff > 0, 'visible smoke must contribute actual pixels')
      assert.equal(r.pixels.repeat, 0)
    }
    if (i === 5 || i === 15) await page.screenshot({ path: out + '/post-' + i + '.png' })
  }
  writeFileSync(out + '/smoke.json', JSON.stringify({ placed, rows, errors }))
  const first = rows.find(r => r.smoke.length)?.smoke[0][0]
  assert.ok(first)
  assert.deepEqual(
    rows.flatMap(r => r.smoke.filter(p => p[0] === first).map(p => p.slice(4, 6))),
    [
      [4, 314],
      [3, 314],
      [2, 314],
      [1, 314],
      [3, 318],
      [2, 318],
      [1, 318],
    ]
  )
  console.log(
    'Smoke pixels',
    rows.filter(r => r.pixels).map(r => r.pixels)
  )
  const smokeState = () =>
    page.evaluate(() => {
      const w = window.testStore.getWorld()
      return {
        turn: w.turn,
        smoke: w.secondaryEffects.slots.filter(p => p?.kind === 'guardPostSmoke'),
      }
    })
  await page.keyboard.press('Space')
  const paused = await smokeState()
  await page.evaluate(() => {
    const s = window.testScene
    s.animate(s.previous + 250)
    cancelAnimationFrame(s.frame)
  })
  assert.deepEqual(await smokeState(), paused)
  assert.ok(paused.smoke.length > 0)
  assert.equal(await page.evaluate(() => window.testScene.world.paused), true)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const button = name => menu.getByRole('button', { name, exact: true })
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await page.waitForFunction(() => window.testStore.hasCheckpoint())
  if (await button('Back').isVisible()) await button('Back').click()
  await button('Load Game').click()
  await page.evaluate(() => {
    const store = window.testStore,
      old = store.getWorld()
    const stop = store.subscribe(() => {
      const w = store.getWorld()
      if (w === old) return
      window.restoredSmoke = structuredClone({
        turn: w.turn,
        smoke: w.secondaryEffects.slots.filter(p => p?.kind === 'guardPostSmoke'),
      })
      stop()
    })
  })
  await button('Load checkpoint').click()
  await bindGame(page)
  const loaded = await page.evaluate(() => window.restoredSmoke)
  assert.deepEqual(loaded, paused)
  console.log('Restored', loaded.turn, loaded.smoke.length)
  await page.waitForFunction(() => window.testScene.world.turn > window.restoredSmoke.turn + 8)
  const later = await smokeState()
  assert.ok(
    later.smoke.length > 0 && later.smoke.every(p => !loaded.smoke.some(q => q.serial === p.serial))
  )
  console.log('Running', later.turn, later.smoke.length)
  writeFileSync(out + '/checkpoint.json', JSON.stringify({ paused, loaded, later }))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
