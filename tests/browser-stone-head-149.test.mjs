import assert from 'node:assert/strict'
import test from 'node:test'
import { assignFollowerGroup } from '../app/follower-groups.ts'
import { createGameStore } from '../app/game-store.ts'
import { browserPosition, createWorld, nativePosition, selectUnit, tick } from '../app/model.ts'
import { vehicleCanDisembark } from '../app/vehicle-routing.ts'
import { liveVehicleCellObjects } from '../app/live-vehicles.ts'
import {
  boatSnapshot,
  cellIndex,
  departingCrew,
  expectedResume,
  landed,
  nearOrder,
  onIsland,
  openWater,
  rootIsland,
  watchLoad,
} from '../scripts/browser-stone-head-149.mjs'

const center = cell => ({ x: (cell % 128) * 512 + 256, y: (cell >>> 7) * 512 + 256 })

function route() {
  const w = createWorld(10),
    boat = w.vehicles.find(v => v.id === 62),
    root = w.shrines.find(s => s.id === 71)
  return { w, boat, root, island: rootIsland(w, boat, root) }
}

test('Mission 10 keeps ferry targets, legal unload cells and connected ground distinct', () => {
  const { w, boat, root, island } = route()
  const land = {
    flags: w.land.flags,
    categories: w.land.categories,
    cellObjects: i => liveVehicleCellObjects(w, i),
  }
  assert.ok(onIsland(island, root))
  assert.ok(openWater(w, boat, center(4119)))
  const order = { a: 11904, b: 16512 }
  assert.equal(nearOrder(boat, order), false)
  assert.ok(nearOrder({ x: 11851, y: 15846 }, order))
  assert.ok(nearOrder({ x: 65535, y: 0 }, { a: 100, b: 0 }))
  assert.equal(openWater(w, boat, center(3729)), false)
  assert.equal(island.shore.get(3728), 3729)
  assert.equal(island.shore.get(3861), 3860)
  assert.ok(island.candidates.length > 1)
  for (const { cell, coast, target } of island.candidates) {
    assert.equal(cellIndex(nativePosition(w, target)), cell)
    assert.ok(onIsland(island, target))
    assert.ok(!onIsland(island, browserPosition(center(coast))))
    assert.ok(vehicleCanDisembark(land, boat, center(coast)))
    assert.equal(vehicleCanDisembark(land, boat, center(cell)), false)
  }
  assert.equal(
    onIsland(
      island,
      w.units.find(u => u.id === 111)
    ),
    false
  )
})

test('observing a departure requires the same legal shore and each released rider', () => {
  const { w, boat, island } = route()
  // Supply only observer inputs, independent of the live browser proof.
  const craft = { ...boat, ...center(3861), passengerCount: 2, passengers: [111, 112, 0, 0] }
  const { x, z } = browserPosition(craft)
  const crew = [111, 112].map(id => ({
    x,
    z,
    id,
    team: 'blue',
    hp: 90,
    native: { vehicle: boat.id, commandStatus: 0 },
  }))
  const before = boatSnapshot(w, island, craft, crew)
  const people = structuredClone(crew)
  for (const person of people) {
    person.native.vehicle = 0
    person.flight = {}
  }
  const empty = { ...craft, passengerCount: 0, passengers: [0, 0, 0, 0] }
  const after = boatSnapshot({ ...w, turn: w.turn + 1 }, island, empty, people)
  assert.deepEqual(departingCrew(before, after), [111, 112])
  for (const mismatch of [{ adjacent: false }, { legal: false }, { cell: 3728 }, { turn: w.turn }])
    assert.throws(() => departingCrew(before, { ...after, ...mismatch }), /illegal shore/)
  assert.throws(() => departingCrew(before, { ...after, count: 1 }), /count/)
  assert.throws(
    () => departingCrew(before, { ...after, crew: after.crew.slice(1) }),
    /follower 111/
  )
  assert.throws(() => departingCrew(before, { ...after, crew: before.crew }), /follower 111/)
})

test('zeroed seats alone cannot establish that the crew is ashore and idle', () => {
  const { island } = route()
  const boat = { passengerCount: 0, passengers: [0, 0, 0, 0] }
  const u = {
    ...browserPosition(center(3860)),
    team: 'blue',
    hp: 80,
    native: { vehicle: 0, commandStatus: 0 },
  }
  assert.ok(landed(island, boat, [u]))
  assert.ok(!landed(island, { ...boat, passengerCount: 1 }, [u]))
  assert.ok(!landed(island, { ...boat, passengers: [0, 111, 0, 0] }, [u]))
  assert.ok(!landed(island, boat, [u, undefined]))
  for (const mismatch of [
    browserPosition(center(3861)),
    { flight: {} },
    { fight: {} },
    { hp: 0 },
    { team: 'green' },
    { native: { commandStatus: 0, vehicle: 62 } },
    { native: { vehicle: 0, commandStatus: 3 } },
  ])
    assert.ok(!landed(island, boat, [u, { ...u, ...mismatch }]))
})

function readCrew(world) {
  const unit = world.units.find(u => u.id === 111)
  return structuredClone({
    turn: world.turn,
    paused: world.paused,
    selected: world.selected,
    unit,
    indexed: world.objectCells.objects.get(unit.id),
    randomState: world.randomState,
    orders: world.buildingOrders,
    shrines: world.shrines,
  })
}

test('Load preserves the active selection first and clears only transient selection on resume', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(10)
  const w = store.getWorld()
  for (let turn = 0; turn < 120; turn++) tick(w, 1 / 12)
  selectUnit(w, 111, false)
  assignFollowerGroup(w, 1)
  assert.ok(await store.saveCheckpoint())
  const saved = readCrew(w),
    expected = readCrew(expectedResume(w))
  assert.deepEqual(saved.selected, [111])
  assert.equal(saved.unit.native.selectionFlags & 128, 128)
  assert.equal(expected.unit.native.selectionFlags & 128, 0)
  assert.equal(expected.indexed, expected.unit.native)
  assert.equal(expected.unit.groups, saved.unit.groups)
  assert.deepEqual(readCrew(w), saved)
  const check = watchLoad(store, readCrew)
  store.update()
  assert.equal(check.publications.length, 0)
  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  store.update()
  assert.ok(check.isCurrent())
  assert.deepEqual(
    check.publications.map(p => p.serialized),
    [saved, expected]
  )
  assert.deepEqual(
    check.publications.map(p => p.selected),
    [[111], []]
  )
  assert.ok(store.loadCheckpoint())
  assert.equal(check.isCurrent(), false)
  assert.equal(check.publications.length, 2)
  check.stop()
})
