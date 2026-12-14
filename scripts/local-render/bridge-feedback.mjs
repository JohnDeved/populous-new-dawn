import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import hud from '../../app/original-hud.json' with { type: 'json' }
import { minimapPick } from '../../app/minimap.ts'
import { minimapInput } from '../../qa/erosion-ordinary/minimap-input.mjs'
import { readMission10Minimap } from '../tutorial-browser/mission10-input.mjs'

function findHead(id) {
  const s = globalThis.testScene,
    canvas = s.renderer.domElement,
    rect = canvas.getBoundingClientRect()
  const h = s.world.shrines.find(head => head.id === id),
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
export default async function bridge({ page, openMission, output }) {
  page.setDefaultTimeout(85000)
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
        u = w.units.find(unit => unit.id === 30)
      return {
        turn: w.turn,
        order: w.lastOrderTurn,
        paused: w.paused,
        mask: w.inputMask,
        selected: w.selected,
        shaman: u && [u.hp, u.x, u.z, u.work, u.target],
        bridge: w.shots.bridge,
        mode: w.mode,
        speed: w.speed,
        route: w.routeNotice,
        stats: w.stats.bridges,
        history: w.messages.tutorialHistory ?? 0,
        cues: w.sounds.filter(e => [128, 171, 41].includes(e.cue)).map(e => [e.turn, e.cue]),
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
    const target = await page.evaluate(targetId => {
      const h = globalThis.testScene.world.shrines.find(head => head.id === targetId)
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
      targetId => globalThis.testScene.world.units.find(unit => unit.id === 30).work === targetId,
      id,
      { timeout: 8000 }
    )
    const after = await sample()
    assert.ok(after.order >= hit.turn)
    const expected = 'Worshipping Land Bridge stone head. One follower is enough.'
    await page.waitForFunction(
      message => document.querySelector('[data-order-announcement]')?.textContent === message,
      expected,
      { timeout: 8000 }
    )
    view.accepted = await page.evaluate(() => {
      const w = globalThis.testScene.world
      return {
        cell: w.lastOrderCell,
        text: w.message,
        remaining: w.messageUntil - w.time,
        serial: w.orderAnnouncementSerial,
        work: w.units.find(unit => unit.id === 30).work,
        banner: !!document.querySelector('.world-message'),
        notice: w.routeNotice,
      }
    })
    save()
    assert.equal(view.accepted.cell, 57091)
    assert.equal(view.accepted.text, expected)
    assert.ok(view.accepted.remaining > 0)
    assert.ok(view.accepted.serial > 0)
    assert.equal(view.accepted.work, id)
    assert.equal(view.accepted.banner, false)
    assert.equal(view.accepted.notice, null)
    await page.screenshot({ path: join(output, `head-${id}.png`) })
  }
  await openMission(1, { settleMessages: true })
  await page.waitForFunction(() => globalThis.testScene.world.turn >= 96)
  await button('Pause game').click()
  await button('Select shaman').click({ button: 'right' })
  await settle()
  await page.keyboard.press('-')
  await settle()
  const opening = await sample()
  assert.equal(opening.bridge, 0)
  assert.equal(opening.speed, 1)
  await worship(29)
  for (let i = 0; i < 80; i++) {
    const r = await sample()
    if (r.modal) {
      await page.keyboard.press('Enter')
      continue
    }
    if (r.bridge === 4) break
    assert.equal(r.status, 'playing')
    assert.ok(r.shaman?.[0] > 0)
    await page.waitForFunction(t => {
      const s = globalThis.testScene
      return (
        s.world.turn >= t + 30 ||
        s.messageModal ||
        s.world.shots.bridge === 4 ||
        s.world.status !== 'playing'
      )
    }, r.turn)
  }
  const earned = await sample()
  assert.equal(earned.bridge, 4)
  assert.equal(earned.speed, 1)
  await button('Pause game').click()
  const geometry = await page.evaluate(readMission10Minimap, { x: -5, z: 16 })
  const point = minimapInput(geometry, minimapPick, () => true)
  assert.ok(point)
  await page.mouse.click(point.x, point.y)
  await settle()
  await button('Resume game').click()
  await page.getByRole('button', { name: 'Land Bridge, 4 shots', exact: true }).click()
  const selected = await sample()
  assert.equal(selected.mode, 'bridge')
  const water = await page.evaluate(spellPoint, { x: -5, z: 13 }),
    land = await page.evaluate(spellPoint, { x: -3, z: 11 })
  report.targets = { water, land }
  save()
  await page.mouse.move(water.x, water.y)
  await page.waitForFunction(t => globalThis.testScene.world.turn >= t + 5, selected.turn)
  const hover = await sample()
  assert.equal(hover.route, null)
  assert.equal(hover.bridge, 4)
  assert.equal(hover.mode, 'bridge')
  await page.mouse.click(water.x, water.y)
  const copy = 'Casting on water has no effect.'
  const tooltip = page.locator('.native-route-tooltip')
  const live = page.locator('[data-route-announcement]')
  await tooltip.waitFor({ state: 'visible', timeout: 4500 })
  assert.equal(await tooltip.getAttribute('aria-label'), copy)
  assert.equal(await live.textContent(), copy)
  assert.equal(await page.locator('.world-message').count(), 0)
  const refused = await sample()
  // Target (-5,13) packs to (3,-21) with both low bits cleared.
  assert.deepEqual(refused.route, { flags: 0x8000, message: 597, cell: 0xea02, serial: 1 })
  assert.equal(refused.order, hover.order)
  assert.deepEqual(refused.cues, hover.cues)
  assert.equal(refused.bridge, 4)
  assert.equal(refused.mode, 'bridge')
  assert.equal(refused.history, hover.history)
  const view = () =>
    page.evaluate(() => {
      const s = globalThis.testScene,
        t = document.querySelector('.native-route-tooltip')
      const r = t.getBoundingClientRect()
      return {
        cell: s.tooltip.target,
        fixed: s.tooltip.fixed,
        flags: s.tooltip.flags,
        remaining: s.tooltip.remaining,
        owned: s.tooltipController.routeNotice === s.world.routeNotice,
        before: s.world.lastOrderCell,
        hit: getComputedStyle(t).pointerEvents,
        width: innerWidth,
        height: innerHeight,
        dpr: devicePixelRatio,
        bounds: { x: r.x, y: r.y, w: r.width, h: r.height },
      }
    })
  report.tip = await view()
  save()
  assert.equal(report.tip.cell, 0xea02)
  assert.notEqual(report.tip.before, report.tip.cell)
  assert.equal(report.tip.fixed, 1)
  assert.equal(report.tip.flags, 8)
  assert.ok(report.tip.owned && report.tip.remaining > 0 && report.tip.remaining < 72)
  assert.equal(report.tip.hit, 'none')
  await page.mouse.move(land.x, land.y)
  const moved = await view()
  assert.equal(moved.cell, report.tip.cell)
  assert.deepEqual(moved.bounds, report.tip.bounds)
  const png = await page.screenshot({ path: join(output, 'water.png') })
  report.pixels = await compareWarning(page, png, report.tip)
  save()
  assert.equal(report.pixels.different, 0)
  assert.ok(report.pixels.total > 0)
  await page.waitForFunction(() => globalThis.testScene.world.routeNotice === null)
  await tooltip.waitFor({ state: 'hidden', timeout: 3500 })
  assert.equal(await live.textContent(), '')
  assert.equal(await page.locator('.world-message').count(), 0)
  await page.mouse.click(land.x, land.y)
  const click = await sample()
  assert.equal(click.bridge, 3)
  await page.waitForFunction(t => globalThis.testScene.world.stats.bridges > t, earned.stats, {
    timeout: 20000,
  })
  const paid = await sample()
  assert.equal(paid.stats, earned.stats + 1)
  assert.equal(paid.bridge, 3)
  assert.equal(paid.mode, null)
  assert.equal(paid.active, true)
  assert.deepEqual(
    paid.cues.slice(-3).map(e => e[1]),
    [128, 171, 41]
  )
  await page.waitForFunction(
    () => document.querySelector('[data-order-announcement]')?.textContent === 'Land Bridge cast.',
    null,
    { timeout: 5000 }
  )
  assert.equal(await page.locator('.world-message').count(), 0)
  assert.equal(paid.route, null)
  await page.screenshot({ path: join(output, 'cast.png') })
  await page.waitForFunction(
    () => !globalThis.testScene.world.effects.some(f => f.kind === 'bridge')
  )
  const end = await sample()
  assert.equal(end.bridge, 3)
  assert.equal(end.active, false)
  return {
    earned,
    hover,
    refused,
    click,
    paid,
    end,
    water,
    land,
    tip: report.tip,
    pixels: report.pixels,
  }
}

function spellPoint(target) {
  const s = globalThis.testScene,
    canvas = s.renderer.domElement,
    r = canvas.getBoundingClientRect(),
    at = s.screen(target)
  const cx = Math.round(r.left + ((at.x + 1) * r.width) / 2),
    cy = Math.round(r.top + ((1 - at.y) * r.height) / 2)
  const attempts = []
  for (let dy = -40; dy <= 45; dy += 2)
    for (let dx = -25; dx <= 25; dx += 2) attempts.push([dx, dy])
  attempts.sort(([x, y], [u, v]) => x * x + y * y - u * u - v * v)
  for (const [dx, dy] of attempts) {
    const x = cx + dx,
      y = cy + dy,
      ev = { clientX: x, clientY: y }
    if (
      document.elementFromPoint(x, y) !== canvas ||
      s.picking.pickPerson(ev) !== null ||
      s.pickWorldObject(ev) ||
      s.picking.pick(ev) !== null
    )
      continue
    const p = s.pick(ev)
    if (!p || Math.hypot(p.x - target.x, p.z - target.z) > 0.42) continue
    return { x, y, target, point: p }
  }
  throw new Error(`Cannot see aim ${JSON.stringify({ target, cx, cy })}`)
}

// Reconstruct English 597 with the original HFX corners and F00T3 glyphs,
// independently of the live line wrapping and canvas cache.
async function compareWarning(page, png, { width, dpr: scale, bounds: rect }) {
  const narrow = width === 1024
  assert.ok(narrow || width === 1440 || width === 1600)
  const lines = narrow
    ? [
        [7, 4, 'Casting on water'],
        [24, 23, 'has no effect.'],
      ]
    : [[6, 4, 'Casting on water has no effect.']]
  const glyphs = lines.map(([left, y, line]) => [
    left,
    y,
    [...line].map(c => hud.rects[`f00t3-${c.charCodeAt(0) - 32}`]),
  ])
  assert.deepEqual([rect.w, rect.h], narrow ? [175, 45] : [307, 26])
  return page.evaluate(
    async ({ data, bounds, rows, dpr }) => {
      const { w, h, x: pixelX, y: pixelY } = bounds
      const [frame, font, actual] = await Promise.all(
        ['/original/tooltip-border.png', '/original/hud.png', `data:image/png;base64,${data}`].map(
          async src => {
            const img = new Image()
            img.src = src
            await img.decode()
            return img
          }
        )
      )
      const canvas = document.createElement('canvas')
      canvas.width = w * dpr
      canvas.height = h * dpr
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(actual, -pixelX * dpr, -pixelY * dpr)
      const got = ctx.getImageData(0, 0, w * dpr, h * dpr).data
      ctx.scale(dpr, dpr)
      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = 'rgb(255,37,0)'
      ctx.fillRect(0, 0, w, h)
      for (const y of [0, h - 4])
        for (let x = 4; x < w - 4; x += 4) ctx.drawImage(frame, 4, y ? 8 : 0, 4, 4, x, y, 4, 4)
      for (const x of [0, w - 4]) {
        for (let y = 4; y < h - 4; y += 4) ctx.drawImage(frame, x ? 8 : 0, 4, 4, 4, x, y, 4, 4)
        for (const y of [0, h - 4]) ctx.drawImage(frame, x ? 8 : 0, y ? 8 : 0, 4, 4, x, y, 4, 4)
      }
      for (const [left, y, letters] of rows) {
        let x = left
        for (const g of letters) {
          ctx.drawImage(font, g.x, g.y, g.w, g.h, x, y, g.w, g.h)
          x += g.w
        }
      }
      const expected = ctx.getImageData(0, 0, w * dpr, h * dpr).data
      let different = 0
      for (let i = 0; i < got.length; i += 4)
        if ([0, 1, 2, 3].some(k => got[i + k] !== expected[i + k])) different++
      return { different, total: got.length / 4 }
    },
    { data: png.toString('base64'), rows: glyphs, bounds: rect, dpr: scale }
  )
}
