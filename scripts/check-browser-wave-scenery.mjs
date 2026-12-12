import { chromium } from '@playwright/test'
import {
  openGame,
  settleOpeningMessages,
  waitForShamanReadiness,
  chooseSpell,
} from './browser-game.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const out = process.argv[2]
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
      t = w.trees.find(t => t.authoredSlot === 75)
    cancelAnimationFrame(s.frame)
    s.focus(t)
    for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    window.sampleTree = (dt = 0) => {
      s.animate(s.previous + dt)
      cancelAnimationFrame(s.frame)
      const g = s.decorations.children.find(g => g.userData.point === t)
      const a = g.children[0].geometry.getAttribute('nativeWaveOffset').array
      return {
        dt,
        phase: g.userData.nativeWave?.phase ?? 0,
        max: Math.max(...a.map(Math.abs)),
        shake: t.shake,
        turn: w.turn,
        paused: w.paused,
        mode: w.mode,
      }
    }
    window.sampleTree()
    const p = s.screen(t),
      r = s.container.getBoundingClientRect()
    return { x: r.left + ((p.x + 1) * r.width) / 2, y: r.top + ((1 - p.y) * r.height) / 2 }
  })
  await chooseSpell(page, 'Blast')
  const ready = await page.evaluate(() => window.sampleTree())
  assert.equal(ready.mode, 'blast')
  assert.equal(ready.phase, 0)
  assert.equal(ready.paused, false)
  await page.mouse.click(target.x, target.y)
  const hit = await page.evaluate(() => {
    let row
    for (let i = 0; i < 80; i++) {
      row = window.sampleTree(25)
      if (row.phase) return row
    }
    return row
  })
  assert.ok(hit.turn > ready.turn)
  assert.equal(hit.phase, 1)
  assert.equal(hit.paused, false)
  await page.screenshot({ path: out + '/impact.png' })
  await page.keyboard.press('Space')
  const rows = [hit]
  for (const dt of [0, 25, 100, 25, 25]) {
    rows.push(await page.evaluate(dt => window.sampleTree(dt), dt))
    if (rows.length === 3 || rows.length === 4)
      await page.screenshot({ path: out + '/phase' + (rows.length - 1) + '.png' })
  }
  await page.screenshot({ path: out + '/paused.png' })
  console.log(rows.map(r => [r.phase, r.max, r.turn, r.paused]))
  writeFileSync(out + '/tree.json', JSON.stringify({ target, rows, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(
    rows.map(r => r.phase),
    [1, 1, 2, 3, 0, 0]
  )
  assert.ok(rows.slice(1).every(r => r.turn === hit.turn && r.paused))
  assert.equal(rows[1].max, hit.max)
  assert.ok(hit.max > rows[2].max && rows[2].max > rows[3].max && rows[3].max > 0)
  assert.equal(rows[4].max, 0)
  assert.equal(rows[5].max, 0)
  assert.equal(rows[4].shake, 0)
} finally {
  await b.close()
}
