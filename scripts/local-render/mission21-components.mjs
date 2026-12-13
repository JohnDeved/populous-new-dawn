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
    window.sampleFault = w => ({
      turn: w.turn,
      seed: w.randomState,
      volcano: w.effects.filter(f => f.volcano).map(f => [f.id, f.x, f.z, f.volcano.remaining]),
      stage: w.campaignAIs[1].variables[22],
      faults: w.effects
        .filter(f => f.fault)
        .map(f => [
          f.id,
          f.fault.model,
          f.fault.source,
          f.fault.remaining,
          f.animation.draw,
          f.animation.object,
          f.x,
          f.z,
        ]),
    })
    window.watchFault = s => {
      const w = s.world,
        clock = s.gameClock,
        previous = clock.afterTurn,
        rows = []
      window.finishFault = () => {
        clock.afterTurn = previous
        return rows
      }
      window.vturn = () => [w.turn, w.paused, !!s.messageModal]
      clock.afterTurn = () => {
        previous()
        if (w.turn >= 115) rows.push(window.sampleFault(w))
      }
    }
    window.watchFault(window.testScene)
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
    const rows = await page.evaluate(() => window.finishFault())
    writeFileSync(join(output, name + '.json'), JSON.stringify(rows))
    return rows
  }
  let rows, saved, loaded
  const captures = []
  try {
    await waitTurn(65)
    await page.evaluate(() => window.testScene.focus({ x: 35, z: -129 }))
    const active = await waitTurn(150)
    await page.screenshot({ path: join(output, 'fault-150.png') })
    captures.push([150, active, await page.evaluate(() => window.vturn()[0])])
    await waitTurn(1890)
    await settings.click()
    saved = await page.evaluate(() => window.sampleFault(window.testStore.getWorld()))
    assert.equal(saved.faults.length, 24)
    assert.ok(saved.turn < 1952)
    await row('Save Game').click()
    await row('Save checkpoint').click()
    await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
    await row('Back').click()
    await row('Continue Game').click()
    for (const turn of [1920, 2000, 2040]) {
      const from = await waitTurn(turn)
      await page.screenshot({ path: join(output, 'fault-' + turn + '.png') })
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
  const at = t => rows.find(r => r.turn === t)
  assert.equal(at(127).faults.length, 0)
  assert.equal(at(128).faults.length, 24)
  assert.deepEqual(
    at(128).faults.map(f => f[2]),
    [354, 355, 360, 361, 357, 356, 358, 359, 365, 52, 51, 50, 49, 48, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
  )
  assert.equal(at(1983).faults.length, 24)
  assert.equal(at(1984).stage, 2)
  assert.equal(at(1984).faults.length, 9)
  for (let turn = 1984; turn <= 1998; turn++) {
    assert.equal(at(turn).faults.length, 9)
    assert.ok(at(turn).faults.every(f => f[1] === 79 && f[3] === 1999 - turn && f[4] === 40))
  }
  assert.equal(at(1999).faults.length, 0)
  assert.equal(at(1999).volcano.length, 1)
  await page.evaluate(() => {
    const store = window.testStore,
      before = store.getWorld()
    const off = store.subscribe(() => {
      const w = store.getWorld()
      if (w === before) return
      off()
      window.restoredFault = window.sampleFault(w)
      const watch = () => {
        const s = window.testSceneRef.current
        if (s?.world !== w || !s.gameClock) return requestAnimationFrame(watch)
        window.watchFault(s)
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
  assert.deepEqual(await page.evaluate(() => window.restoredFault), saved)
  await bindGame(page)
  assert.ok(await page.evaluate(() => window.testScene.gameClock === window.loadedClock))
  try {
    await waitTurn(2040)
  } finally {
    loaded = await finish('loaded')
  }
  const replay = loaded.filter(r => r.turn <= 2040)
  assert.ok(replay.length > 90 && replay[0].turn < 1952)
  assert.deepEqual(
    replay,
    rows.filter(r => r.turn >= replay[0].turn && r.turn <= 2040)
  )
  return {
    saved: saved.turn,
    compared: replay.length,
    captures,
    counts: [128, 1983, 1984, 1998, 1999].map(t => [t, at(t).faults.length]),
  }
}
