import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame } from '../browser-game.mjs'
import { selectWorkshopCrew } from './mission15-workshop.mjs'

// Camera-assisted player selection, trusted command and real-time Save and Load.
// The observers read the live turn and painter without injecting crew or timber.
export default async function workpiece({ page, output }) {
  const { crew, building } = await selectWorkshopCrew(page, 2)
  const ids = crew.map(u => u.id)
  await page.evaluate(ids => {
    const s = window.testScene,
      w = s.world
    window.boatRows = []
    window.sampleBoat = w => {
      const b = w.buildings.find(o => o.id === 120)
      const boat = w.vehicles.find(
        v => v.active && v.team === 'blue' && v.passengers.some(i => ids.includes(i))
      )
      return {
        turn: w.turn,
        stock: b.boatTimber,
        inside: w.units.filter(u => u.inside === 120).map(u => u.id),
        piece: b.boatWorkpiece && { ...b.boatWorkpiece },
        boat: boat?.id,
        passengers: boat?.passengers.slice(),
      }
    }
    const after = s.gameClock.afterTurn
    s.gameClock.afterTurn = () => {
      after()
      window.boatRows.push(window.sampleBoat(w))
    }
    window.stopWorkpiece = () => {
      s.gameClock.afterTurn = after
      return { rows: window.boatRows, input: window.staffInput }
    }
    document.addEventListener(
      'pointerup',
      e => (window.staffInput = { trusted: e.isTrusted, turn: w.turn, tag: e.target.tagName }),
      { once: true, capture: true }
    )
  }, ids)
  const faceDock = async () => {
    await page.mouse.move(320, 600)
    await page.evaluate(async () => {
      const scene = window.testScene
      scene.cameraBearing = Math.PI / 2
      scene.focus({ x: -57, z: -31 })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
  }
  const capture = async name => {
    const state = await page.evaluate(() => {
      const s = window.testScene,
        models = []
      s.objects.traverseVisible(o => {
        if (o.userData.nativeModel === 143)
          models.push({
            stage: o.userData.stage,
            triangles: o.geometry.attributes.position.count / 3,
            drawn: !!s.view.painter.source(o),
            position: o.parent.position.toArray(),
          })
      })
      return { row: window.sampleBoat(s.world), models }
    })
    await page.screenshot({ path: join(output, name + '.png') })
    writeFileSync(join(output, name + '.json'), JSON.stringify(state))
    return state
  }
  const menu = page.locator('dialog[data-original-pause-menu]')
  const row = name => menu.getByRole('button', { name, exact: true })
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  let trace, saved
  const shots = []
  try {
    await page.mouse.click(building.x, building.y)
    await page.waitForFunction(() => window.boatRows.some(r => r.inside.length === 2), null, {
      timeout: 50000,
    })
    await faceDock()
    for (const stock of [100, 200, 300]) {
      await page.waitForFunction(stock => window.boatRows.some(r => r.stock >= stock), stock, {
        timeout: 90000,
      })
      await page.waitForFunction(
        stock =>
          window.boatRows.at(-1).turn >= window.boatRows.find(r => r.stock >= stock).turn + 12,
        stock
      )
      shots.push(await capture('stock' + stock))
      if (stock === 100) {
        await settings.click()
        saved = await page.evaluate(() => window.sampleBoat(window.testScene.world))
        assert.equal(saved.piece.stage, 1)
        await row('Save Game').click()
        await row('Save checkpoint').click()
        await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
        await row('Back').click()
        await row('Continue Game').click()
      }
    }
    await page.waitForFunction(() => window.boatRows.some(r => r.boat), null, { timeout: 90000 })
    shots.push(await capture('launch'))
  } finally {
    trace = await page.evaluate(() => window.stopWorkpiece())
    writeFileSync(join(output, 'trace.json'), JSON.stringify({ ids, building, ...trace }))
  }
  assert.ok(trace.rows.every((r, i, rows) => !i || r.turn === rows[i - 1].turn + 1))
  assert.ok(trace.input.trusted && trace.input.tag === 'CANVAS')
  assert.ok(
    shots
      .slice(0, 3)
      .every(s => s.models.length === 1 && s.models[0].drawn && s.row.inside.length === 2)
  )
  assert.deepEqual(
    shots.map(s => s.models.map(m => [m.stage, m.triangles])),
    [[[1, 34]], [[2, 50]], [[3, 56]], [[4, 81]]]
  )
  assert.deepEqual(
    [...new Set(trace.rows.map(r => r.piece?.stage).filter(s => s !== undefined))],
    [0, 1, 2, 3]
  )
  const launch = trace.rows.find(r => r.boat)
  assert.equal(launch.piece, null)
  assert.equal(launch.stock, 0)
  assert.equal(launch.passengers.length, 1)
  assert.deepEqual(
    [...launch.inside, ...launch.passengers].sort((a, b) => a - b),
    [...ids].sort((a, b) => a - b)
  )
  const expected = trace.rows.filter(r => r.turn >= saved.turn && r.turn <= launch.turn)
  assert.deepEqual(expected[0], saved)
  await page.evaluate(() => {
    const store = window.testStore,
      original = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const w = store.getWorld()
      if (w === original) return
      unsubscribe()
      window.restoredBoat = window.sampleBoat(w)
    })
  })
  await settings.click()
  await row('Load Game').click()
  await row('Load checkpoint').click()
  await page.waitForFunction(() => window.restoredBoat)
  assert.deepEqual(await page.evaluate(() => window.restoredBoat), saved)
  await page.waitForFunction(
    () => window.testSceneRef.current?.world === window.testStore.getWorld()
  )
  await bindGame(page)
  // Load restores the starting camera. A culled hull has no painter submission.
  await faceDock()
  await page.waitForFunction(() => {
    const s = window.testScene,
      group = s.buildingMeshes.get(120)?.userData.boatWorkpiece
    return group && !!s.view.painter.source(group.children[0])
  })
  const loaded = await capture('loaded')
  assert.equal(loaded.models.length, 1)
  assert.deepEqual(loaded.row, expected[loaded.row.turn - saved.turn])
  assert.equal(loaded.models[0].stage, loaded.row.piece.stage)
  await page.waitForFunction(() => !!window.sampleBoat(window.testScene.world).boat, null, {
    timeout: 145000,
  })
  const relaunched = await capture('relaunched')
  assert.deepEqual(
    relaunched.models.map(m => m.stage),
    [4]
  )
  assert.deepEqual(relaunched.row.passengers, launch.passengers)
  assert.equal(relaunched.row.boat, launch.boat)
  return { ids, building, input: trace.input, shots, saved, loaded, relaunched }
}
