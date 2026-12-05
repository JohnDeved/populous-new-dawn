import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, createWorld } from '../app/model.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

test('Tower staffing phase four only advances its task phase to five', () => {
  for (const index of [0, 2, 9]) {
    const w = createWorld(3)
    const home = w.units.find(u => u.team === 'yellow' && u.kind === 'brave')
    const b = addBuilding(w, 'yellow', 'tower', home, true)
    for (const t of w.ai.tasks) t.flags = 0
    const task = w.ai.tasks[index]
    Object.assign(task, {
      type: 7,
      phase: 4,
      flags: 1,
      requested: 2,
      target: b.id,
      members: [home.id],
    })
    w.ai.cursor = index
    w.ai.commandDelay = 20
    w.turn = 1
    const before = structuredClone(task)
    const otherTasks = w.ai.tasks.map(t => structuredClone(t))
    const effect = [w.randomState, w.buildingOrders.active, w.projectiles.length, w.ai.commandDelay]
    stepComputerTasks(w, 2)
    assert.deepEqual(task, { ...before, phase: 5 })
    for (const [i, t] of w.ai.tasks.entries()) if (i !== index) assert.deepEqual(t, otherTasks[i])
    assert.deepEqual(
      [w.randomState, w.buildingOrders.active, w.projectiles.length, w.ai.commandDelay],
      effect
    )
    assert.equal(w.ai.cursor, (index + 1) % 10)
  }
})
