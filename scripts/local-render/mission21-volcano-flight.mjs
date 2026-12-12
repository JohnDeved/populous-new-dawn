import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import {
  showAllMissions,
  bindGame,
  settleOpeningMessages,
  collapseCampaignMessages,
} from '../browser-game.mjs'
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 21', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  await collapseCampaignMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.mouse.move(320, 600)
  await page.evaluate(() => {
    const s = window.testScene,
      w = s.world,
      clock = s.gameClock,
      previous = clock.afterTurn,
      rows = []
    window.finishEruption = () => {
      clock.afterTurn = previous
      return rows
    }
    window.vturn = () => [w.turn, w.paused, !!s.messageModal, w.status]
    clock.afterTurn = () => {
      previous()
      if (w.turn < 1890) return
      const fires = w.effects
        .filter(f => f.volcanoFlight)
        .map(f => [
          f.id,
          f.volcanoFlight.model,
          f.volcanoFlight.x,
          f.volcanoFlight.y,
          f.volcanoFlight.h,
          f.volcanoFlight.landed,
        ])
      const trails = w.effects
        .filter(f => f.volcanoTrail)
        .map(f => [f.id, f.volcanoTrail, f.animation.object])
      rows.push({
        turn: w.turn,
        volcano: w.effects.filter(f => f.volcano).map(f => [f.id, f.x, f.z, f.volcano.remaining]),
        fires,
        trails,
        shots: w.projectiles?.length,
      })
    }
  })
  let rows
  try {
    for (const turn of [1800, 1945, 2068, 2076, 2085, 2096, 2110, 2160]) {
      for (let attempt = 0; attempt < 6; attempt++) {
        await page.waitForFunction(
          t => {
            const [now, paused, modal] = window.vturn()
            return now >= t || paused || modal
          },
          turn,
          { timeout: 360000 }
        )
        const [now, paused, modal, status] = await page.evaluate(() => window.vturn())
        console.log({ now, paused, modal, status })
        if (now >= turn) break
        await collapseCampaignMessages(page)
        if (await resume.isVisible()) await resume.click()
      }
      if (turn === 1800) await page.evaluate(() => window.testScene.focus({ x: 29, z: -133 }))
      if (turn >= 2068) await page.screenshot({ path: join(output, 'eruption-' + turn + '.png') })
    }
  } finally {
    rows = await page.evaluate(() => window.finishEruption())
    writeFileSync(join(output, 'observations.json'), JSON.stringify(rows))
  }
  const positions = new Map(),
    types = new Set()
  let repeats = 0,
    changed = 0
  for (const r of rows)
    for (const [id, size, x, y] of r.fires) {
      if (positions.has(id)) {
        if (positions.get(id) === x + ',' + y) repeats++
        else changed++
      }
      positions.set(id, x + ',' + y)
      types.add(size)
    }
  const result = {
    start: rows[0]?.turn,
    end: rows.at(-1)?.turn,
    first: rows.find(r => r.volcano.length),
    types: [...types],
    fires: positions.size,
    repeats,
    changed,
  }
  console.log(result)
  assert.ok(
    result.first &&
      result.end >= 2160 &&
      types.has(7) &&
      types.has(8) &&
      changed > 0 &&
      rows.some(r => r.trails.length >= 4) &&
      !rows.at(-1).fires.length &&
      !rows.at(-1).trails.length
  )
  return result
}
