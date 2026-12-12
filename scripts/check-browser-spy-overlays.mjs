import { chromium } from '@playwright/test'
import { beginSpyDisguise } from './browser-spy-training.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
const browser = await chromium.launch()
try {
  const { page, errors, point, trainee } = await beginSpyDisguise(browser, { group: false })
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
          paused: w.paused,
          disguise: u.native.disguise,
          owner: v.owner,
          selected: w.selected.includes(id),
          visible: g.visible,
          arrow: v.selection.visible,
          gauge: v.health.visible,
          quote: s.keys.has('quote'),
          hp: u.hp,
          life: u.native.life,
        }
      },
      { dt, id: trainee.id }
    )
  for (let i = 0; i < 69; i++) {
    const r = await sample(1000 / 12)
    rows.push(r)
    if (i === 2 || i === 3 || i === 68) await page.screenshot({ path: out + '/spy-' + i + '.png' })
  }
  await page.keyboard.press('Space')
  await page.keyboard.down('Quote')
  const full = await sample(0)
  // Supply an injury while paused, after natural training and completion.
  await page.evaluate(id => {
    const u = window.testScene.world.units.find(u => u.id === id)
    u.hp /= 2
    u.native.life /= 2
  }, trainee.id)
  const hurt = await sample(0)
  await page.screenshot({ path: out + '/injured.png' })
  await page.keyboard.up('Quote')
  const released = await sample(0)
  await page.keyboard.press('Escape')
  const cleared = await sample(0)
  console.log(JSON.stringify([rows[2], rows[3], rows.at(-1), full, hurt, released, cleared]))
  writeFileSync(
    out + '/overlays.json',
    JSON.stringify({ point, trainee, rows, full, hurt, released, cleared, errors })
  )
  assert.deepEqual(errors, [])
  assert.ok(rows.every(r => r.visible && r.selected && r.arrow && !r.gauge))
  assert.ok(
    rows.some(r => r.owner === 1 && r.disguise & 63) &&
      rows.some(r => r.owner === 0 && r.disguise & 63)
  )
  assert.ok(rows.slice(-4).every(r => r.owner === 1 && r.disguise === 64))
  assert.ok(full.paused && full.quote && full.arrow && !full.gauge)
  assert.ok(hurt.quote && hurt.arrow && hurt.gauge && hurt.hp === full.hp / 2)
  assert.ok(!released.quote && released.arrow && !released.gauge)
  assert.ok(!cleared.selected && !cleared.arrow)
} finally {
  await browser.close()
}
