import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { buildingAdmission } from '../app/live-building-entry.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

const red = w => w.campaignAIs[1]
const dock = w => w.buildings.find(b => b.id === 149)
const live = w => red(w).tasks.filter(t => t.flags & 1 && t.type === 16)
const boats = w => w.vehicles.filter(v => v.active && v.team === 'red')
function until(w, turn) {
  while (w.turn < turn) {
    const before = w.turn
    tick(w, 1 / 12)
    assert.equal(w.turn, before + 1)
  }
}

test('Mission 19 Red staffs the dock and funds the first Boat through a mid-selection save', async () => {
  let checkpoint
  const io = {
    write: async (_, v) => {
      checkpoint = structuredClone(v)
      return true
    },
    read: async () => ({ checkpoint, completed: [], incompatible: false }),
  }
  const store = createGameStore(io)
  store.startMission(19)
  const original = store.getWorld()
  until(original, 62)
  assert.equal(dock(original).team, 'red')
  assert.deepEqual(red(original).attributes.slice(20, 22), [8, 0])
  assert.equal(live(original).length, 0)
  const ids = [142, 143, 144, 145]
  for (const [turn, phase, lock] of [
    [63, 0, 10],
    [64, 3, 0],
    [65, 4, 0],
  ]) {
    until(original, turn)
    assert.deepEqual(
      live(original).map(t => [t.phase, t.target]),
      [[phase, 149]]
    )
    assert.equal(red(original).selectionOwner, lock)
  }
  assert.deepEqual(live(original)[0].members, ids)
  assert.equal(await store.saveCheckpoint(), true)
  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  for (const w of [original, fresh.getWorld()]) {
    assert.equal(w.turn, 65)
    const ai = red(w)
    assert.equal(ai.selectionOwner, 0)
    assert.deepEqual(ai.trainingSelections[0], ids)
    const crew = ids.map(id => w.units.find(u => u.id === id))
    assert.deepEqual(
      crew.map(u => u.native.state),
      [14, 14, 14, 14]
    )
    until(w, 66)
    assert.equal(live(w)[0].phase, 5)
    until(w, 67)
    assert.equal(live(w)[0].phase, 7)
    assert.equal(ai.selectionOwner, 10)
    assert.deepEqual(ai.trainingSelections[0], [])
    assert.deepEqual(
      crew.map(u => [
        currentPersonOrder(w.buildingOrders, u.entry.person)?.model,
        u.entry.person.target,
        u.work,
      ]),
      ids.map(() => [8, 149, 149])
    )
    until(w, 68)
    assert.equal(live(w).length, 0)
    until(w, 160)
    assert.equal(dock(w).admission.inside, 4)
    for (const [turn, stock] of [
      [232, 100],
      [244, 200],
      [314, 300],
      [322, 400],
    ]) {
      until(w, turn)
      assert.equal(boats(w).length, 0)
      assert.equal(dock(w).boatTimber, stock)
    }
    until(w, 323)
    assert.deepEqual(
      boats(w).map(v => [v.model, v.passengers[0]]),
      [[1, 144]]
    )
    assert.equal(dock(w).boatTimber, 0)
    assert.doesNotMatch(w.message, /Boat launched/)
  }
  fresh.restart()
  const restarted = fresh.getWorld()
  assert.equal(boats(restarted).length, 0)
  until(restarted, 65)
  assert.deepEqual(live(restarted)[0].members, ids)
})

test('Mission 19 uses Red’s quota, free slots and actual workshop entry gates', () => {
  const world = createWorld(19, 'scalable')
  until(world, 62)
  const entry = buildingAdmission(world, dock(world))
  const ai = red(world)
  const check = () => {
    const candidate = structuredClone(world)
    tick(candidate, 1 / 12)
    assert.equal(live(candidate).length, 0)
  }
  ai.states &= ~(1 << 16)
  check()
  ai.states |= 1 << 16
  ai.attributes[20] = 0
  check()
  ai.attributes[20] = 8
  entry.queueHead = 142
  check()
  entry.queueHead = 0
  entry.entering = 4
  check()
  entry.entering = 0
  entry.inside = 1
  check()
  entry.inside = 0
  for (const t of ai.tasks.slice(0, 6)) t.flags |= 1
  check()
  ai.tasks[5].flags = 0
  tick(world, 1 / 12)
  assert.deepEqual(
    live(world).map(t => t.target),
    [149]
  )
})

test('cancelling type 16 releases the lock and staged Braves without ordering them to a dock', () => {
  const w = createWorld(19, 'scalable')
  until(w, 65)
  const task = live(w)[0],
    ai = red(w)
  const crew = task.members.map(id => w.units.find(u => u.id === id))
  assert.equal(crew.length, 4)
  task.flags |= 2
  tick(w, 1 / 12)
  assert.equal(live(w).length, 0)
  assert.equal(ai.selectionOwner, 10)
  assert.deepEqual(ai.trainingSelections[0], [])
  assert.ok(crew.every(u => u.native?.state !== 14 && u.work !== 149))
})
