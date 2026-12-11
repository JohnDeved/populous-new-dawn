import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'

// Observe the authored workshop without injecting a worker, supplying stock,
// accelerating turns or changing the world. Camera focus assists real picks.
export default async function workshop({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 15', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () => !window.testScene.world.paused && !window.testScene.world.inputMask
  )
  const pick = async person =>
    page.evaluate(async person => {
      const s = window.testScene,
        w = s.world,
        house = w.buildings.find(b => b.id === 120)
      const candidates = person
        ? w.units
            .filter(u => u.kind === 'brave' && u.team === 'blue' && u.inside === null && u.hp > 0)
            .sort(
              (a, b) =>
                Math.hypot(a.x - house.x, a.z - house.z) - Math.hypot(b.x - house.x, b.z - house.z)
            )
        : [house]
      for (const obj of candidates.slice(0, 12)) {
        s.focus(obj)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const rect = s.renderer.domElement.getBoundingClientRect(),
          p = s.screen(obj)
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
            if (person ? hit?.id === obj.id : !hit && s.pickWorldObject(e)?.id === obj.id)
              return { id: obj.id, x, y, turn: w.turn }
          }
      }
      throw Error('Could not pick ' + (person ? 'Brave' : 'Boat House') + ' at ' + w.turn)
    }, person)
  const unit = await pick(true)
  await page.mouse.click(unit.x, unit.y)
  assert.deepEqual(await page.evaluate(() => window.testScene.world.selected), [unit.id])
  const building = await pick(false)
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
      s.gameClock.afterTurn = () => {
        after()
        const v = w.vehicles.find(v => v.active && v.team === 'blue' && v.passengers.includes(u.id))
        const p = u.entry?.person ?? u.native
        rows.push({
          turn: w.turn,
          inside: u.inside,
          cargo: u.cargo,
          timer: b.timer,
          constructionLogs: b.logs,
          support: p?.supportHeight,
          workerTree: u.tree,
          vehicle: v?.id,
          passengers: v?.passengers.slice(),
          model: v?.model,
        })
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
  let trace
  try {
    await page.mouse.click(building.x, building.y)
    await page.waitForFunction(id => window.workshopRows.some(r => r.inside === id), building.id, {
      timeout: 35000,
    })
    await page.screenshot({ path: join(output, 'staffed.png') })
    await page.waitForFunction(
      () => window.workshopRows.some(r => r.vehicle) || window.workshopRows.length >= 1200,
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
  assert.ok(staff.length)
  const launch = trace.rows.find(r => r.vehicle)
  if (launch) {
    assert.equal(launch.model, 1)
    assert.deepEqual(launch.passengers, [unit.id])
  }
  return {
    unit,
    building,
    before,
    input: trace.input,
    first: staff[0],
    last: staff.at(-1),
    staffed: staff.length,
    cargo: [...new Set(trace.rows.map(r => r.cargo))],
    support: [...new Set(trace.rows.map(r => r.support))],
    assignedTrees: [...new Set(trace.rows.map(r => r.workerTree))],
    launch,
  }
}
