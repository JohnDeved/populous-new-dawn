import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'

// Real clicks and camera-assisted picks on the authored workshop. Only the
// comparison replay advances the loaded world in a loop.
export async function selectWorkshopCrew(page, count) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 15', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  // The initial Braves enter their Huts around turn 50. Select from the
  // next group outdoors so a worker cannot disappear as we resume and aim.
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => window.testScene.world.turn >= 80)
  await page.getByRole('button', { name: 'Pause game', exact: true }).click()
  await page.waitForFunction(
    () => window.testScene.world.paused && !window.testScene.world.inputMask
  )
  const pick = async person =>
    page.evaluate(async person => {
      const s = window.testScene,
        w = s.world,
        house = w.buildings.find(b => b.id === 120)
      const candidates = person
        ? w.units
            .filter(
              u =>
                u.kind === 'brave' &&
                u.team === 'blue' &&
                !w.selected.includes(u.id) &&
                u.inside === null &&
                u.hp > 0
            )
            .sort(
              (a, b) =>
                Math.hypot(a.x - house.x, a.z - house.z) - Math.hypot(b.x - house.x, b.z - house.z)
            )
        : [house]
      for (const obj of candidates.slice(0, 12)) {
        s.focus(obj)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const rect = s.renderer.domElement.getBoundingClientRect()
        if (person) {
          // Aim at the drawn sprite, then let the live picker reject occluded Braves.
          const bounds = s.picking.personBounds(obj.id, rect)
          if (!bounds) continue
          const x = rect.left + bounds.x + bounds.width / 2
          const y = rect.top + bounds.y + bounds.height / 2
          if (
            document.elementFromPoint(x, y) === s.renderer.domElement &&
            s.pickUnit({ clientX: x, clientY: y })?.id === obj.id
          )
            return { id: obj.id, x, y, turn: w.turn }
          continue
        }
        const p = s.screen(obj)
        for (let radius = 0; radius < 85; radius += 3)
          for (let k = 0; k < 24; k++) {
            const x = Math.round(
              rect.left + ((p.x + 1) * rect.width) / 2 + radius * Math.cos((k * Math.PI) / 12)
            )
            const y = Math.round(
              rect.top + ((1 - p.y) * rect.height) / 2 + radius * Math.sin((k * Math.PI) / 12)
            )
            const e = { clientX: x, clientY: y }
            if (document.elementFromPoint(x, y) !== s.renderer.domElement) continue
            const hit = s.pickUnit(e)
            if (!hit && s.pickWorldObject(e)?.id === obj.id)
              return { id: obj.id, x, y, turn: w.turn }
          }
      }
      throw Error('Could not pick ' + (person ? 'Brave' : 'Boat House') + ' at ' + w.turn)
    }, person)
  const crew = []
  for (let i = 0; i < count; i++) {
    const unit = await pick(true)
    if (i) await page.keyboard.down('Control')
    try {
      await page.mouse.click(unit.x, unit.y)
    } finally {
      if (i) await page.keyboard.up('Control')
    }
    crew.push(unit)
  }
  const checkSelection = async () =>
    assert.deepEqual(
      (await page.evaluate(() => window.testScene.world.selected)).sort((a, b) => a - b),
      crew.map(u => u.id).sort((a, b) => a - b)
    )
  await checkSelection()
  await resume.click()
  await page.waitForFunction(
    () => !window.testScene.world.paused && window.testScene.world.turn >= 80
  )
  await checkSelection()
  return { crew, building: await pick(false) }
}

export default async function workshop({ page, output }) {
  const {
    crew: [unit],
    building,
  } = await selectWorkshopCrew(page, 1)
  const before = await page.evaluate(
    ({ unit, building }) => {
      const s = window.testScene,
        w = s.world,
        b = w.buildings.find(o => o.id === building.id),
        u = w.units.find(o => o.id === unit.id)
      const rows = (window.workshopRows = [])
      const after = s.gameClock.afterTurn
      const input = e => {
        window.staffInput = { trusted: e.isTrusted, turn: w.turn, tag: e.target.tagName }
      }
      document.addEventListener('pointerup', input, { once: true, capture: true })
      window.sampleWorkshop = w => {
        const u = w.units.find(o => o.id === unit.id)
        const b = w.buildings.find(o => o.id === building.id)
        const v = w.vehicles.find(v => v.active && v.team === 'blue' && v.passengers.includes(u.id))
        const p = u.entry?.person ?? u.native
        return {
          turn: w.turn,
          inside: u.inside,
          cargo: p?.cargo,
          stock: b.boatTimber,
          phase: u.entry?.workshop?.phase,
          fetching: u.entry?.workshop?.fetching,
          x: p?.x,
          y: p?.y,
          target: p?.target,
          wood: w.trees.find(t => t.id === p?.target)?.logs,
          timer: b.timer,
          constructionLogs: b.logs,
          substate: p?.substate,
          support: p?.supportHeight,
          goal: [p?.goalX, p?.goalY],
          workerTree: u.tree,
          vehicle: v?.id,
          passengers: v?.passengers.slice(),
          model: v?.model,
        }
      }
      s.gameClock.afterTurn = () => {
        after()
        rows.push(window.sampleWorkshop(w))
      }
      window.stopWorkshop = () => {
        s.gameClock.afterTurn = after
        return { rows, input: window.staffInput }
      }
      return {
        turn: w.turn,
        house: b.id,
        kind: b.kind,
        team: b.team,
        progress: b.progress,
        stock: b.boatTimber,
        timer: b.timer,
        inside: u.inside,
        cargo: u.cargo,
        blueVehicles: w.vehicles.filter(v => v.team === 'blue').length,
      }
    },
    { unit, building }
  )
  assert.equal(before.kind, 'boatHouse')
  assert.equal(before.progress, 1)
  assert.equal(before.team, 'blue')
  assert.equal(before.inside, null)
  assert.equal(before.cargo, 0)
  assert.equal(before.blueVehicles, 0)
  assert.equal(before.stock, 0)
  const menu = page.locator('dialog[data-original-pause-menu]')
  const row = name => menu.getByRole('button', { name, exact: true })
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  let trace, saved
  try {
    await page.mouse.click(building.x, building.y)
    await page.waitForFunction(id => window.workshopRows.some(r => r.inside === id), building.id, {
      timeout: 35000,
    })
    await page.screenshot({ path: join(output, 'staffed.png') })
    await page.waitForFunction(() => window.workshopRows.some(r => r.stock >= 100), null, {
      timeout: 85000,
    })
    await page.screenshot({ path: join(output, 'partial.png') })
    await settings.click()
    saved = await page.evaluate(() => window.sampleWorkshop(window.testScene.world))
    assert.ok(saved.stock >= 100 && saved.stock < 400)
    await row('Save Game').click()
    await row('Save checkpoint').click()
    await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
    await row('Back').click()
    await row('Continue Game').click()
    await page.waitForFunction(
      () => window.workshopRows.some(r => r.vehicle) || window.workshopRows.length >= 1800,
      null,
      { timeout: 145000 }
    )
    await page.screenshot({ path: join(output, 'after.png') })
  } finally {
    trace = await page.evaluate(() => window.stopWorkshop())
    writeFileSync(
      join(output, 'workshop.json'),
      JSON.stringify({ unit, building, before, ...trace }, null, 2)
    )
  }
  assert.ok(trace.input.trusted && trace.input.tag === 'CANVAS')
  assert.ok(trace.rows.every((row, i, rows) => !i || row.turn === rows[i - 1].turn + 1))
  const staff = trace.rows.filter(r => r.inside === building.id)
  assert.ok(staff.length >= 2)
  const [admitted, started] = staff
  assert.equal(admitted.substate, 10)
  assert.equal(admitted.support, 0)
  assert.deepEqual(admitted.goal, [53504, 5888])
  assert.equal(started.substate, 11)
  assert.equal(started.phase, 47)
  assert.equal(started.support, 70)
  assert.deepEqual(started.goal, [52992, 5888])
  const launch = trace.rows.find(r => r.vehicle)
  assert.ok(launch)
  assert.equal(launch.model, 1)
  assert.deepEqual(launch.passengers, [unit.id])
  assert.equal(launch.stock, 0)
  assert.deepEqual([...new Set(staff.map(r => r.stock))], [0, 100, 200, 300, 400])
  assert.ok(staff.every(r => r.timer === 0 && r.constructionLogs === 5))
  const pickups = staff.filter((r, i) => i && r.cargo === 100 && staff[i - 1].cargo === 0)
  assert.equal(pickups.length, 4)
  for (const pickup of pickups) {
    const prior = staff.find(r => r.turn === pickup.turn - 1)
    assert.equal(pickup.target, prior.target)
    assert.ok(prior.wood >= 1)
    // A sub-log remainder retires the tree in the same visit (004a79f0).
    assert.equal(
      Math.round((pickup.wood ?? 0) * 100),
      prior.wood < 2 ? 0 : Math.round(prior.wood * 100) - 100
    )
  }
  const expected = trace.rows.filter(r => r.turn >= saved.turn && r.turn <= launch.turn)
  assert.deepEqual(expected[0], saved)
  await page.evaluate(async count => {
    const { tick } = await import('/app/model.ts')
    const old = window.testStore.getWorld()
    const unsubscribe = window.testStore.subscribe(() => {
      const w = window.testStore.getWorld()
      if (w === old) return
      unsubscribe()
      queueMicrotask(() => {
        const rows = [window.sampleWorkshop(w)]
        if (w.paused) throw Error('Loaded workshop is paused')
        while (rows.length < count) {
          tick(w, 1 / 12)
          rows.push(window.sampleWorkshop(w))
        }
        window.replayedWorkshop = rows
      })
    })
  }, expected.length)
  await settings.click()
  await row('Load Game').click()
  await row('Load checkpoint').click()
  await page.waitForFunction(() => window.replayedWorkshop)
  const replayed = await page.evaluate(() => window.replayedWorkshop)
  writeFileSync(join(output, 'replayed.json'), JSON.stringify(replayed))
  assert.equal(replayed.length, expected.length)
  for (let i = 0; i < expected.length; i++) assert.deepEqual(replayed[i], expected[i])
  return {
    unit,
    building,
    before,
    input: trace.input,
    saved,
    compared: expected.length,
    pickups: pickups.map(r => [r.turn, r.target, r.wood]),
    first: staff[0],
    last: staff.at(-1),
    staffed: staff.length,
    cargo: [...new Set(trace.rows.map(r => r.cargo))],
    support: [...new Set(trace.rows.map(r => r.support))],
    assignedTrees: [...new Set(trace.rows.map(r => r.workerTree))],
    launch,
  }
}
