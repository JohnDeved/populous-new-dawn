import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

const yellow = w => w.campaignAIs[2]
const timber = w => yellow(w).tasks.filter(t => t.flags & 1 && t.type === 1)
const attempts = w => yellow(w).producers.find(p => p.id === 11).attempts
const worker = (w, id) => w.units.find(u => u.id === id)
const logs = w => w.trees.filter(tree => tree.model === 11)
function until(w, turn) {
  while (w.turn < turn) {
    const before = w.turn
    tick(w, 1 / 12)
    assert.equal(w.turn, before + 1)
  }
}
function checkpointStore() {
  let checkpoint
  const io = {
    write: async (_, v) => {
      checkpoint = structuredClone(v)
      return true
    },
    read: async () => ({ checkpoint, completed: [], incompatible: false }),
  }
  const store = createGameStore(io)
  store.startMission(9)
  return {
    store,
    async restore() {
      assert.equal(await store.saveCheckpoint(), true)
      const fresh = createGameStore(io)
      assert.equal(await fresh.restoreCheckpoint(), true)
      assert.equal(fresh.loadCheckpoint(), true)
      return fresh.getWorld()
    },
  }
}

test('Mission 9 Matak waits behind housing, scans from the authored base and resumes a held selection', async () => {
  const { store, restore } = checkpointStore()
  const w = store.getWorld(),
    ai = yellow(w)
  assert.deepEqual(ai.timberSearch, { inner: 5, outer: 40, center: 0 })
  assert.equal(ai.flags & 0x20000, 0x20000)
  assert.ok(!ai.pendingCommands.some(c => [1165, 1166].includes(c.opcode)))
  assert.equal(w.campaignAIs[1], null)
  const other = createGameStore()
  other.startMission(3)
  assert.equal(yellow(other.getWorld()).timberSearch, undefined)
  assert.equal(yellow(other.getWorld()).flags & 0x20000, 0)
  until(w, 62)
  assert.deepEqual(
    ai.tasks.filter(t => t.flags & 1).map(t => t.type),
    [9, 3]
  )
  assert.equal(attempts(w), 0)
  until(w, 125)
  assert.deepEqual(timber(w), [])
  for (const [turn, phase, scan, target] of [
    [126, 0, 80, 0],
    [128, 2, 120, 0],
    [130, 4, 132, 0x5c50],
    [132, 7, 132, 0x5c50],
    [134, 7, 132, 0x5c50],
  ]) {
    until(w, turn)
    assert.equal(attempts(w), 1)
    assert.deepEqual(
      timber(w).map(t => [t.origin, t.phase, t.requested, t.remaining, t.target]),
      [[0x5046, phase, scan, 6479, target]]
    )
  }
  for (const world of [w, await restore()]) {
    const a = yellow(world)
    assert.equal(world.turn, 134)
    assert.equal(a.selectionOwner, 1)
    assert.deepEqual(a.trainingSelections[1], [8, 9])
    assert.deepEqual(timber(world)[0].members, [8, 9])
    for (const id of [8, 9]) assert.equal(worker(world, id).native.state, 14)
    for (const [turn, phase] of [
      [136, 6],
      [138, 8],
      [140, 3],
    ]) {
      until(world, turn)
      assert.equal(timber(world)[0].phase, phase)
    }
    assert.equal(a.selectionOwner, 10)
    assert.deepEqual(a.trainingSelections[1], [])
    for (const id of [8, 9]) {
      const orders = worker(world, id)
        .native.commands.filter(Boolean)
        .map(k => world.buildingOrders.records[k])
      assert.deepEqual(
        orders.map(o => [o.model, o.a, o.b, o.flags]),
        [
          [7, 20608, 23680, 12],
          [3, 18048, 20608, 0],
          [9, 18048, 20608, 0],
        ]
      )
    }
    until(world, 142)
    assert.deepEqual(timber(world), [])
  }
})

test('Mission 9 continues the actual order 9 after Load and drops each carried log once', async () => {
  const { store, restore } = checkpointStore()
  const w = store.getWorld()
  until(w, 258)
  const deliveries = world => {
    const result = []
    assert.equal(world.turn, 258)
    assert.equal(currentPersonOrder(world.buildingOrders, worker(world, 8).native).model, 9)
    for (const [turn, first, second, count] of [
      [263, 1, 1, 0],
      [264, 0, 1, 1],
      [281, 0, 1, 1],
      [282, 0, 0, 2],
      [300, 0, 0, 2],
    ]) {
      until(world, turn)
      for (const [id, cargo] of [
        [8, first],
        [9, second],
      ]) {
        const u = worker(world, id)
        assert.deepEqual([u.cargo, u.native.cargo], [cargo, 100 * cargo])
      }
      const dropped = logs(world)
      assert.equal(dropped.length, count)
      for (const tree of dropped) assert.equal(tree.logs, 1)
      result.push(dropped.map(t => [t.id, t.x, t.z]))
    }
    return result
  }
  const loaded = await restore()
  assert.deepEqual(deliveries(loaded), deliveries(w))
})

test('Mission 9 alternate timber request respects the tribe flag and disabled state', () => {
  for (const disable of [
    ai => {
      ai.flags &= ~0x20000
    },
    ai => {
      ai.states &= ~2
    },
  ]) {
    const { store } = checkpointStore()
    const w = store.getWorld()
    disable(yellow(w))
    until(w, 126)
    assert.equal(attempts(w), 1)
    assert.deepEqual(timber(w), [])
    until(w, 145)
    assert.equal(yellow(w).selectionOwner, 10)
    for (const id of [8, 9]) assert.equal(worker(w, id).native.state, 19)
  }
})

test('Mission 9 cannot resume a held slot without its current Matak configuration', async () => {
  let saved
  const writer = createGameStore({
    write: async (_, v) => {
      saved = structuredClone(v)
      return true
    },
  })
  writer.startMission(9)
  until(writer.getWorld(), 134)
  assert.equal(yellow(writer.getWorld()).selectionOwner, 1)
  assert.equal(await writer.saveCheckpoint(), true)
  for (const damage of [
    ai => {
      delete ai.timberSearch
    },
    ai => {
      ai.timberSearch.inner = -1
    },
    ai => {
      ai.timberSearch.outer = 256
    },
    ai => {
      ai.timberSearch.center = 65536
    },
    ai => {
      ai.timberSearch.center = 1.5
    },
    ai => {
      delete ai.constructionBuildings
    },
    ai => {
      ai.constructionRadius = NaN
    },
  ]) {
    const disk = structuredClone(saved)
    damage(yellow(disk.world))
    const before = structuredClone(disk)
    let writes = 0
    const reader = createGameStore({
      read: async () => ({ checkpoint: disk, completed: [1], incompatible: false }),
      write: async () => {
        writes++
        return true
      },
    })
    const active = reader.getWorld()
    assert.equal(await reader.restoreCheckpoint(), false, String(damage))
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(reader.getWorld(), active)
    assert.deepEqual(reader.getCompletedMissions(), [1])
    assert.equal(writes, 0)
    assert.deepEqual(disk, before)
  }
})
