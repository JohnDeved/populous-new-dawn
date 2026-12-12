import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages } from './browser-game.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

const out = process.argv[2]
assert.ok(out)
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 5)
  await settleOpeningMessages(page)
  const id = await page.evaluate(() => {
    const s = window.testScene,
      w = s.world
    cancelAnimationFrame(s.frame)
    const temple = w.buildings.find(b => b.kind === 'temple' && b.team === 'blue')
    s.focus(temple)
    for (let i = 0; s.cameraMotion.active && i < 64; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    window.visitTemple = dt => {
      s.animate(s.previous + dt)
      cancelAnimationFrame(s.frame)
      const group = s.buildingMeshes.get(temple.id)
      const mesh = group.children[0]
      const { tile, counter, epoch } = s.templeResourceSnapshot
      return {
        dt,
        turn: w.turn,
        paused: w.paused,
        tile,
        counter,
        epoch,
        offset: mesh.userData.templeTileOffset.value.toArray(),
        visible: group.visible && mesh.visible,
        limiter: w.worshipAcquisition.clock.limiter,
      }
    }
    return temple.id
  })
  assert.equal(id, 61)
  const rows = []
  const visit = async dt => rows.push(await page.evaluate(dt => window.visitTemple(dt), dt))
  await visit(100)
  await page.screenshot({ path: out + '/start.png' })
  await visit(100)
  await page.screenshot({ path: out + '/late.png' })
  await page.keyboard.press('Space')
  for (const dt of [0, 24, 1, 100, 0, 25, 25, 25, 25, 25, 25, 25, 25, 25]) await visit(dt)
  await page.screenshot({ path: out + '/pause.png' })
  await page.keyboard.press('Space')
  await visit(100)
  writeFileSync(out + '/tiles.json', JSON.stringify({ id, rows, errors }))
  console.log(JSON.stringify(rows.map(r => [r.dt, r.counter, r.tile, r.paused])))
  assert.deepEqual(errors, [])
  const tiles = [92, 93, 94, 95, 100, 101, 102, 103, 108]
  let elapsed = 0,
    counter = rows[0].counter
  for (const [i, row] of rows.entries()) {
    if (i > 0) elapsed += row.dt
    if (elapsed >= 25) {
      counter = (counter + 1) % 9
      elapsed = 0
    }
    assert.equal(row.counter, counter, 'draw ' + i)
    assert.equal(row.tile, tiles[counter])
    assert.equal(row.epoch, rows[0].epoch)
    assert.equal(row.visible, true)
    assert.equal(row.limiter, 0)
    assert.equal(row.paused, i >= 2 && i < 16)
    if (row.paused) assert.equal(row.turn, rows[1].turn)
    assert.deepEqual(row.offset, [((row.tile % 8) - 4) / 8, -(Math.floor(row.tile / 8) - 11) / 32])
  }
  assert.equal(new Set(rows.map(r => r.tile)).size, 9)
} finally {
  await browser.close()
}
