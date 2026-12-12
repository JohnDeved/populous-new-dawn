import { chromium } from '@playwright/test'
import { beginSpyDisguise } from './browser-spy-training.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
const browser = await chromium.launch()
try {
  const { page, errors, point, trainee } = await beginSpyDisguise(browser, { group: true })
  const rows = []
  for (let i = 0; i < 24; i++) {
    const row = await page.evaluate(
      async ({ id, dt }) => {
        const s = window.testScene,
          w = s.world
        s.animate(s.previous + dt)
        cancelAnimationFrame(s.frame)
        const u = w.units.find(u => u.id === id),
          g = s.unitMeshes.get(id),
          v = g.userData
        const units = (await import('/app/original-units.json')).default
        const pieces = v.layers.filter(l => l.visible).map(l => l.userData.piece)
        const tints = units.frames[v.frame].layers.filter(l => ((l.flags >> 4) & 31) === 1)
        const choices = tints.map(l => l.flags >> 9),
          colors = tints.filter(l => pieces.includes(l.piece)).map(l => l.flags >> 9)
        return {
          turn: w.turn,
          frame: s.gameClock.animationFrame,
          paused: w.paused,
          disguise: u.native?.disguise,
          owner: v.owner,
          visible: g.visible,
          pieces,
          choices,
          colors,
        }
      },
      { id: trainee.id, dt: 1000 / 24 }
    )
    rows.push(row)
    console.log(JSON.stringify(row))
    if (i === 4 || i === 5 || i === 7) await page.screenshot({ path: out + '/spy-' + i + '.png' })
  }
  writeFileSync(out + '/spy.json', JSON.stringify({ point, trainee, rows, errors }))
  assert.deepEqual(errors, [])
  const changing = rows.filter(r => r.disguise & 63)
  assert.ok(changing.length >= 20)
  for (const r of changing) {
    assert.ok(r.visible && r.pieces.length > 0)
    assert.equal(r.owner, r.turn & 2 ? 0 : 1)
    // The untinted sprite already wears blue. Only non-blue choices add a layer.
    assert.deepEqual(r.choices, [1, 2, 3])
    assert.deepEqual(r.colors, r.owner === 0 ? [] : [r.owner])
  }
  await page.keyboard.press('Space')
  const pause = await page.evaluate(id => {
    const s = window.testScene
    s.animate(s.previous + 250)
    cancelAnimationFrame(s.frame)
    const g = s.unitMeshes.get(id)
    return [s.world.paused, s.world.turn, g.userData.owner]
  }, trainee.id)
  assert.deepEqual(pause, [true, rows.at(-1).turn, rows.at(-1).owner])
  await page.keyboard.press('Space')
  const finished = await page.evaluate(id => {
    const s = window.testScene,
      w = s.world,
      u = w.units.find(u => u.id === id)
    const result = []
    for (let i = 0; i < 60; i++) {
      s.animate(s.previous + 1000 / 12)
      cancelAnimationFrame(s.frame)
      result.push([w.turn, u.native?.disguise, s.unitMeshes.get(id).userData.owner])
    }
    return result
  }, trainee.id)
  writeFileSync(out + '/complete.json', JSON.stringify({ pause, finished, errors }))
  assert.deepEqual(errors, [])
  assert.ok(finished.slice(-4).every(([, d, owner]) => d === 64 && owner === 1))
  console.log('PASS', pause, finished.slice(-4))
} finally {
  await browser.close()
}
