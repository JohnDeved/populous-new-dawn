import test from 'node:test'
import assert from 'node:assert/strict'
import { addUnit, createWorld } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

test('defense recenter and fallback redirect only people with the exact active owner byte', () => {
  const w = createWorld(3)
  const home = w.units.find(u => u.kind === 'brave' && u.team === 'yellow')
  const rows = [1, 0, 2, 129, 255].map(owner => {
    const u = addUnit(w, 'yellow', 'brave', home)
    const p = (u.native = createLivePerson(w, u))
    Object.assign(p, { state: 25, computerAssignment: owner })
    return p
  })
  for (const t of w.ai.tasks) t.flags = 0
  const task = w.ai.tasks[0]
  Object.assign(task, { type: 8, flags: 1, phase: 6, defense: { center: 0x6464, recenter: true } })
  w.turn = 1
  w.ai.cursor = 0
  const oldOrders = rows.map(p => currentPersonOrder(w.buildingOrders, p))
  stepComputerTasks(w, 2)
  assert.equal(task.defense.recenter, false)
  assert.equal(task.defense.center, ((rows[0].x >>> 8) & 254) | (rows[0].y & 0xfe00))
  assert.equal(currentPersonOrder(w.buildingOrders, rows[0])?.model, 3)
  for (const [i, p] of rows.entries())
    if (i) assert.equal(currentPersonOrder(w.buildingOrders, p), oldOrders[i])
})
