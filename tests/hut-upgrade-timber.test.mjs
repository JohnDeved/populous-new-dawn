import assert from 'node:assert/strict'
import test from 'node:test'
import { migrateCheckpoint } from '../app/game-store.ts'
import { hutUpgradeTimber } from '../app/hut-upgrade.ts'
import { buildingOutsidePoint, buildingPose } from '../app/building-shapes.ts'
import { liveTimberWorld } from '../app/live-construction-runtime.ts'
import { timberNeededByNeighbors } from '../app/timber-search.ts'
import { browserPosition, command, createWorld, selectUnit, tick } from '../app/model.ts'

test('outside stock gates the idle reset and outstanding route checks gate the query', () => {
  for (const [flags, unchecked, status, expected] of [
    [null, 0, 0, [0, false, 91, 0]],
    [3, 0, 0, [0, true, 91, 0]],
    [17, 0, 0, [0, true, 91, 0]],
    [49, 1, 0, [0, false, 0, 0]],
    [49, 0, 1, [0, false, 0, 1]],
    [49, 0, 2, [0, false, 0, 1]],
    [49, 0, 3, [0, true, 0, 1]],
    [33, -1, 0, [25, false, 0, 1]],
  ]) {
    const hut = { woodUnavailable: false },
      cache = { flags, unchecked, idle: 91 }
    let calls = 0
    const id = hutUpgradeTimber(hut, flags === null ? undefined : cache, () => {
      calls++
      return { status, target: status === 0 ? 25 : 0 }
    })
    assert.deepEqual([id, hut.woodUnavailable, cache.idle, calls], expected)
  }
})

test('Mission 1 Hut 36 keeps its residents until the outside search completes, including on load', () => {
  for (const housing of [false, true]) {
    const w = createWorld(1, 'scalable')
    const hut = world => world.buildings.find(b => b.id === 36)
    const occupants = world => world.units.filter(u => u.inside === 36).map(u => u.id)
    const cache = world => world.timberSearches.records[hut(world).timberSearch]
    tick(w, 1 / 12)
    if (!housing) w.ai.states &= ~8
    tick(w, 2559 / 12)
    assert.deepEqual(occupants(w), housing ? [2173, 2235, 2283] : [2173, 2230, 2280])
    assert.equal(hut(w).woodUnavailable, true)
    assert.deepEqual([cache(w).flags, cache(w).person, cache(w).idle], [3, 2173, 0])
    for (const world of [w, migrateCheckpoint(structuredClone(w))]) {
      const b = hut(world),
        resident = world.units.find(u => u.id === 2173)
      tick(world, 127 / 12)
      assert.equal(cache(world).flags & 32, 32)
      assert.equal(cache(world).unchecked, 0)
      assert.equal(cache(world).idle, 127)
      assert.deepEqual([resident.inside, resident.tree], [36, null])
      tick(world, 1 / 12)
      assert.equal(b.woodUnavailable, false)
      assert.equal(cache(world).idle, 0)
      assert.deepEqual([resident.inside, resident.work, resident.tree], [null, 36, 25])
      tick(world, (3040 - world.turn) / 12)
      assert.deepEqual([b.level, b.logs, b.progress], [2, 1, 1 / 3])
      tick(world, 210 / 12)
      assert.deepEqual([b.level, b.logs, b.progress], [2, 3, 1])
    }
  }
})

test('a move order can interrupt the first Mission 1 timber trip without collecting wood', () => {
  const w = createWorld(1, 'scalable')
  tick(w, 2688 / 12)
  const resident = w.units.find(u => u.id === 2173)
  assert.deepEqual([resident.work, resident.tree], [36, 25])
  const tree = w.trees.find(t => t.id === 25)
  const before = tree.logs
  selectUnit(w, resident.id, false)
  assert.ok(command(w, { x: resident.x + 3, z: resident.z - 3 }))
  tick(w, 32 / 12)
  assert.deepEqual(
    [resident.work, resident.tree, resident.cargo, resident.path.length],
    [null, null, 0, 0]
  )
  assert.deepEqual([resident.x, resident.z], [1, 37])
  assert.equal(tree.logs, before)
})

test('the first search pass protects up to the next upgrade cost at a neighboring Hut', () => {
  const w = createWorld(1)
  const hut = w.buildings.find(o => o.id === 36)
  const door = buildingOutsidePoint(buildingPose(hut))
  const pile = { id: w.nextId++, model: 11, logs: 0, ...browserPosition(door) }
  w.trees.push(pile)
  const search = liveTimberWorld(w)
  for (const level of [1, 2, 3]) {
    hut.level = level
    const site = search.building(hut.id)
    assert.equal(site.needed, level < 3 ? 300 : 0)
    for (const wood of [1, 299, 300, 301]) {
      pile.logs = wood / 100
      assert.equal(timberNeededByNeighbors(search, site.outside, 0), level < 3 && wood <= 300)
    }
  }
})

test('Mission 22 Yellow Hut 66 still dispatches its resident without a player search', () => {
  const w = createWorld(22, 'scalable')
  tick(w, 2815 / 12)
  const hut = w.buildings.find(o => o.id === 66)
  const resident = w.units.find(u => u.id === 1056)
  assert.equal(liveTimberWorld(w).building(hut.id).needed, 0)
  assert.deepEqual([hut.team, resident.inside, resident.tree], ['yellow', 66, null])
  tick(w, 1 / 12)
  assert.deepEqual([resident.inside, resident.work, resident.tree], [null, 66, 31])
  assert.equal(hut.timberSearch, undefined)
  assert.equal(hut.woodUnavailable, false)
})
