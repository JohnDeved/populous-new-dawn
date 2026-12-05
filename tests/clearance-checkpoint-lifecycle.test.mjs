import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import {
  clearanceCellRecord,
  clearanceDecorations,
  stepClearanceLifecycle,
} from '../app/removable-clearance.ts'
import test from 'node:test'

test('removable decoration phases are restored without resurrecting retired links', async () => {
  let disk,
    writes = 0
  const io = {
    read: async () => ({ checkpoint: structuredClone(disk), completed: [], incompatible: false }),
    write: async (k, v) => {
      assert.equal(k, 'latest')
      disk = structuredClone(v)
      writes++
      return true
    },
  }
  const a = createGameStore(io)
  a.startMission(22)
  const item = (store, slot = 38) =>
    clearanceDecorations(store.getWorld()).find(r => r.slot === slot)
  async function load() {
    const s = createGameStore(io)
    assert(await s.restoreCheckpoint())
    assert(s.loadCheckpoint())
    return s
  }
  const r = item(a)
  assert.equal(r.status, 'active')
  await a.saveCheckpoint()
  assert.equal(disk.removableScenery.length, 33)
  assert.equal(disk.version, 5)
  assert(!Object.hasOwn(disk.world, 'clearance'))
  assert(!('id' in disk.removableScenery[0]))
  assert.equal(item(await load()).status, 'active')
  // Controlled phase fixture. Not a claim that gameplay dispatched the movement/fire order.
  r.status = 'burn-requested'
  await a.saveCheckpoint()
  const b = await load()
  assert.equal(item(b).status, 'burn-requested')
  assert(clearanceCellRecord(b.getWorld(), -39))
  stepClearanceLifecycle(b.getWorld())
  assert.equal(item(b).status, 'burning')
  await b.saveCheckpoint()
  const c = await load()
  assert.equal(item(c).budget, 100)
  stepClearanceLifecycle(c.getWorld())
  assert.equal(item(c).status, 'retired')
  await c.saveCheckpoint()
  const d = await load()
  assert.equal(item(d).budget, 96)
  assert.equal(clearanceCellRecord(d.getWorld(), -39), undefined)
  assert.equal(item(d).status, 'retired')
  const good = disk
  for (const f of [
    e => (e.version = 6),
    e => (e.version = 4),
    e => delete e.removableScenery,
    e => e.removableScenery.pop(),
    e => (e.removableScenery[0] = e.removableScenery[1]),
    e => (e.removableScenery[0].owner = 0),
    e => (e.removableScenery[0].slot = 9999),
    e => (e.removableScenery[0].id = -1),
    e => (e.removableScenery.find(r => r.slot === 38).budget = 100),
  ]) {
    disk = structuredClone(good)
    f(disk)
    const s = createGameStore(io),
      w = s.getWorld(),
      n = writes
    assert.equal(await s.restoreCheckpoint(), false)
    assert.equal(s.getCheckpointReadStatus(), 'incompatible')
    assert(!s.loadCheckpoint())
    assert.equal(s.getWorld(), w)
    assert.equal(writes, n)
  }
  disk = { version: 4, world: good.world }
  const legacy = await load()
  assert.equal(legacy.getWorld().clearance, undefined)
  await legacy.saveCheckpoint()
  assert.deepEqual(Object.keys(disk).sort(), ['version', 'world'])
  assert.equal(disk.version, 4)
})
