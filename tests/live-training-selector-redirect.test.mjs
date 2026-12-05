import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, createWorld } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

test('actual training recruitment recruits a busy Brave through active redirect orders 11 and 25, with a separate order-6 arm', () => {
  for (const [state, model, flags, expected] of [
    [10, 11, 0, true],
    [10, 25, 0, true],
    [33, 11, 0, true],
    [33, 25, 2, true],
    [17, 11, 0, false],
    [33, 11, 1, false],
    [10, 25, 1, false],
    [10, 3, 0, false],
    [33, 6, 0, true],
  ]) {
    const w = createWorld(3)
    const u = w.units.find(u => u.team === 'yellow' && u.kind === 'brave')
    for (const other of w.units) if (other !== u && other.team === 'yellow') other.hp = 0
    const school = addBuilding(w, 'yellow', 'camp', u, true)
    const p = (u.native = createLivePerson(w, u))
    Object.assign(p, {
      state,
      commandStatus: 25,
      computerAssignment: 1,
      workFlags: 1,
      flags3: 0x40000,
      immediateCommand: 1,
    })
    Object.assign(w.buildingOrders.records[1], { model, flags })
    for (const t of w.ai.tasks) t.flags = 0
    w.ai.cursor = 0
    w.turn = 0
    const task = w.ai.tasks[0]
    Object.assign(task, {
      type: 6,
      phase: 4,
      flags: 1,
      requested: 1,
      remaining: 1,
      selected: 0,
      target: school.id,
    })
    stepComputerTasks(w, 2)
    const info = [state, model, flags].join('/')
    assert.equal(task.phase, expected ? 5 : 8, info)
    assert.deepEqual(w.ai.trainingSelections[0], expected ? [u.id] : [], info)
    assert.equal(p.state, expected ? 14 : state, info)
  }
})
