import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'
export default async function ({ page, output, receipt }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () =>
      !window.testScene.world.paused &&
      !window.testScene.world.inputMask &&
      !window.testScene.cameraMotion.active
  )
  if (await page.evaluate(() => window.testScene.world.selected.length))
    await page.keyboard.press('Escape')
  const hit = await page.evaluate(() => {
    const s = window.testScene,
      w = s.world,
      canvas = s.renderer.domElement,
      r = canvas.getBoundingClientRect()
    if (w.mode || w.selected.length) throw Error('World must be clear before hovering')
    for (const t of w.trees) {
      if (t.logs < 1 || t.model < 1 || t.model > 6) continue
      for (let h = 2; h < 9; h += 0.5) {
        const q = s.screen(t, s.y(t) + h),
          x = Math.round(r.left + ((q.x + 1) * r.width) / 2),
          y = Math.round(r.top + ((1 - q.y) * r.height) / 2)
        if (
          x < r.left + 50 ||
          x > r.right - 50 ||
          y < r.top + 90 ||
          y > r.bottom - 90 ||
          document.elementFromPoint(x, y) !== canvas
        )
          continue
        if (s.picking.pick({ clientX: x, clientY: y }) === t.id)
          return { x, y, id: t.id, model: t.model }
      }
    }
    throw Error('No visible authored tree mesh')
  })
  await page.mouse.move(hit.x, hit.y)
  await page.waitForFunction(id => {
    const s = window.testScene
    return s.tooltipController.key === id && !s.tooltipElement.hidden
  }, hit.id)
  await page.screenshot({ path: join(output, 'hover.png') })
  // A right click with no tool is a control. The timer belongs to the same tree.
  await page.mouse.click(hit.x, hit.y, { button: 'right' })
  await page.evaluate(
    () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))
  )
  const control = await page.evaluate(() => {
    const s = window.testScene,
      c = s.tooltipController
    return {
      mode: s.world.mode,
      key: c.key,
      dwell: c.dwell,
      threshold: c.session.threshold,
      visible: !s.tooltipElement.hidden,
    }
  })
  assert.equal(control.mode, null)
  assert.equal(control.key, hit.id)
  assert.equal(control.dwell, control.threshold + 1)
  assert.equal(control.visible, true)
  await page.keyboard.press('Shift+Insert')
  const hut = page.getByRole('button', { name: 'Hut, 3 wood', exact: true })
  await hut.click()
  await page.waitForFunction(() => window.testScene.world.mode === 'hut')
  await page.mouse.move(hit.x, hit.y)
  await page.waitForFunction(x => window.testScene.pointerScreen?.clientX === x, hit.x)
  await page.screenshot({ path: join(output, 'plan.png') })
  await page.evaluate(() => {
    const s = window.testScene,
      c = s.tooltipController,
      canvas = s.renderer.domElement
    const read = () => ({
      mode: s.world.mode,
      category: c.category,
      key: c.key,
      dwell: c.dwell,
      threshold: c.session.threshold,
      visits: c.session.visits,
      state: { ...s.tooltip },
      visible: !s.tooltipElement.hidden,
    })
    const trace = (window.releaseTrace = { before: read(), updates: [], paints: [] })
    const update = s.updateTooltipController,
      paint = s.renderTooltip
    s.updateTooltipController = function (...args) {
      const result = update.apply(this, args)
      if (trace.after && trace.updates.length < trace.before.threshold + 4)
        trace.updates.push(read())
      return result
    }
    s.renderTooltip = function (...args) {
      const result = paint.apply(this, args)
      if (trace.after && trace.paints.length < 200) trace.paints.push(read())
      return result
    }
    canvas.addEventListener(
      'pointerup',
      e => {
        trace.after = read()
        trace.event = { button: e.button, trusted: e.isTrusted, buttons: e.buttons }
      },
      { once: true }
    )
  })
  await page.mouse.click(hit.x, hit.y, { button: 'right' })
  await page.waitForFunction(() => window.releaseTrace.paints.some(p => !p.visible))
  await page.screenshot({ path: join(output, 'waiting.png') })
  await page.waitForFunction(() => {
    const t = window.releaseTrace
    return t.updates.length >= t.before.threshold + 3 && !window.testScene.tooltipElement.hidden
  })
  await page.screenshot({ path: join(output, 'returned.png') })
  const trace = await page.evaluate(() => {
    delete window.testScene.updateTooltipController
    delete window.testScene.renderTooltip
    return window.releaseTrace
  })
  writeFileSync(join(output, 'release.json'), JSON.stringify({ hit, control, ...trace }))
  assert.deepEqual(receipt.errors, [])
  assert.deepEqual(trace.event, { button: 2, buttons: 0, trusted: true })
  assert.equal(trace.before.key, hit.id)
  assert.equal(trace.before.mode, 'hut')
  assert.equal(trace.before.visible, false)
  assert.equal(trace.before.dwell, trace.before.threshold + 1)
  assert.equal(trace.after.mode, null)
  const { before, after, updates, paints } = trace
  assert.equal(after.category, 'none')
  assert.equal(after.key, null)
  assert.equal(after.dwell, 0)
  assert.equal(after.threshold, before.threshold)
  assert.equal(after.state.text, '')
  assert.equal(paints[0].visible, false)
  const firstDraw = updates.findIndex(u => u.state.draw === 1)
  assert.equal(firstDraw, before.threshold + 1)
  for (let i = 0; i <= firstDraw; i++) {
    const u = updates[i]
    assert.equal(u.key, hit.id)
    assert.equal(u.category, 'object')
    assert.equal(u.dwell, i)
    assert.equal(u.state.text, before.state.text)
    assert.equal(u.state.draw, Number(i === firstDraw))
  }
  assert.ok(
    paints.some(p => p.visible && p.key === hit.id && p.visits >= updates[firstDraw].visits)
  )
  return {
    hit,
    control,
    before,
    after,
    first: updates[0],
    hidden: paints[0],
    redisplay: updates[firstDraw],
  }
}
