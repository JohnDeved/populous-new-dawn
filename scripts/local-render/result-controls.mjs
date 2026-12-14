import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { meleeCameraInput } from '../tutorial-browser/melee-attack.mjs'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { captureFrame, assertGlyphPixels } from './atlas-glyphs.mjs'
import art from '../../app/original-result-ui.json' with { type: 'json' }

function groundHit() {
  const s = globalThis.testScene,
    canvas = s.renderer.domElement,
    rect = canvas.getBoundingClientRect()
  for (const [x, z] of [
    [1, -29],
    [3, -23],
    [7, -27],
    [-4, -27],
    [9, -27],
  ]) {
    const screen = s.screen({ x, z })
    for (let dy = -12; dy <= 12; dy += 4)
      for (let dx = -12; dx <= 12; dx += 4) {
        const px = Math.round(rect.left + ((screen.x + 1) * rect.width) / 2 + dx)
        const py = Math.round(rect.top + ((1 - screen.y) * rect.height) / 2 + dy)
        const ev = { clientX: px, clientY: py }
        if (
          document.elementFromPoint(px, py) !== canvas ||
          s.pickUnit(ev) ||
          s.picking.pickPerson(ev) ||
          s.pickWorldObject(ev) ||
          s.picking.pick(ev) !== null
        )
          continue
        const p = s.pick(ev)
        if (!p || Math.hypot(p.x - x, p.z - z) > 0.42) continue
        return { x: px, y: py, point: { x: p.x, z: p.z } }
      }
  }
  throw new Error('No dry ground hit')
}

function state() {
  const s = globalThis.testSceneRef.current,
    w = globalThis.testStore.getWorld(),
    actor = w.units.find(u => u.kind === 'shaman' && u.team === 'blue' && !u.ghost)
  return {
    turn: w.turn,
    level: w.outcome.level,
    phase: w.status,
    position: actor && [actor.x, actor.z, actor.hp, actor.id],
    blue: w.castingTribes[0].flags,
    orders: w.lastOrderTurn,
    respawn: w.respawn,
    paused: w.paused,
    mask: w.inputMask,
    history: w.messages.tutorialHistory ?? 0,
    hints: w.messages.slots.filter(m => m?.stringId === 593).length,
    modal: s?.messageModal,
    flyby: w.flyby.flags,
    followers: w.units.filter(u => u.team === 'blue' && u.hp > 0).length,
    chimes: w.sounds.filter(e => e.cue === 227 && e.turn > 0).map(e => e.turn),
  }
}
// Real Mission 22 loss through a minimap visit and a dry ordinary Move.
export default async function result({ openMission, page, output }) {
  page.setDefaultTimeout(75000)
  const report = { steps: [], captures: [] },
    save = () => writeFileSync(join(output, 'result.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  const settle = () =>
    page.waitForFunction(() => {
      const s = globalThis.testScene
      return !s.cameraMotion.active && !s.viewTransition && !s.resultCamera.active
    })
  const capture = async () => {
    const r = await page.evaluate(state)
    report.steps.push(r)
    save()
    return r
  }
  await openMission(22, { settleMessages: true })
  if (await button('Pause game').isVisible()) await button('Pause game').click()
  const shaman = button('Select shaman')
  await shaman.click({ button: 'right' })
  await settle()
  await page.keyboard.press('-')
  await settle()
  const map = await page.evaluate(() => {
    const s = globalThis.testScene,
      r = s.mini.getBoundingClientRect()
    return {
      width: s.mini.width,
      height: s.mini.height,
      rect: { x: r.x, y: r.y, width: r.width, height: r.height },
      center: {
        x: Math.round((s.viewPoint.x + 8) * 256),
        y: Math.round((-s.viewPoint.z - 8) * 256),
      },
      heading: Math.round((s.cameraBearing * 1024) / Math.PI),
      target: { x: (1 + 8) * 256, y: (29 - 8) * 256 },
    }
  })
  const q = meleeCameraInput(map)
  await page.mouse.click(q.x, q.y)
  await settle()
  await page.keyboard.press('Escape')
  await shaman.click()
  const before = await capture()
  assert.equal(before.followers, 1)
  assert.equal(before.blue & 65536, 65536)
  const hit = await page.evaluate(groundHit)
  report.hit = hit
  save()
  await button('Resume game').click()
  await page.mouse.click(hit.x, hit.y)
  const order = await capture()
  assert.ok(order.orders >= before.turn)
  await page.screenshot({ path: join(output, 'approach.png') })
  await page.waitForFunction(
    t => {
      const s = globalThis.testScene,
        w = s.world
      return w.status !== 'playing' || s.messageModal || w.turn > t + 840
    },
    order.turn,
    { timeout: 125000 }
  )
  const end = await capture()
  assert.equal(end.phase, 'lost')
  assert.equal(end.followers, 0)
  assert.equal(end.history & 0x1000, 0)
  assert.equal(end.hints, 0)
  assert.equal(end.respawn, 0)
  assert.deepEqual(end.chimes, [])
  const screen = page.locator('[data-original-result][data-font-ready=true]')
  await screen.waitFor()
  await screen.getByRole('heading', { name: 'Level Lost' }).waitFor({ state: 'attached' })
  assert.equal(await screen.getByRole('group', { name: /: unavailable$/ }).count(), 9)
  const restart = screen.getByRole('button', { name: 'Restart Level', exact: true })
  const select = screen.getByRole('button', { name: 'Select Level', exact: true })
  await restart.waitFor()
  await select.waitFor()
  assert.equal(await select.getAttribute('aria-keyshortcuts'), 'Space')
  const prompt = screen.getByRole('img', { name: 'Press Space Bar', exact: true })
  await prompt.waitFor({ state: 'visible' })
  await prompt.waitFor({ state: 'hidden' })
  await prompt.waitFor({ state: 'visible' })
  const cdp = await page.context().newCDPSession(page)
  try {
    for (const [w, h, dpr, scale] of [
      [1440, 1000, 1, 2],
      [1024, 768, 1],
      [800, 600, 1, 1],
      [640, 480, 1],
      [1600, 900, 1],
      [1024, 768, 2, 3],
    ]) {
      const id = `${w}x${h}-${dpr}`
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: dpr,
        mobile: false,
      })
      await page.waitForFunction(
        ([x, y, d]) => innerWidth === x && innerHeight === y && devicePixelRatio === d,
        [w, h, dpr]
      )
      const advisory = page.getByRole('button', { name: /Continue anyway/ })
      if (await advisory.isVisible()) await advisory.click()
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      )
      await page.mouse.move(w - 8, 20)
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[data-original-result] button')].every(
          b => !b.matches(':hover')
        )
      )
      // Wait for a new blink so a resize near the end of one phase cannot
      // leave a correct prompt just outside the screenshot.
      await prompt.waitFor({ state: 'hidden' })
      const layout = await page
        .waitForFunction(() => {
          const el = document.querySelector('[data-original-result]')
          const label = el.querySelector('[aria-label="Press Space Bar"]')
          if (!label) return null
          const box = e => {
            const r = (e ?? el).getBoundingClientRect()
            return [r.left, r.top, r.right, r.bottom]
          }
          const c = el.querySelector('[aria-label="Browser result controls"]')
          return {
            screen: box(),
            panel: box(el.querySelector('section')),
            controls: box(c),
            notice: c.querySelector('p').textContent,
            press: box(label),
            letters: label.querySelectorAll('i').length,
            foreground: getComputedStyle(c).backgroundColor,
            buttons: [...c.querySelectorAll('button')].map(b => [
              b.textContent,
              box(b),
              b.querySelectorAll('i').length,
              getComputedStyle(b).borderImageSource,
            ]),
            skip: !!document.querySelector('.skip-introduction'),
            glyphs: c.querySelectorAll('p i').length,
            overflow: [...c.querySelectorAll('p,button')].map(e => [
              e.scrollWidth - e.clientWidth,
              e.scrollHeight - e.clientHeight,
            ]),
          }
        })
        .then(handle => handle.jsonValue())
      const frame = { id, ...layout }
      report.captures.push(frame)
      const image = await captureFrame(cdp, join(output, `${id}.png`), w, h, dpr)
      save()
      // The panel can also be fitted at fractional scale. Only compare
      // source pixels when each texel occupies a whole number of pixels.
      if (scale) {
        const [left, top, right, bottom] = layout.press.map(px => px * dpr)
        assert.deepEqual([right - left, bottom - top], [138 * scale, 19 * scale])
        const glyphs = Array.from('Press Space Bar', c => art.font.rects[c.charCodeAt(0) - 32])
        frame.pixels = await assertGlyphPixels(page, image, {
          atlas: '/original/result-font.png',
          glyphs,
          width: 138,
          height: 19,
          scale,
          left,
          top,
        })
        assert.equal(frame.pixels.opaque, 861 * scale * scale)
        save()
      }
      assert.ok(layout.panel[3] <= layout.press[1] + 1)
      assert.ok(layout.press[3] <= layout.controls[1] - 1)
      assert.equal(layout.letters, 'Press Space Bar'.length)
      assert.ok(
        Math.abs(layout.press[0] + layout.press[2] - (layout.panel[0] + layout.panel[2])) <= 2
      )
      assert.equal(layout.skip, false)
      assert.equal(layout.notice, '- = statistics not yet recorded')
      assert.equal(layout.glyphs, '- = statisticsnot yet recorded'.length)
      assert.equal(layout.foreground, 'rgba(0, 0, 0, 0)')
      assert.equal(layout.buttons.length, 2)
      for (const [extraX, extraY] of layout.overflow) {
        assert.ok(extraX <= 1 && extraY <= 1, JSON.stringify(layout))
      }
      for (const [text, box, letters, border] of layout.buttons) {
        assert.equal(letters, text.length)
        assert.ok(border.includes('/original/hud-button.png'))
        assert.ok(
          await page.evaluate(
            ([x, y, r, b]) =>
              !!document
                .elementFromPoint((x + r) / 2, (y + b) / 2)
                ?.closest('[data-original-result] button'),
            box
          )
        )
        assert.ok(
          box[0] >= layout.screen[0] - 1 &&
            box[2] <= layout.screen[2] + 1 &&
            box[1] >= 0 &&
            box[3] <= h
        )
      }
    }
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride')
    await cdp.detach()
  }
  // Click empty panel space so the browser does not deliver Space to a HUD button.
  await screen.locator('section').click({ position: { x: 12, y: 12 } })
  assert.equal(
    await page.evaluate(() => !!document.activeElement?.closest('button,dialog,summary')),
    false
  )
  const selector = page.getByRole('dialog', { name: 'Start game', exact: true })
  const roundTrip = async source => {
    await selector.waitFor({ state: 'visible' })
    const opened = await capture()
    assert.equal(opened.paused, true)
    assert.equal(opened.phase, 'lost')
    await page.keyboard.press('Escape')
    await selector.waitFor({ state: 'hidden' })
    await screen.waitFor({ state: 'visible' })
    await page.waitForFunction(t => {
      const w = globalThis.testStore.getWorld()
      return !w.paused && w.turn > t
    }, opened.turn)
    const resumed = await capture()
    assert.equal(resumed.phase, 'lost')
    assert.equal(resumed.level, 22)
    report[source] = [opened.turn, resumed.turn]
    save()
  }
  await page.keyboard.press('Space')
  await roundTrip('space')
  const skin = async (name, suffix) => {
    await page.waitForFunction(
      s =>
        getComputedStyle(
          document.querySelector('[data-original-result] button')
        ).borderImageSource.includes(`/original/hud-button${s}.png`),
      suffix
    )
    await page.evaluate(async s => {
      const i = new Image()
      i.src = `/original/hud-button${s}.png`
      await i.decode()
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    }, suffix)
    await page.screenshot({ path: join(output, `${name}.png`) })
  }
  await restart.hover()
  await skin('hover', '-selected')
  await page.mouse.down()
  await skin('held', '-hover')
  await page.mouse.move(2, 2)
  await page.mouse.up()
  assert.equal((await capture()).phase, 'lost')
  await select.click()
  await roundTrip('click')
  report.focusAfterReturn = await page.evaluate(() => [
    document.activeElement.tagName,
    document.activeElement.getAttribute('aria-label'),
    document.activeElement.getAttribute('aria-haspopup'),
  ])
  save()
  assert.ok(await select.evaluate(b => document.activeElement === b))
  await page.keyboard.press('Shift+Tab')
  assert.ok(await restart.evaluate(b => document.activeElement === b))
  assert.ok(
    await restart.evaluate(
      b => b.matches(':focus-visible') && getComputedStyle(b).outlineStyle !== 'none'
    )
  )
  await page.keyboard.press('Space')
  await screen.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => globalThis.testSceneRef.current?.world?.status === 'playing')
  await bindGame(page)
  await settleOpeningMessages(page)
  const fresh = await capture()
  assert.equal(fresh.level, 22)
  assert.equal(fresh.phase, 'playing')
  assert.equal(fresh.followers, 1)
  assert.equal(fresh.blue & 65536, 65536)
  return { before, order, end, fresh, frames: report.captures.length }
}
