import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'

// The player starts Mission 9 and uses the real Save and Load menus. The
// observers only read the Yellow computer's orders and loose log lifecycle.
export default async function mission9MatakTimber({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 9', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  await page.evaluate(() => {
    window.sampleTimber = w => {
      const ai = w.campaignAIs[2]
      return {
        turn: w.turn,
        tasks: ai.tasks.filter(t => t.flags & 1).map(t => [t.type, t.phase]),
        owner: ai.selectionOwner,
        workers: [8, 9].map(id => {
          const u = w.units.find(u => u.id === id),
            p = u.native
          return [
            u.id,
            p.state,
            p.cargo,
            u.cargo,
            p.commands.filter(Boolean).map(n => w.buildingOrders.records[n].model),
          ]
        }),
        logs: w.trees.filter(t => t.model === 11).map(t => [t.id, t.x, t.z, t.logs]),
      }
    }
    window.watchTimber = scene => {
      const clock = scene.gameClock,
        previous = clock.afterTurn
      window.timberRows = [window.sampleTimber(scene.world)]
      clock.afterTurn = () => {
        previous()
        window.timberRows.push(window.sampleTimber(scene.world))
      }
      window.stopTimber = () => {
        clock.afterTurn = previous
        return window.timberRows
      }
    }
    window.watchTimber(window.testScene)
  })
  const menu = page.locator('dialog[data-original-pause-menu]')
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  const row = name => menu.getByRole('button', { name, exact: true })
  const waitTurn = turn =>
    page.waitForFunction(turn => window.timberRows.at(-1).turn >= turn, turn, { timeout: 75000 })
  const finish = async name => {
    const rows = await page.evaluate(() => window.stopTimber())
    writeFileSync(join(output, name + '.json'), JSON.stringify(rows))
    return rows
  }
  let saved, original, loaded
  try {
    await waitTurn(155)
    await settings.click()
    saved = await page.evaluate(() => window.sampleTimber(window.testStore.getWorld()))
    assert.deepEqual(
      saved.workers.map(w => w[4]),
      [
        [7, 3, 9],
        [7, 3, 9],
      ]
    )
    await row('Save Game').click()
    await row('Save checkpoint').click()
    await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
    await row('Back').click()
    await row('Continue Game').click()
    await waitTurn(300)
  } finally {
    original = await finish('opening')
  }
  const at = turn => original.find(r => r.turn === turn)
  assert.ok(original.every((r, i) => !i || r.turn === original[i - 1].turn + 1))
  assert.deepEqual(at(62).tasks, [
    [9, 0],
    [3, 0],
  ])
  assert.deepEqual(at(126).tasks, [
    [9, 0],
    [1, 0],
  ])
  assert.equal(at(134).owner, 1)
  assert.deepEqual(
    at(134).workers.map(w => w[1]),
    [14, 14]
  )
  assert.deepEqual(
    at(140).workers.map(w => w[4]),
    [
      [7, 3, 9],
      [7, 3, 9],
    ]
  )
  assert.deepEqual(at(saved.turn), saved)
  assert.deepEqual(at(258).workers[0].slice(2), [100, 1, [9]])
  assert.deepEqual(
    [263, 264, 281, 282].map(t => at(t).logs.length),
    [0, 1, 1, 2]
  )
  assert.deepEqual(
    at(282).workers.map(w => w.slice(2)),
    [
      [0, 0, []],
      [0, 0, []],
    ]
  )
  await page.evaluate(() => {
    const store = window.testStore,
      before = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const w = store.getWorld()
      if (w === before) return
      unsubscribe()
      window.restoredTimber = window.sampleTimber(w)
      // Start watching the first bound frame in the page. A round trip to
      // Node and a second scene bind can otherwise miss the first harvest.
      const watchLoaded = () => {
        const scene = window.testSceneRef.current
        if (scene?.world !== w || !scene.gameClock) return requestAnimationFrame(watchLoaded)
        window.watchTimber(scene)
        window.loadedTimberClock = scene.gameClock
      }
      requestAnimationFrame(watchLoaded)
    })
  })
  await settings.click()
  await row('Load Game').click()
  await row('Load checkpoint').click()
  await page.waitForFunction(
    () =>
      window.loadedTimberClock && window.testSceneRef.current?.world === window.testStore.getWorld()
  )
  assert.deepEqual(await page.evaluate(() => window.restoredTimber), saved)
  await bindGame(page)
  assert.ok(await page.evaluate(() => window.testScene.gameClock === window.loadedTimberClock))
  try {
    await waitTurn(300)
  } finally {
    loaded = await finish('loaded')
  }
  assert.ok(loaded[0].turn < 221)
  const replay = loaded.filter(r => r.turn <= 300)
  assert.deepEqual(
    replay,
    original.filter(r => r.turn >= loaded[0].turn && r.turn <= 300)
  )
  return { saved, compared: replay.length, delivered: at(282) }
}
