import { chromium } from '@playwright/test'
import { beginSpyDisguise } from './browser-spy-training.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
const browser = await chromium.launch()
try {
  const { page, errors, point, trainee } = await beginSpyDisguise(browser, { group: false })
  await page.keyboard.press('Shift+Digit1')
  await page.keyboard.down('Digit1')
  const rows = []
  const sample = async dt =>
    page.evaluate(
      ({ dt, id }) => {
        const s = window.testScene,
          w = s.world
        s.animate(s.previous + dt)
        cancelAnimationFrame(s.frame)
        const u = w.units.find(u => u.id === id),
          g = s.unitMeshes.get(id),
          v = g.userData
        return {
          turn: w.turn,
          disguise: u.native.disguise,
          owner: v.owner,
          selected: w.selected.includes(id),
          visible: g.visible,
          arrow: v.selection.visible,
          groups: u.groups,
          timer: s.groupDisplay.timers[0],
          digits: (v.groupDigits ?? [])
            .filter(sprite => sprite.visible)
            .map(sprite => Math.round(sprite.userData.atlasTransform.z * 47)),
        }
      },
      { dt, id: trainee.id }
    )
  for (let i = 0; i < 69; i++) {
    const r = await sample(1000 / 12)
    rows.push(r)
    if (i === 2 || i === 3 || i === 68) await page.screenshot({ path: out + '/spy-' + i + '.png' })
  }
  await page.keyboard.up('Digit1')
  await page.keyboard.press('Escape')
  const cleared = await sample(0)
  await page.keyboard.press('Digit1')
  const recalled = await sample(0)
  console.log(JSON.stringify([rows[2], rows[3], rows.at(-1), cleared, recalled]))
  writeFileSync(
    out + '/groups.json',
    JSON.stringify({ point, trainee, rows, cleared, recalled, errors })
  )
  assert.deepEqual(errors, [])
  assert.ok(rows.every(r => r.visible && r.selected && r.arrow && r.groups & 2 && r.timer > 0))
  assert.ok(
    rows.some(r => r.owner === 1 && r.disguise & 63) &&
      rows.some(r => r.owner === 0 && r.disguise & 63)
  )
  assert.ok(rows.slice(-4).every(r => r.owner === 1 && r.disguise === 64))
  for (const r of rows) assert.deepEqual(r.digits, r.owner === 0 ? [0] : [])
  assert.ok(!cleared.selected && !cleared.arrow)
  assert.ok(recalled.selected && recalled.arrow && recalled.groups & 2)
  assert.deepEqual(recalled.digits, [])
} finally {
  await browser.close()
}
