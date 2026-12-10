import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { createGameStore } from '../app/game-store.ts'
import { command, createWorld, select, tick } from '../app/model.ts'
import { createIndexedSearch, startIndexedSearch } from '../app/indexed-search.ts'
import {
  revealAllExploredLand,
  revealExploredLand,
  terrainVisibilityRevision,
} from '../app/terrain-exploration.ts'
import table from '../app/original-search.json' with { type: 'json' }

test('mode 2 reveals the signed retail ring union, preserves other bits and leases', () => {
  for (const [x, y] of [
    [15, 19],
    [0, 0],
    [127, 127],
  ]) {
    const flags = Uint32Array.from({ length: 16384 }, (_, i) => (0x80000000 | (i & 7)) >>> 0)
    const before = flags.slice(),
      pool = createIndexedSearch(),
      expected = new Set()
    for (const [offset, count] of table.rings.slice(0, 6)) {
      for (let p = offset; p < offset + count * 2; p += 2)
        expected.add(((y + table.points[p + 1]) & 127) * 128 + ((x + table.points[p]) & 127))
    }
    assert.equal(expected.size, 109)
    flags[[...expected][0]] |= 8
    assert.equal(startIndexedSearch(pool, 2, 128, 0, 1), 1)
    const retained = pool.slice(12, 24),
      packed = (y << 9) | (x << 1)
    assert.equal(revealExploredLand(flags, pool, packed), 108)
    assert.equal(revealExploredLand(flags, pool, packed), 0)
    assert.deepEqual(pool.slice(12, 24), retained)
    assert.equal(pool[24], 0)
    for (let i = 0; i < flags.length; i++)
      assert.equal(flags[i], (before[i] | (expected.has(i) ? 8 : 0)) >>> 0)
  }
})

test('mode 2 makes no writes if all 15 native search leases are occupied', () => {
  const flags = new Uint32Array(16384),
    pool = createIndexedSearch()
  for (let n = 1; n < 16; n++) assert.equal(startIndexedSearch(pool, 2, 0, 0, 1), n)
  const before = pool.slice()
  assert.equal(revealExploredLand(flags, pool, 0), 0)
  assert.ok(flags.every(value => value === 0))
  assert.deepEqual(pool, before)
})

const exploredCells = w => Array.from(w.land.flags).flatMap((f, index) => (f & 8 ? [index] : []))
const footprint = cells => {
  const packed = Buffer.alloc(cells.length * 2)
  cells.forEach((v, i) => packed.writeUInt16LE(v, i * 2))
  return createHash('sha256').update(packed).digest('hex')
}

const footprintHashes = new Map([
  [9, '616c03f4348fc805adaeabb6535cc41b73e7e7166c67f2ac3764c5fc7924b786'],
  [18, 'f988a87ddec1f9a4865da9f621faf538e29d82014604a23f94a3f2f1d8c95ea0'],
])

test('authored fog starts with the native-derived local footprint in classic and scalable', () => {
  for (const mission of [1, 9, 18, 79]) {
    const store = createGameStore()
    store.startMission(mission)
    for (const world of [createWorld(mission), store.getWorld()]) {
      const expected = footprintHashes.get(mission),
        cells = exploredCells(world)
      assert.equal(world.manaWorld.levelFlags & 4, expected ? 4 : 0)
      assert.equal(cells.length, expected ? 193 : 0)
      if (expected) assert.equal(footprint(cells), expected)
    }
  }
})

for (const [mission, point, unitId] of [
  [1, { x: 9, z: 41 }, 30],
  [9, { x: -97, z: -65 }, 133],
  [18, { x: -41, z: -1 }, 339],
]) {
  test(`Mission ${mission} scalable movement changes fog only when authored and when moving`, () => {
    for (const move of [false, true]) {
      const store = createGameStore()
      store.startMission(mission)
      const world = store.getWorld(),
        unit = world.units.find(u => u.id === unitId),
        start = [unit.x, unit.z]
      assert.equal(world.capacityPolicy.mode, 'scalable')
      for (let i = 0; i < 320; i++) tick(world, 1 / 12)
      if (mission !== 1) assert.equal(world.inputMask, 0)
      const before = exploredCells(world).length,
        revision = terrainVisibilityRevision(world.land.flags)
      if (move)
        store.change(w => {
          select(w, 'shaman')
          assert.deepEqual(w.selected, [unitId])
          assert.ok(command(w, point))
        })
      for (let i = 0; i < 180; i++) tick(world, 1 / 12)
      const distance = Math.hypot(unit.x - start[0], unit.z - start[1]),
        visible = exploredCells(world).length
      assert.equal(distance > 5, move)
      assert.equal(visible > before, move && mission !== 1)
      assert.equal(terrainVisibilityRevision(world.land.flags) > revision, move && mission !== 1)
      console.log(JSON.stringify({ mission, move, distance, before, visible }))
    }
  })
}

test('checkpoint load retains saved explored cells and a saved-off fog flag; restart seeds again', async () => {
  let envelope
  const io = {
    read: async () => ({
      checkpoint: structuredClone(envelope),
      completed: [],
      incompatible: false,
    }),
    write: async (_, value) => ((envelope = structuredClone(value)), true),
  }
  const store = createGameStore(io)
  store.startMission(18)
  const world = store.getWorld(),
    before = exploredCells(world)
  world.land.flags[before[0]] &= ~8
  const extra = world.land.flags.findIndex(x => !(x & 8))
  world.land.flags[extra] |= 8
  world.manaWorld.levelFlags &= ~4
  const saved = exploredCells(world)
  assert.notDeepEqual(saved, before)
  assert.ok(await store.saveCheckpoint())
  const fresh = createGameStore(io)
  assert.ok(await fresh.restoreCheckpoint())
  assert.ok(fresh.loadCheckpoint())
  assert.equal(fresh.getWorld().manaWorld.levelFlags & 4, 0)
  assert.deepEqual(exploredCells(fresh.getWorld()), saved)
  fresh.restart()
  assert.equal(fresh.getWorld().manaWorld.levelFlags & 4, 4)
  assert.equal(footprint(exploredCells(fresh.getWorld())), footprintHashes.get(18))
})

test('bulk reveal advances only the per-flags visibility token when newly seen cells exist', () => {
  const a = new Uint32Array([0x20001, 8, 0x40000000]),
    b = a.slice()
  assert.equal(terrainVisibilityRevision(a), 0)
  revealAllExploredLand(a)
  assert.deepEqual(Array.from(a), [0x20009, 8, 0x40000008])
  assert.equal(terrainVisibilityRevision(a), 1)
  assert.equal(terrainVisibilityRevision(b), 0)
  revealAllExploredLand(a)
  assert.equal(terrainVisibilityRevision(a), 1)
})
