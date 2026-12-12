import { openGame, waitForShamanReadiness, settleOpeningMessages } from './browser-game.mjs'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fixture from '../tests/fixtures/pointer-brackets.json' with { type: 'json' }
import { mkdirSync, writeFileSync } from 'node:fs'
// Ordinary hover only. The original two-layer draws cover every pulse phase.
const opacity = new Map()
for (const sample of fixture.cases) {
  if (!sample.active || sample.expected.lines.length !== 16) continue
  const phase = sample.frame % 12,
    alpha = Math.round(sample.expected.opacity * 255)
  if (opacity.has(phase)) assert.equal(opacity.get(phase), alpha)
  opacity.set(phase, alpha)
}
assert.equal(opacity.size, 12)
const out = process.argv[2]
assert.ok(out, 'Supply an output directory for the trace and screenshots')
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
try {
  const { page, errors } = await openGame(b, 2)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await waitForShamanReadiness(page, { timeout: 60000 })
  const target = await page.evaluate(() => {
    const s = window.testScene,
      w = s.world,
      u = w.units.find(u => u.kind === 'shaman' && u.team === 'blue')
    cancelAnimationFrame(s.frame)
    s.focus(u)
    for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    const b = s.picking.personBounds(u.id),
      r = s.renderer.domElement.getBoundingClientRect()
    // Keep the game running at normal speed and sample each presentation.
    window.nextPulse = () => {
      s.animate(s.previous + 1000 / 24)
      cancelAnimationFrame(s.frame)
      return {
        t: w.turn,
        f: s.gameClock.animationFrame,
        paused: w.paused,
        speed: w.speed,
        hover: s.hoveredObject,
        visible: s.pointerOutline.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }),
        lines: s.pointerPath.getAttribute('d')?.match(/M/g)?.length,
        alpha: Math.round(255 * Number(getComputedStyle(s.pointerPath).strokeOpacity)),
        render: s.renderer.info.render.frame,
      }
    }
    return { id: u.id, x: r.left + b.x + b.width / 2, y: r.top + b.y + b.height / 2 }
  })
  await page.mouse.move(target.x, target.y)
  const samples = []
  for (let i = 0; i < 26; i++) {
    const r = await page.evaluate(() => window.nextPulse())
    samples.push(r)
    if (i < 12 && r.f % 6 === 0)
      await page.screenshot({ path: out + '/phase-' + (r.f % 12) + '.png' })
  }
  writeFileSync(out + '/trace.json', JSON.stringify({ target, samples, errors }))
  console.log(
    JSON.stringify(target),
    samples.map(s => s.alpha)
  )
  assert.deepEqual(errors, [])
  for (let i = 0; i < samples.length; i++) {
    const r = samples[i]
    assert.equal(r.f, samples[0].f + i)
    if (i) assert.ok(r.render > samples[i - 1].render)
    assert.ok(r.visible && !r.paused && r.speed === 1)
    assert.equal(r.hover, target.id)
    assert.equal(r.lines, 16)
    assert.equal(r.alpha, opacity.get(r.f % 12))
  }
  assert.equal(samples[24].t - samples[0].t, 12)
} finally {
  await b.close()
}
