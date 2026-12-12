import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () => !window.testScene.world.paused && !window.testScene.world.inputMask
  )
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    () => window.testScene.overviewActive && !window.testScene.overviewStage,
    null,
    { timeout: 40000 }
  )
  const points = await page.evaluate(async () => {
    const s = window.testScene,
      canvas = s.renderer.domElement,
      r = canvas.getBoundingClientRect()
    const { globePick } = await import('/app/globe.ts')
    const pick = (u, v) => {
      const x = Math.trunc(r.width * u),
        y = Math.trunc(r.height * v)
      return {
        x: r.left + x,
        y: r.top + y,
        hit: globePick(s.view.globe, x, y),
        canvas: document.elementFromPoint(x + r.left, y + r.top) === canvas,
      }
    }
    const rows = [],
      inputs = []
    const sample = () => {
      rows.push({
        turn: s.world.turn,
        center: { ...s.view.center },
        camera: { x: s.cameraPosition.x, y: s.cameraPosition.y },
        mode: s.world.drawMode,
        stage: s.overviewStage,
        active: s.overviewActive,
        blend: s.globeMorph.value,
        drag: s.globeMotion.dragging,
        velocity: { ...s.globeMotion.velocity },
        selected: [...s.world.selected],
      })
      if (rows.length < 400) requestAnimationFrame(sample)
    }
    sample()
    window.overviewData = { inputs, rows }
    canvas.addEventListener(
      'pointerup',
      e =>
        inputs.push({
          pointer: [Math.trunc(e.clientX - r.left), Math.trunc(e.clientY - r.top)],
          trusted: e.isTrusted,
          button: e.button,
          at: rows.length,
          hit: globePick(
            s.view.globe,
            Math.trunc(e.clientX - r.left),
            Math.trunc(e.clientY - r.top)
          ),
        }),
      { capture: true }
    )
    return {
      start: rows[0],
      view: s.view.globe,
      miss: pick(0.09, 0.16),
      target: pick(0.59, 0.29),
      drag: pick(0.47, 0.53),
    }
  })
  writeFileSync(join(output, 'points.json'), JSON.stringify(points))
  assert.ok(
    points.miss.canvas &&
      !points.miss.hit &&
      points.target.canvas &&
      points.target.hit &&
      points.drag.canvas &&
      points.drag.hit
  )
  const frames = n =>
    page.evaluate(
      n =>
        new Promise(resolve => {
          const frame = () => (--n ? requestAnimationFrame(frame) : resolve())
          requestAnimationFrame(frame)
        }),
      n
    )
  const click = p => page.mouse.click(p.x, p.y, { button: 'right', delay: 90 })
  const latest = () => page.evaluate(() => window.overviewData.rows.at(-1))
  await page.screenshot({ path: join(output, 'overview.png') })
  await click(points.miss)
  await frames(5)
  const missed = await latest()
  await page.mouse.move(points.drag.x, points.drag.y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(points.drag.x - 75, points.drag.y + 20, { steps: 10 })
  await frames(4)
  await page.mouse.up({ button: 'right' })
  await frames(5)
  const dragged = await latest()
  await page.screenshot({ path: join(output, 'dragged.png') })
  await click(points.target)
  await page.waitForFunction(() => window.testScene.globeMorph.value > 0, null, { timeout: 10000 })
  await page.screenshot({ path: join(output, 'returning.png') })
  // Display refresh can outrun the game's 24 Hz camera. Wait through
  // both the recenter morph and the following ground preset transition.
  await page.waitForFunction(
    () => {
      const s = window.testScene
      return !s.overviewActive && !s.overviewStage && !s.viewTransition
    },
    null,
    { timeout: 40000 }
  )
  await frames(4)
  const result = await latest()
  await page.screenshot({ path: join(output, 'returned.png') })
  const trace = await page.evaluate(() => window.overviewData)
  writeFileSync(join(output, 'trace.json'), JSON.stringify(trace))
  assert.equal(trace.inputs.length, 3)
  assert.ok(trace.inputs.every(e => e.trusted && e.button === 2))
  assert.equal(trace.inputs[0].hit, null)
  assert.ok(missed.active && !missed.stage)
  assert.deepEqual(missed.center, points.start.center)
  assert.ok(dragged.active && !dragged.stage && !dragged.drag)
  assert.deepEqual(dragged.velocity, { x: 0, y: 0 })
  assert.notDeepEqual(dragged.center, missed.center)
  // Skip timing can vary the opening camera by a few units. Check the
  // exact displacement and native byte pair relative to this run's center.
  const { x, y } = dragged.center
  assert.deepEqual(dragged.center, { x: missed.center.x + 2400, y: missed.center.y + 640 })
  assert.deepEqual(trace.inputs[2].pointer, [731, 290])
  assert.deepEqual(trace.inputs[2].hit, { x: x + 3149, y: y + 5958 })
  assert.deepEqual([(x >> 8) & 254, (y >> 8) & 254], [30, 218])
  assert.deepEqual([trace.inputs[2].hit.x >> 8, trace.inputs[2].hit.y >> 8], [42, 242])
  const observed = trace.rows.slice(trace.inputs[2].at)
  assert.ok(observed.some(r => r.active && r.stage === 'exit' && r.blend > 0))
  let previous = 0
  for (const row of observed) {
    const step = (row.camera.x - dragged.center.x) / 170
    assert.ok(Number.isInteger(step) && step >= previous && step <= 18)
    assert.equal(row.camera.y, dragged.center.y + 341 * step)
    assert.equal(row.blend, step <= 9 ? 0 : [28, 56, 85, 113, 142, 170, 199, 227, 256][step - 10])
    assert.equal(row.mode, step < 18 ? 2 : 0)
    previous = step
  }
  assert.equal(result.active, false)
  assert.equal(result.stage, null)
  assert.deepEqual(result.center, { x: x + 3060, y: y + 6138 })
  return { points, missed, dragged, result, inputs: trace.inputs, samples: observed.length }
}
