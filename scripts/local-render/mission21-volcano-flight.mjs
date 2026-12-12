import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import {
  showAllMissions,
  bindGame,
  settleOpeningMessages,
  collapseCampaignMessages,
} from '../browser-game.mjs'

// Leave the first fault unsealed. The only assistance is camera focus.
// No clock stepping, checkpoint injection or scripted eruption.
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 21', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  await collapseCampaignMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  const menu = page.locator('dialog[data-original-pause-menu]')
  const row = name => menu.getByRole('button', { name, exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.mouse.move(320, 600)
  await page.evaluate(() => {
    window.sampleEruption = w => ({
      turn: w.turn,
      seed: w.randomState,
      volcano: w.effects.filter(f => f.volcano).map(f => [f.id, f.x, f.z, f.volcano.remaining]),
      fires: w.effects
        .filter(f => f.volcanoFlight)
        .map(f => [
          f.id,
          f.volcanoFlight.model,
          f.volcanoFlight.x,
          f.volcanoFlight.y,
          f.volcanoFlight.h,
          f.volcanoFlight.landed,
        ]),
      trails: w.effects
        .filter(f => f.volcanoTrail)
        .map(f => [f.id, f.volcanoTrail, f.animation.object]),
    })
    window.watchEruption = s => {
      const w = s.world,
        clock = s.gameClock,
        previous = clock.afterTurn,
        rows = []
      window.finishEruption = () => {
        clock.afterTurn = previous
        return rows
      }
      window.vturn = () => [w.turn, w.paused, !!s.messageModal]
      clock.afterTurn = () => {
        previous()
        if (w.turn >= 1890) rows.push(window.sampleEruption(w))
      }
    }
    window.watchEruption(window.testScene)
  })
  const waitTurn = async turn => {
    for (let attempt = 0; attempt < 6; attempt++) {
      await page.waitForFunction(
        t => {
          const [now, paused, modal] = window.vturn()
          return now >= t || paused || modal
        },
        turn,
        { timeout: 360000 }
      )
      const [now] = await page.evaluate(() => window.vturn())
      if (now >= turn) return now
      await collapseCampaignMessages(page)
      if (await resume.isVisible()) await resume.click()
    }
    throw Error('Could not reach turn ' + turn)
  }
  const finish = async name => {
    const rows = await page.evaluate(() => window.finishEruption())
    writeFileSync(join(output, name + '.json'), JSON.stringify(rows))
    return rows
  }
  let rows, saved, loaded
  const captures = []
  try {
    await waitTurn(1800)
    await page.evaluate(() => window.testScene.focus({ x: 29, z: -133 }))
    await waitTurn(2068)
    await settings.click()
    saved = await page.evaluate(() => window.sampleEruption(window.testStore.getWorld()))
    assert.ok(
      saved.fires.some(f => !f[5]),
      'Save must capture airborne motion'
    )
    await row('Save Game').click()
    await row('Save checkpoint').click()
    await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
    await row('Back').click()
    await row('Continue Game').click()
    for (const turn of [2076, 2085, 2096, 2110, 2160]) {
      const from = await waitTurn(turn)
      await page.screenshot({ path: join(output, 'eruption-' + turn + '.png') })
      captures.push([turn, from, await page.evaluate(() => window.vturn()[0])])
    }
  } finally {
    rows = await finish('observations')
  }
  assert.deepEqual(
    rows.find(r => r.turn === saved.turn),
    saved
  )
  assert.ok(rows.every((r, i) => !i || r.turn === rows[i - 1].turn + 1))
  assert.equal(rows.find(r => r.volcano.length).turn, 1952)
  const positions = new Map(),
    types = new Set()
  let changed = 0
  for (const r of rows)
    for (const [id, model, x, y] of r.fires) {
      if (positions.has(id)) {
        assert.notDeepEqual(positions.get(id), [x, y])
        changed++
      }
      positions.set(id, [x, y])
      types.add(model)
    }
  assert.deepEqual(types, new Set([7, 8]))
  assert.ok(
    changed > 0 &&
      rows.some(r => r.trails.length >= 4) &&
      !rows.at(-1).fires.length &&
      !rows.at(-1).trails.length
  )
  await page.evaluate(() => {
    const store = window.testStore,
      before = store.getWorld()
    const off = store.subscribe(() => {
      const w = store.getWorld()
      if (w === before) return
      off()
      window.restoredEruption = window.sampleEruption(w)
      const watch = () => {
        const s = window.testSceneRef.current
        if (s?.world !== w || !s.gameClock) return requestAnimationFrame(watch)
        window.watchEruption(s)
        window.loadedClock = s.gameClock
      }
      requestAnimationFrame(watch)
    })
  })
  await settings.click()
  await row('Load Game').click()
  await row('Load checkpoint').click()
  await page.waitForFunction(
    () => window.loadedClock && window.testSceneRef.current?.world === window.testStore.getWorld()
  )
  assert.deepEqual(await page.evaluate(() => window.restoredEruption), saved)
  await bindGame(page)
  assert.ok(await page.evaluate(() => window.testScene.gameClock === window.loadedClock))
  try {
    await waitTurn(2160)
  } finally {
    loaded = await finish('loaded')
  }
  const replay = loaded.filter(r => r.turn <= 2160)
  assert.ok(replay.some(r => r.fires.some(f => !f[5])))
  assert.deepEqual(
    replay,
    rows.filter(r => r.turn >= replay[0].turn && r.turn <= 2160)
  )
  return { saved: saved.turn, compared: replay.length, fires: positions.size, changed, captures }
}
