import assert from 'node:assert/strict'
import test from 'node:test'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { damageTornadoBuilding } from '../app/building-runtime.ts'
import { buildingFootprintCells, registerBuildingFootprint } from '../app/building-shapes.ts'
import { createIndexedSearch, startIndexedSearch } from '../app/indexed-search.ts'
import { looseTimberPosition } from '../app/loose-timber-placement.ts'
import { createWorld } from '../app/model.ts'
import { createNativeTerrain } from '../app/native-terrain.ts'

const seed = 0x4980a0
const finalSeed = 1327100771
const source = { x: 24832, y: 24832, h: 100 }

function flatWorld() {
  const land = createNativeTerrain(new Int16Array(16384).fill(100))
  land.walkMasks[0].fill(255)
  return {
    land,
    indexedSearch: createIndexedSearch(),
    buildingFootprints: new Map(),
    randomState: seed,
  }
}

function registerHut(world, angle, id = 6, anchor = 0x6000) {
  const hut = { id, tribe: 1, object: 107, anchorX: anchor, anchorY: anchor, angle, plan: false }
  registerBuildingFootprint(
    world.land,
    hut,
    1,
    () => 0,
    () => {}
  )
  world.buildingFootprints.set(id, hut)
  return hut
}

// check-native-tornado-timber.py: 0x4980a0 -> 0x4ed8a0 -> 0x4a6cc0,
// bank 2 object 107. Only the 1024-facing entrance occupies the selected cell.
test('occupied Hut timber matches the four original constructor positions and RNG states', () => {
  for (const [angle, y] of [
    [0, 25853],
    [512, 25853],
    [1024, 25653],
    [1536, 25853],
  ]) {
    const world = flatWorld()
    registerHut(world, angle)
    assert.deepEqual(looseTimberPosition(world, source), { x: 24860, y, h: 100 }, String(angle))
    assert.equal(world.randomState, finalSeed)
    assert.equal(world.indexedSearch[12], 0)
    assert.equal(world.indexedSearch[13], 2, 'The released record retains its search type')
    assert.equal(world.indexedSearch[14], 2, 'The search reached the second ring')
    assert.equal(startIndexedSearch(world.indexedSearch, 2, 0, 0, 16), 1)
  }
})

test('ordinary plan reservations resolve their entrance by footprint, including aliased browser IDs', () => {
  const world = flatWorld()
  registerHut(world, 0, 6, 0x2200)
  const plan = registerHut(world, 1024, 1030)
  plan.plan = true
  for (const cell of buildingFootprintCells(plan))
    world.land.flags[cell] = (world.land.flags[cell] & ~0x200) | 0x400
  assert.deepEqual(looseTimberPosition(world, source), { x: 24860, y: 25653, h: 100 })
})

test('busy search pool and exhausted rings both center the source tile and consume both draws', () => {
  for (const busy of [true, false]) {
    const world = flatWorld()
    world.land.categories.fill(2)
    if (busy) {
      for (let id = 1; id < 16; id++)
        assert.equal(startIndexedSearch(world.indexedSearch, 2, 0, 0, 16), id)
    }
    const before = world.indexedSearch.slice()
    assert.deepEqual(looseTimberPosition(world, { x: 24800, y: 24993, h: 17 }), {
      x: 24860,
      y: 24829,
      h: 100,
    })
    assert.equal(world.randomState, finalSeed)
    if (busy) assert.deepEqual(world.indexedSearch, before)
    else {
      assert.equal(world.indexedSearch[12], 0)
      assert.equal(world.indexedSearch[14], 17, 'Terminal call advances beyond the last ring')
    }
  }
})

test('dry walk bits and occupancy reject placement, open water admits it across the map seam', () => {
  const world = flatWorld()
  world.land.categories.fill(3)
  world.land.categories[127 * 128] = 0
  world.land.walkMasks[0][(254 * 256) >> 3] &= ~2
  world.land.categories[0] = 0
  world.land.flags[0] = 0x400
  world.land.categories[1] = 1
  world.land.flags[1] = 0x606
  world.land.walkMasks[0][0] = 0
  assert.deepEqual(looseTimberPosition(world, { x: 23, y: 65500 }), { x: 796, y: 253, h: 100 })
  assert.equal(world.randomState, finalSeed)
})

test('failed scenery allocation skips timber placement before debris consumes its own draws', () => {
  const w = createWorld()
  const hut = w.buildings.find(b => b.kind === 'hut' && b.progress === 1)
  const plan = ensureBuildingDamage(hut).plan
  const remaining = plan.remaining
  const before = w.indexedSearch.slice()
  w.randomState = seed
  let attempts = 0
  damageTornadoBuilding(w, hut, 1, () => {
    attempts++
    assert.equal(w.randomState, seed)
    assert.deepEqual(w.indexedSearch, before)
    return false
  })
  assert.equal(attempts, 1)
  assert.equal(plan.remaining, remaining)
  assert.deepEqual(w.indexedSearch, before)
})
