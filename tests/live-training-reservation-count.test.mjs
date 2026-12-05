import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, addUnit, createWorld } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'
import { allocatePersonOrder, attachPersonOrder, writePersonOrder } from '../app/person-orders.ts'
import { orderEffects } from '../app/live-movement.ts'

// A controlled mission start supplies school capacity and idle Braves; the ordinary
// producer, not this fixture, allocates the primary zero-request training task.
function produceTraining(firstFree = 0) {
  const w = createWorld(3)
  const home = w.units.find(u => u.team === 'yellow')
  assert.ok(home)
  const people = Array.from({ length: 8 }, () => {
    const u = addUnit(w, 'yellow', 'brave', home)
    u.native = createLivePerson(w, u)
    u.native.state = 17
    return u
  })
  const school = addBuilding(w, 'yellow', 'camp', home, true)
  w.ai.cursor = 0
  for (const task of w.ai.tasks) task.flags = 0
  // Occupied earlier slots let the native-style allocator choose a nonzero index.
  for (let i = 0; i < firstFree; i++) w.ai.tasks[i].flags = 1
  w.ai.states = 64
  w.ai.attributes[7] = 100
  w.ai.attributes[33] = 250
  w.turn = 61
  stepComputerTasks(w, 2)
  const task = w.ai.tasks[firstFree]
  for (let i = 0; i < firstFree; i++) w.ai.tasks[i].flags = 0
  assert.deepEqual([task.type, task.target, task.requested], [6, school.id, 0])
  w.turn = 62
  const demand = w.units.filter(
    u => u.team === 'yellow' && u.hp > 0 && !u.ghost && u.kind !== 'warrior'
  ).length
  return { w, home, people, school, task, demand }
}

test('the only active training task never spends five places on itself, even at a nonzero index', () => {
  for (const index of [0, 3]) {
    const { w, task, demand } = produceTraining(index)
    assert.equal(w.ai.tasks.filter(t => t.flags & 1).length, 1)
    assert.ok(task.flags & 1)
    stepComputerTasks(w, 2)
    assert.equal(task.remaining, demand)
  }
})

test('zero-count training subtracts only an eligible same-model sibling reservation', () => {
  for (const [phase, active, sameModel, type, expected] of [
    [0, true, true, 6, 5],
    [2, true, true, 6, 5],
    [3, true, true, 6, 3],
    [4, true, true, 6, 3],
    [5, true, true, 6, 2],
    [6, true, true, 6, 2],
    [7, true, true, 6, 0],
    [2, false, true, 6, 0],
    [3, true, false, 6, 0],
    [3, true, true, 9, 0],
  ]) {
    const { w, home, task, demand } = produceTraining()
    const other = addBuilding(w, 'yellow', sameModel ? 'camp' : 'temple', home, true)
    Object.assign(w.ai.tasks[1], {
      type,
      flags: Number(active),
      phase,
      remaining: 3,
      selected: 2,
      target: other.id,
    })
    stepComputerTasks(w, 2)
    assert.equal(task.phase, 3)
    assert.equal(task.remaining, demand - expected)
  }
})

test('eligible tribe members with current command 8 contribute one each to committed training', () => {
  for (const [state, command, flags, slot, sameModel, expected] of [
    [10, 8, 0, 0, true, 1],
    [33, 8, 0, -1, true, 1],
    [17, 8, 0, 0, true, 0],
    [10, 3, 0, 0, true, 0],
    [10, 8, 1, 0, true, 0],
    [10, 8, 0, -1, false, 0],
  ]) {
    const { w, home, people, task, demand } = produceTraining()
    const p = people[0].native
    const target = addBuilding(w, 'yellow', sameModel ? 'camp' : 'temple', home, true)
    const id = allocatePersonOrder(w.buildingOrders)
    const order = w.buildingOrders.records[id]
    writePersonOrder(order, command, target.id, 0, 0)
    order.flags = flags
    p.state = state
    p.target = target.id
    attachPersonOrder(w.buildingOrders, p, id, slot, orderEffects(w))
    stepComputerTasks(w, 2)
    assert.equal(task.remaining, demand - expected)
  }
})
