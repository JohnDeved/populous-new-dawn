import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { tick } from '../app/model.ts'
import { createWorld } from '../app/world-initialization.ts'
import { addBuilding } from '../app/construction-runtime.ts'
import { requestConstruction } from '../app/computer.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'
import { createLivePerson, registerLivePerson } from '../app/live-people.ts'

test('authored Mission 4 Tower recruits two ordinary workers before crew assignment', () => {
  const store = createGameStore()
  store.startMission(4)
  const w = store.getWorld()
  for (let turn = 0; turn < 100; turn++) {
    const ready = w.ai.tasks.filter(t => (t.flags & 1) && t.type === 0 && t.requested === 4 && t.phase === 5)
    tick(w, 1 / 12)
    const recruited = ready.find(t => t.phase === 6)
    if (!recruited) continue
    const plan = w.buildings.find(b => b.id === recruited.entity)
    assert.equal(w.turn, 65)
    assert.equal(plan?.kind, 'tower')
    assert.deepEqual(recruited.members, [13, 12])
    assert.deepEqual(recruited.members.map(id => w.units.find(u => u.id === id)?.native?.state), [14, 14])
    assert.ok(plan.builders.every(id => !id))
    return
  }
  assert.fail('authored Tower never recruited its crew')
})

test('construction retry distinguishes crews below two from crews at or above two', () => {
  for (const [size, retries, phase, after] of [
    [0, 15, 8, 16], [1, 15, 8, 16], [0, 16, 4, 16], [1, 16, 4, 16],
    [2, 15, 8, 15], [2, 16, 8, 16], [3, 16, 8, 16],
  ]) {
    const w = createWorld(4)
    w.turn = 61
    const plan = addBuilding(w, 'green', 'tower', { x: -48, z: -64 }, false, { plan: true })
    plan.builders = Array.from({ length: size }, (_, i) => 10 + i)
    assert.ok(requestConstruction(w.ai, 4, 0x36b6))
    const i = w.ai.tasks.findIndex(t => (t.flags & 1) && t.type === 0)
    const task = w.ai.tasks[i]
    Object.assign(task, { phase: 8, retries, entity: plan.id })
    w.ai.cursor = i
    const rng = w.randomState
    assert.notEqual(plan.progress, 1)
    stepComputerTasks(w, 3)
    assert.deepEqual([task.phase, task.retries, w.randomState], [phase, after, rng])
    assert.ok(w.buildings.includes(plan))
  }
})

test('absent phase-7 target retires the task and releases only its unprotected Brave', () => {
  const w = createWorld(4)
  w.turn = 61
  const members = w.units.filter(u => u.team === 'green' && u.kind === 'brave').slice(0, 3)
  const [unprotected, protectedBrave] = members
  for (const u of members) {
    u.native = createLivePerson(w, u)
    registerLivePerson(w, u.native)
    Object.assign(u.native, { state: 14, anchorX: 12345, anchorY: 31234, anchorFlags: 0xab })
  }
  protectedBrave.native.flags2 |= 0x100000
  assert.ok(requestConstruction(w.ai, 4, 0x36b6))
  const i = w.ai.tasks.findIndex(t => (t.flags & 1) && t.type === 0)
  const task = w.ai.tasks[i]
  Object.assign(task, { phase: 7, entity: 0xffff, members: [unprotected.id, protectedBrave.id] })
  w.ai.cursor = w.ai.selectionOwner = i
  w.ai.flags |= 2
  stepComputerTasks(w, 3)
  assert.deepEqual(members.map(u => u.native.state), [10, 14, 14])
  assert.deepEqual(members.map(u => [u.native.anchorX, u.native.anchorY, u.native.anchorFlags]),
    Array.from({ length: 3 }, () => [12345, 31234, 0xab]))
  assert.equal(task.flags & 3, 0)
  assert.equal(w.ai.selectionOwner, 10)
})
