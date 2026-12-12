import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages } from './browser-game.mjs'
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
try {
  const { page, errors } = await openGame(b, 1)
  await settleOpeningMessages(page)
  await page.waitForFunction(
    () =>
      window.testScene.waves &&
      window.testScene.terrainVersion === window.testScene.world.landVersion
  )
  const source = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world
    cancelAnimationFrame(s.frame)
    const { waterPoint } = await import('/app/water.ts')
    const geometry = s.terrain.geometry
    const p = geometry.getAttribute('position'),
      l = geometry.getAttribute('light')
    const seen = new Set(),
      vertices = []
    for (let j = 0; j < p.count && vertices.length < 16; j++) {
      const i = s.landIndex(p.getX(j), p.getZ(j))
      if (seen.has(i) || !(waterPoint(w.land, i, w.turn, s.waves).flags & 128)) continue
      seen.add(i)
      vertices.push({
        j,
        i,
        category: w.land.categories[i],
        flags: w.land.flags[i],
        height: w.land.heights[i],
        building: w.land.buildingIds[i],
      })
    }
    window.waterSample = dt => {
      s.animate((s.previous ?? performance.now()) + dt)
      cancelAnimationFrame(s.frame)
      if (s.terrain.geometry !== geometry) throw Error('terrain replaced')
      return {
        dt,
        turn: w.turn,
        paused: w.paused,
        revision: p.version,
        light: l.version,
        values: vertices.map(({ j }) => [
          p.getY(j) * 128,
          ...[l.getX(j), l.getY(j), l.getZ(j)].map(v => Math.round(v * 255)),
        ]),
      }
    }
    return { level: w.outcome.level, vertices, pending: w.pendingTime, speed: w.speed }
  })
  const rows = []
  const sample = async dt => {
    rows.push(await page.evaluate(dt => window.waterSample(dt), dt))
  }
  await sample(0)
  await sample(0)
  for (let i = 0; i < 12; i++) await sample(1000 / 24)
  await page.screenshot({ path: out + '/running.png' })
  await page.keyboard.press('Space')
  for (let i = 0; i < 6; i++) await sample(1000 / 24)
  await page.screenshot({ path: out + '/paused.png' })
  await page.keyboard.press('Space')
  for (let i = 0; i < 12; i++) await sample(1000 / 24)
  writeFileSync(out + '/water.json', JSON.stringify({ source, rows, errors }))
  console.log(JSON.stringify(rows.map(r => [r.turn, r.paused, r.revision])))
  assert.deepEqual(errors, [])
  assert.equal(source.level, 1)
  assert.equal(source.speed, 1)
  assert.equal(source.vertices.length, 16)
  assert.equal(rows.at(-1).turn, rows[0].turn + 12)
  let changes = 0
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i],
      prev = rows[i - 1]
    assert.equal(row.paused, i >= 14 && i < 20)
    if (row.paused) assert.equal(row.turn, prev.turn)
    if (row.turn === prev.turn) {
      assert.deepEqual(row.values, prev.values)
      assert.equal(row.revision, prev.revision)
      assert.equal(row.light, prev.light)
    } else {
      assert.equal(row.turn, prev.turn + 1)
      assert.notDeepEqual(row.values, prev.values)
      assert.equal(row.revision, prev.revision + 1)
      assert.equal(row.light, prev.light + 1)
      changes++
    }
  }
  assert.equal(changes, 12)
  console.log('PASS: M1, 16 wet vertices, 32 draws, 12 advances and six paused visits')
} finally {
  await b.close()
}
