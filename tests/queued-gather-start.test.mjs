import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { cancelInteraction, command, tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { setSelection } from '../app/selection-runtime.ts'
import { finishLevelStart } from './level-start-fixture.mjs'

const brave = w => w.units.find(u => u.id === 120)
const tree = (w, id) => w.trees.find(t => t.id === id)
const order = w => currentPersonOrder(w.buildingOrders, brave(w).native)
const step = w => tick(w, 1 / 12)

function gather(w, id, queued) {
  setSelection(w, [120])
  assert.equal(command(w, tree(w, id), { ctrlKey: queued }), true)
  cancelInteraction(w)
}

// Unlike a protected handoff between two pre-staged orders, this second
// command arrives after the Brave has already earned and kept a full load.
test('a newly queued tree drops earned timber once and continues gathering across Load', async () => {
  let saved
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (key, value) => {
      assert.equal(key, 'latest')
      saved = structuredClone(value)
      return true
    },
  }
  const store = createGameStore(io)
  store.startMission(10)
  const w = finishLevelStart(store.getWorld())
  const u = brave(w)
  assert.equal(u.kind, 'brave')
  const stock = tree(w, 108).logs
  gather(w, 108, false)
  for (let i = 0; i < 1200 && !u.cargo && u.hp > 0; i++) step(w)
  assert.equal(tree(w, 108).logs, stock - 1)
  assert.equal(u.cargo, 1)
  assert.equal(u.native.cargo, 100)
  assert.equal(u.native.assignment & 0x8000, 0)
  assert.equal(order(w), undefined)

  const turn = w.turn
  const serial = w.soundSerial
  const logId = w.nextId
  const secondStock = tree(w, 109).logs
  const logs = world => world.trees.filter(t => t.id >= logId && t.model === 11)
  const drops = world => world.sounds.filter(s => s.serial > serial && s.cue === 11)
  gather(w, 109, true)
  const queued = order(w)
  assert.equal(w.turn, turn)
  assert.equal(queued.model, 7)
  assert.deepEqual([queued.a, queued.b], [8064, 3456])
  assert.equal(u.native.cargo, 0, 'old cargo must leave during order initialization')
  assert.equal(u.cargo, 0)
  assert.equal(drops(w).length, 1)
  assert.equal(logs(w).length, 1)
  const log = tree(w, logId)
  assert.equal(log.model, 11)
  assert.equal(log.logs, 1)
  assert.equal(log.sceneryBirth, 'loose-log')
  assert.equal(log.authoredSlot, null)
  step(w)
  assert.equal(order(w), queued)
  assert.equal(u.tree, 109)
  assert.equal(logs(w).length, 1)
  assert.equal(await store.saveCheckpoint(), true)

  const reader = createGameStore(io)
  assert.equal(await reader.restoreCheckpoint(), true)
  assert.equal(reader.loadCheckpoint(), true)
  const restored = reader.getWorld()
  const snapshot = world => ({
    turn: world.turn,
    native: brave(world).native,
    cargo: brave(world).cargo,
    path: brave(world).path,
    trees: world.trees,
    queue: world.buildingOrders,
    routes: world.motionRoutes,
    search: world.indexedSearch,
    randomState: world.randomState,
  })
  assert.deepEqual(snapshot(restored), snapshot(w))
  for (let i = 0; i < 360 && order(w); i++) {
    assert.equal(order(w), queued)
    step(w)
    step(restored)
    assert.deepEqual(snapshot(restored), snapshot(w))
  }
  for (const world of [w, restored]) {
    assert.equal(order(world), undefined)
    assert.equal(tree(world, 109).logs, secondStock - 1)
    assert.equal(brave(world).native.cargo, 100)
    assert.equal(brave(world).cargo, 1)
    assert.deepEqual(
      logs(world).map(t => t.id),
      [logId]
    )
    assert.equal(tree(world, logId).logs, 1)
  }
  store.restart()
  assert.equal(store.getWorld().outcome.level, 10)
  assert.equal(brave(store.getWorld()).cargo, 0)
  assert.equal(tree(store.getWorld(), 109).logs, secondStock)
})
