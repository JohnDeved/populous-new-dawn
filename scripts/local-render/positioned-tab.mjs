import { assertFrame } from './notification-tabs.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { minimapPick } from '../../app/minimap.ts'
import { minimapInput } from '../../qa/erosion-ordinary/minimap-input.mjs'
import { readMission10Minimap } from '../tutorial-browser/mission10-input.mjs'

function findHead(id) {
  const s = globalThis.testScene,
    canvas = s.renderer.domElement,
    rect = canvas.getBoundingClientRect()
  const h = s.world.shrines.find(shrine => shrine.id === id),
    screen = s.screen(h)
  const center = {
    x: rect.left + ((screen.x + 1) * rect.width) / 2,
    y: rect.top + ((1 - screen.y) * rect.height) / 2,
  }
  const deltas = []
  for (let dy = -100; dy <= 45; dy += 2)
    for (let dx = -55; dx <= 55; dx += 2) deltas.push({ dy, dx })
  deltas.sort((a, b) => a.dx * a.dx + a.dy * a.dy - b.dx * b.dx - b.dy * b.dy)
  for (const { dx, dy } of deltas) {
    const x = Math.round(center.x + dx),
      y = Math.round(center.y + dy),
      ev = { clientX: x, clientY: y }
    if (
      document.elementFromPoint(x, y) === canvas &&
      s.picking.pickPerson(ev) === null &&
      s.pickWorldObject(ev)?.id === id
    )
      return { id, x, y, center, selected: [...s.world.selected], turn: s.world.turn }
  }
  throw new Error(
    `Stone Head is not exposed ${JSON.stringify({ id, center, camera: s.viewPoint, turn: s.world.turn })}`
  )
}
export default async function positionedTab({ page, openMission, output }) {
  page.setDefaultTimeout(75000)
  const report = { steps: [], views: [] },
    save = () => writeFileSync(join(output, 'route.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  const settle = () =>
    page.waitForFunction(() => {
      const s = globalThis.testScene
      return !s.cameraMotion.active && !s.viewTransition && !s.resultCamera.active
    })
  async function sample() {
    const r = await page.evaluate(() => {
      const s = globalThis.testScene,
        w = s.world,
        u = w.units.find(unit => unit.id === 54)
      return {
        turn: w.turn,
        order: w.lastOrderTurn,
        paused: w.paused,
        mask: w.inputMask,
        selected: w.selected,
        shaman: u && [u.hp, u.x, u.z, u.work, u.target],
        bridge: w.shrines.find(h => h.id === 55).uses,
        active: w.effects.some(f => f.kind === 'bridge'),
        modal: s.messageModal,
        messages: w.messages.slots.filter(Boolean).map(m => ({
          id: m.stringId,
          serial: m.serial,
          flags: m.flags,
          view: m.view,
          position: m.position,
          height: m.height,
        })),
        status: w.status,
      }
    })
    report.steps.push(r)
    save()
    return r
  }
  async function worship(id) {
    if (await button('Pause game').isVisible()) await button('Pause game').click()
    const target = await page.evaluate(head => {
      const h = globalThis.testScene.world.shrines.find(shrine => shrine.id === head)
      return { x: h.x, z: h.z }
    }, id)
    const geometry = await page.evaluate(readMission10Minimap, target)
    const point = minimapInput(geometry, minimapPick, () => true)
    assert.ok(point)
    const view = { id, geometry, point }
    report.views.push(view)
    save()
    assert.ok(
      await page.evaluate(
        p => document.elementFromPoint(p.x, p.y) === globalThis.testScene.mini,
        point
      )
    )
    await page.mouse.click(point.x, point.y)
    await settle()
    await page.keyboard.press('Escape')
    await button('Select shaman').click()
    const hit = await page.evaluate(findHead, id)
    view.hit = hit
    save()
    await button('Resume game').click()
    await page.mouse.click(hit.x, hit.y)
    await page.waitForFunction(
      head => globalThis.testScene.world.units.find(unit => unit.id === 54).work === head,
      id,
      { timeout: 8000 }
    )
    const after = await sample()
    assert.ok(after.order >= hit.turn)
    await page.screenshot({ path: join(output, `head-${id}.png`) })
  }
  async function wait(id) {
    for (let i = 0; i < 120; i++) {
      const r = await sample()
      if (id === 55 && r.bridge === 1 && !r.active) return r
      if (id === 56 && r.messages.some(m => m.id === 644)) return r
      assert.equal(r.status, 'playing')
      assert.ok(r.shaman?.[0] > 0)
      if (r.modal) {
        await page.keyboard.press('Enter')
        continue
      }
      await page.waitForFunction(t => {
        const s = globalThis.testScene
        return s.world.turn >= t + 24 || s.messageModal || s.world.status !== 'playing'
      }, r.turn)
    }
    throw new Error(`No natural result for ${id}`)
  }
  await openMission(2, { settleMessages: true })
  await page.waitForFunction(() => globalThis.testScene.world.turn >= 122)
  await button('Pause game').click()
  await button('Select shaman').click({ button: 'right' })
  await settle()
  await page.keyboard.press('-')
  await settle()
  await sample()
  await worship(55)
  await wait(55)
  await worship(56)
  const earned = await wait(56)
  const marker = earned.messages.find(message => message.id === 644)
  assert.ok(marker.flags & 0x20)
  assert.deepEqual(marker.view, { cell: 0x60cc, payload: 308 })
  const tab = page.locator(`.campaign-messages details[data-message-serial="${marker.serial}"]`)
  await tab.locator('summary').waitFor({ state: 'visible' })
  await page.waitForFunction(serial => {
    const el = document.querySelector(`[data-message-serial="${serial}"] summary`)
    return el && el.getBoundingClientRect().bottom <= innerHeight
  }, marker.serial)
  if (earned.modal || (await tab.evaluate(n => n.open))) await page.keyboard.press('Enter')
  if (await button('Pause game').isVisible()) await button('Pause game').click()
  await page.mouse.move(1100, 360)
  await button('Resume game').focus()
  await tab.locator('summary img').evaluate(img => img.decode())
  const cdp = await page.context().newCDPSession(page)

  const summary = tab.locator('summary')
  const sibling = page.locator('.campaign-messages details[data-message-serial="0"] summary')
  const pauseTurn = (await sample()).turn
  const shot = async (label, node, bank, dpr, marked) => {
    await node.evaluate(async el => {
      const paths = [...el.querySelectorAll('i')].map(i => getComputedStyle(i).backgroundImage)
      const badge = getComputedStyle(el.querySelector('span'), '::before').backgroundImage
      if (badge !== 'none') paths.push(badge)
      await Promise.all(
        paths.map(async path => {
          const i = new Image()
          i.src = path.slice(5, -2)
          await i.decode()
        })
      )
      await el.querySelector('img').decode()
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    const bounds = await node.boundingBox()
    const { x, y, width, height } = bounds
    const pic = Buffer.from(
      (
        await cdp.send('Page.captureScreenshot', {
          format: 'png',
          clip: { x, y, width, height, scale: 1 },
        })
      ).data,
      'base64'
    )
    writeFileSync(join(output, `${label}.png`), pic)
    assert.deepEqual([pic.readUInt32BE(16), pic.readUInt32BE(20)], [width * dpr, height * dpr])
    assert.equal(await node.locator('img').count(), 1)
    assert.equal(await node.locator('[data-positioned]').count(), Number(marked))
    const icon = marked ? '/original/message.png' : '/original/message-type1.png'
    await assertFrame(page, pic, bank, width, height, dpr, icon, marked)
    assert.equal(await page.evaluate(() => globalThis.testScene.world.turn), pauseTurn)
    report.sizes.push({ label, bank, dpr, bounds, marked })
    save()
  }
  report.sizes = []
  for (const [width, height, deviceScaleFactor, label] of [
    [1024, 768, 1, 'standard'],
    [800, 600, 1, 'compact'],
    [640, 480, 1, 'minimum'],
    [1600, 900, 1, 'wide'],
    [1024, 768, 2, 'retina'],
    [1440, 1000, 1, 'large'],
  ]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile: false,
    })
    await page.waitForFunction(
      ([w, h, d]) => innerWidth === w && innerHeight === h && devicePixelRatio === d,
      [width, height, deviceScaleFactor]
    )
    const advice = page.getByRole('button', { name: /Continue anyway/ })
    if (await advice.isVisible()) await advice.click()
    await page.mouse.move(width - 80, height / 2)
    await button('Resume game').focus()
    await page.waitForFunction(s => {
      const b = document
        .querySelector(`[data-message-serial="${s}"] summary`)
        ?.getBoundingClientRect()
      return b?.top > innerHeight / 2 && b.bottom <= innerHeight
    }, marker.serial)
    const capture = (name, bank) => shot(`${label}-${name}`, summary, bank, deviceScaleFactor, true)
    await capture('tab', 'normal')
    await shot(`${label}-plain`, sibling, 'normal', deviceScaleFactor, false)
    await captureFrame(cdp, join(output, `${label}-scene.png`), width, height, deviceScaleFactor)
    const b = await summary.boundingBox()
    await page.mouse.move(b.x + b.width - 6, b.y + 5)
    assert.equal(await summary.evaluate(el => el.matches(':hover')), true)
    await capture('hover', 'hover')
    await page.mouse.down()
    await capture('down', 'held')
    await page.mouse.up()
    await page.waitForFunction(() => globalThis.testScene.messageModal)
    assert.ok(await tab.evaluate(n => n.open))
    await capture('open', 'held')
    await page.mouse.move(width - 80, height / 2)
    await capture('owner', 'held')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => !globalThis.testScene.messageModal)
  }
  await summary.click()
  await page.waitForFunction(() => globalThis.testScene.messageModal)
  await page.screenshot({ path: join(output, 'open.png') })
  assert.deepEqual(
    await page.evaluate(() => {
      const { target } = globalThis.testScene.cameraMotion
      return { x: target.x, y: target.y }
    }),
    { x: 0xcd00, y: 0x6100 }
  )
  await tab.getByRole('button', { name: 'Dismiss campaign message', exact: true }).click()
  await tab.waitFor({ state: 'detached' })
  const final = await sample()
  assert.deepEqual(
    final.messages.map(m => m.id),
    [641]
  )
  return { earned, pauseTurn, captures: report.sizes.length, final }
}

async function captureFrame(cdp, path, width, height, dpr, clip) {
  const pic = Buffer.from(
    (
      await cdp.send('Page.captureScreenshot', {
        format: 'png',
        clip: clip ? { ...clip, scale: 1 } : { x: 0, y: 0, width, height, scale: 1 },
      })
    ).data,
    'base64'
  )
  assert.deepEqual([pic.readUInt32BE(16), pic.readUInt32BE(20)], [width * dpr, height * dpr])
  writeFileSync(path, pic)
  return pic
}
