import test from 'node:test'
import assert from 'node:assert/strict'
import { addUnit, createWorld, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { entrance } from '../app/live-command.ts'
import { buildingAdmission } from '../app/live-building-entry.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

const green = w => w.campaignAIs[3]
const tasks = w => green(w).tasks.filter(t => t.flags & 1 && t.type === 7)
const tower = w => w.buildings.find(b => b.id === 1023)
function until(w, turn) {
  while (w.turn < turn) {
    const before = w.turn
    tick(w, 1 / 12)
    assert.equal(w.turn, before + 1)
  }
}

test('Green keeps its startup Warrior and retries automatic staffing after a saved empty selection', async () => {
  let checkpoint
  const io = {
    write: async (_, v) => {
      checkpoint = structuredClone(v)
      return true
    },
    read: async () => ({ checkpoint, completed: [], incompatible: false }),
  }
  const store = createGameStore(io)
  store.startMission(2)
  const w = store.getWorld()
  until(w, 1)
  assert.deepEqual(
    tasks(w).map(t => [t.target, t.requested]),
    [[22, 3]]
  )
  until(w, 444)
  assert.equal(tower(w).progress, 1)
  assert.equal(tasks(w).length, 0)
  assert.equal(green(w).producers.find(p => p.id === 2).attempts, 5)
  until(w, 445)
  assert.deepEqual(
    tasks(w).map(t => [t.phase, t.target, t.requested]),
    [[0, 1023, 0]]
  )
  until(w, 447)
  assert.equal(await store.saveCheckpoint(), true)
  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  for (const world of [w, fresh.getWorld()]) {
    const ai = green(world)
    assert.equal(world.turn, 447)
    assert.equal(ai.selectionOwner, 1)
    assert.equal(tasks(world)[0].phase, 3)
    until(world, 449)
    assert.equal(tasks(world)[0].phase, 7)
    assert.equal(ai.selectionOwner, 10)
    assert.deepEqual(tasks(world)[0].members, [])
    until(world, 451)
    assert.equal(tasks(world).length, 0)
    until(world, 509)
    assert.deepEqual(
      tasks(world).map(t => [t.phase, t.target, t.requested]),
      [[0, 1023, 0]]
    )
    assert.equal(tower(world).admission.inside, 0)
    assert.deepEqual(
      world.units.filter(u => u.inside === 22).map(u => u.id),
      [21]
    )
  }
  fresh.restart()
  const restarted = fresh.getWorld()
  until(restarted, 1)
  assert.deepEqual(
    tasks(restarted).map(t => [t.target, t.requested]),
    [[22, 3]]
  )
})

test('Green needs the state bit, no pending type 7 and an eligible Tower in the retained list', () => {
  const w = createWorld(2)
  until(w, 444)
  for (const change of [
    c => {
      green(c).states &= ~128
    },
    c => {
      green(c).constructionBuildings = green(c).constructionBuildings.filter(b => b.id !== 1023)
    },
    c => {
      tower(c).progress = 0.8
    },
    c => {
      buildingAdmission(c, tower(c)).inside = 1
    },
    c => {
      Object.assign(green(c).tasks[4], { flags: 1, type: 7, target: 22, requested: 3 })
    },
  ]) {
    const c = structuredClone(w)
    change(c)
    tick(c, 1 / 12)
    assert.equal(
      tasks(c).some(t => t.target === 1023),
      false
    )
  }
})

test('A controlled Firewarrior census makes the occupied Warrior Tower the first candidate', () => {
  const w = createWorld(2)
  until(w, 444)
  addUnit(w, 'green', 'firewarrior', entrance(w, tower(w)))
  tick(w, 1 / 12)
  assert.deepEqual(
    tasks(w).map(t => [t.target, t.requested]),
    [[22, 0]]
  )
})

test('A supplied eligible model receives order 8 and reaches the real Tower through ordinary entry', () => {
  const w = createWorld(2)
  until(w, 447)
  for (const kind of ['preacher', 'firewarrior', 'warrior']) {
    const c = structuredClone(w),
      b = tower(c)
    const u = addUnit(c, 'green', kind, entrance(c, b))
    until(c, 449)
    if (kind === 'warrior') {
      assert.deepEqual(tasks(c)[0].members, [])
      assert.equal(tasks(c)[0].phase, 7)
      continue
    }
    assert.deepEqual(tasks(c)[0].members, [u.id])
    assert.equal(u.native.state, 14)
    until(c, 453)
    assert.equal(currentPersonOrder(c.buildingOrders, u.entry.person)?.model, 8)
    assert.equal(u.work, b.id)
    assert.equal(green(c).selectionOwner, 10)
    until(c, 500)
    assert.equal(u.inside, b.id)
    assert.equal(b.admission.occupants[0], u.id)
  }
})
