import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, waitForShamanReadiness } from './browser-game.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const out = process.argv[2]
assert.ok(out, 'Supply an output directory')
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
try {
  const { page, errors } = await openGame(b, 2)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await waitForShamanReadiness(page, { timeout: 60000 })
  const input = await page.evaluate(async () => {
    const { nativePosition, spellRange } = await import('/app/model.ts')
    const s = window.testScene,
      w = s.world
    cancelAnimationFrame(s.frame)
    s.focus(w.units.find(u => u.kind === 'shaman' && u.team === 'blue'))
    for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    window.sampleHalo = (dt = 0) => {
      s.animate(s.previous + dt)
      cancelAnimationFrame(s.frame)
      const groups = s.range.children
      return {
        mode: w.mode,
        frames: groups.map(g => g.userData.halo.frame),
        points: groups.map(g => [g.userData.halo.x, g.userData.halo.y, g.userData.halo.h]),
        t: w.turn,
        f: s.gameClock.animationFrame,
        dt,
        angle: s.halo.angle,
        frame: groups[0]?.userData.halo.frame,
        vis: s.range.visible,
        paused: w.paused,
        speed: w.speed,
        model: s.range.userData.model,
        n: groups.length,
        shown: groups.filter(g => g.visible).length,
      }
    }
    window.sampleHalo()
    const shaman = w.units.find(u => u.kind === 'shaman' && u.team === 'blue')
    return {
      // Opening notices can pause the ordinary animation clock. Count from
      // the draw phase before hover, including those paused presentations.
      phase: s.halo.frame,
      origin: nativePosition(w, shaman),
      range: spellRange(w, shaman, 2) * 256,
      heights: Array.from(w.land.heights),
      flags: Array.from(w.land.flags),
    }
  })
  writeFileSync(out + '/land.json', JSON.stringify(input))
  const tab = page.locator('.dock-tabs button[aria-label="spells"]')
  if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click()
  const blast = page.locator('.spell-card[aria-label^="Blast, "]')
  await blast.hover({ timeout: 3000 })
  const sample = (dt = 0) => page.evaluate(dt => window.sampleHalo(dt), dt)
  const a = [await sample(), await sample(), await sample(1000 / 24)]
  await blast.click()
  await page.mouse.move(820, 600)
  for (let i = 0; i < 25; i++) a.push(await sample(1000 / 48))
  await page.screenshot({ path: out + '/armed.png' })
  await page.keyboard.press('Space')
  for (let i = 0; i < 6; i++) a.push(await sample(1000 / 24))
  await page.screenshot({ path: out + '/paused.png' })
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  for (let i = 0; i < 3; i++) a.push(await sample(1000 / 24))
  await blast.hover()
  a.push(await sample(3000 / 24))
  writeFileSync(out + '/trace.json', JSON.stringify({ a, errors }))
  assert.deepEqual(errors, [])
  assert.equal(a[0].mode, null)
  assert.equal(a[3].mode, 'blast')
  assert.equal(a[0].angle, a[1].angle)
  assert.ok(Number.isInteger(input.phase) && input.phase >= 0 && input.phase < 12)
  assert.equal(a[0].frame, 1466 + input.phase)
  assert.deepEqual(a[0].points, a[1].points)
  const check = (before, row, visits) => {
    assert.equal(row.model, 2)
    assert.ok(row.vis && row.n === 85 && row.shown > 0)
    assert.equal(row.angle, (before.angle + 8 * visits) & 65535)
    assert.deepEqual(
      row.frames,
      Array.from({ length: 85 }, (_, i) => 1466 + ((before.frame - 1466 + visits + i) % 12))
    )
    if (!visits) assert.deepEqual(row.points, before.points)
  }
  for (let i = 1; i <= 27; i++) check(a[i - 1], a[i], a[i].f - a[i - 1].f)
  assert.equal(a[26].f - a[2].f, 12)
  assert.equal(a[26].t - a[2].t, 6)
  for (let i = 28; i <= 33; i++) {
    assert.ok(a[i].paused)
    assert.equal(a[i].t, a[27].t)
    check(a[i - 1], a[i], 1)
  }
  for (const row of a.slice(34, 37)) {
    assert.ok(!row.vis && !row.paused)
    assert.equal(row.angle, a[33].angle)
  }
  assert.equal(a[36].f - a[33].f, 3)
  assert.equal(a[37].f - a[36].f, 3)
  assert.equal(a[37].angle, (a[33].angle + 24) & 65535)
  assert.equal(a[37].frame, 1466 + ((a[33].frame - 1466 + 6) % 12))
  console.log(
    'PASS: Mission 2 hover and Blast, 85 sprites per frame, repeated redraw, 12 active visits, six paused visits, hidden and catch-up'
  )
} finally {
  await b.close()
}
