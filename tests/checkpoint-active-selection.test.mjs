import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { command, selectUnit, tick } from '../app/model.ts'
import { assignFollowerGroup, recallFollowerGroup } from '../app/follower-groups.ts'

const shaman = world => world.units.find(u => u.id === 54)

function storedGame(checkpoint) {
  return createGameStore({ read: async () => ({ checkpoint, completed: [], incompatible: false }) })
}

async function saveSelected() {
  let checkpoint
  const store = createGameStore({
    write: async (_, value) => {
      checkpoint = value
      return true
    },
  })
  store.startMission(2)
  const w = store.getWorld()
  tick(w, 10)
  selectUnit(w, 54, false)
  assert.ok(command(w, { x: -109, z: -103 }))
  assignFollowerGroup(w, 1)
  assert.ok(await store.saveCheckpoint())
  assert.deepEqual(w.selected, [54])
  assert.deepEqual(checkpoint.world.selected, [54])
  return { store, checkpoint }
}

test('Mission 2 Load clears active selection, retaining the issued move and number group', async () => {
  const { store, checkpoint } = await saveSelected()
  const original = structuredClone(checkpoint)
  const orders = shaman(store.getWorld()).native.commands.slice()
  assert.ok(orders.some(Boolean))
  for (const target of [store, storedGame(checkpoint)]) {
    if (target !== store) {
      target.startMission(2)
      selectUnit(target.getWorld(), 54, false)
      assert.ok(await target.restoreCheckpoint())
      assert.equal(target.getCheckpointReadStatus(), 'read')
      assert.deepEqual(target.getWorld().selected, [54])
    }
    const before = target.getWorld()
    assert.ok(target.loadCheckpoint())
    const w = target.getWorld()
    assert.notEqual(w, before)
    assert.deepEqual(before.selected, [54])
    assert.deepEqual(w.selected, [54])
    assert.equal(shaman(w).native.selectionFlags & 128, 128)
    target.resumeLoadedCheckpoint()
    assert.equal(w.paused, false)
    assert.deepEqual(w.selected, [])
    assert.equal(shaman(w).native.selectionFlags & 128, 0)
    assert.deepEqual(shaman(w).native.commands, orders)
    command(w, { x: -105, z: -105 })
    assert.deepEqual(shaman(w).native.commands, orders)
    recallFollowerGroup(w, 1, false)
    assert.deepEqual(w.selected, [54])
    assert.ok(command(w, { x: -105, z: -105 }))
    assert.notDeepEqual(shaman(w).native.commands, orders)
    assert.deepEqual(checkpoint, original)
  }
})

test('incompatible Load leaves the live group and stored selection untouched', async () => {
  const { checkpoint } = await saveSelected()
  checkpoint.version = -1
  const original = structuredClone(checkpoint)
  const store = storedGame(checkpoint)
  store.startMission(2)
  const w = store.getWorld()
  selectUnit(w, 54, false)
  assert.equal(await store.restoreCheckpoint(), false)
  assert.equal(store.getCheckpointReadStatus(), 'incompatible')
  assert.equal(store.loadCheckpoint(), false)
  assert.equal(store.getWorld(), w)
  assert.deepEqual(w.selected, [54])
  assert.deepEqual(checkpoint, original)
})

test('Load drops only the two active bits across tribes, including people outside the HUD roster', async () => {
  const { checkpoint } = await saveSelected()
  const people = checkpoint.world.units.filter(u => u.native)
  assert.ok(people.some(u => u.team !== 'blue'))
  for (const { native } of people) {
    native.selectionFlags = 0xd7
    native.flags3 = (native.flags3 | 0x80) >>> 0
  }
  const store = storedGame(checkpoint)
  assert.ok(await store.restoreCheckpoint())
  assert.equal(store.getCheckpointReadStatus(), 'read')
  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  for (const { id, native } of people) {
    const loaded = store.getWorld().units.find(u => u.id === id).native
    assert.equal(loaded.selectionFlags, 0x57)
    assert.equal(loaded.flags3, ((native.flags3 | 0x40000) & ~128) >>> 0)
    assert.equal(native.selectionFlags, 0xd7)
  }
})

test('the checkpoint observer sees the exact saved group before the single player resume', async () => {
  const { armSnapshotPauseLatch } =
    await import('../scripts/browser-performance/snapshot-setup.mjs')
  const { store } = await saveSelected()
  const latch = armSnapshotPauseLatch(store, world => world.selected)
  try {
    assert.ok(store.loadCheckpoint())
    assert.equal(latch.read().boundary, '[54]')
    assert.equal(latch.read().forcedUnpauses, 0)
    store.resumeLoadedCheckpoint()
    assert.equal(latch.read().forcedUnpauses, 1)
    assert.equal(store.getWorld().paused, true)
    assert.deepEqual(store.getWorld().selected, [])
  } finally {
    latch.release()
  }
})
