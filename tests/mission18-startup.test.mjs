import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import {
  command,
  createWorld,
  distance,
  placementError,
  placeBuilding,
  selectUnit,
  tick,
} from '../app/model.ts'
import { markOpeningSite } from '../app/level-start.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

const blueShaman = world => world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman')
const openingCommand = (world, unit) =>
  unit.native ? currentPersonOrder(world.buildingOrders, unit.native)?.model : undefined
const openingWildmen = [464, 465, 466, 467, 468, 469]

test('Mission 18 fresh start hands the authored Blue Shaman exactly one opening command', () => {
  const world = createWorld(18, 'scalable')
  const shaman = blueShaman(world)
  const wildmen = world.units.filter(unit => unit.team === 'wild' && distance(unit, shaman) < 4)
  assert.deepEqual(
    wildmen.map(unit => unit.id).sort((a, b) => a - b),
    openingWildmen
  )
  assert.deepEqual(
    world.levelStart.map(site => [site.tribe, site.shaman, site.phase]),
    [[0, shaman.id, 0]]
  )
  assert.equal(openingCommand(world, shaman), 18)

  const site = world.levelStart[0]
  const phases = [site.phase]
  const initialBlue = new Set(world.units.filter(unit => unit.team === 'blue').map(unit => unit.id))
  for (let turn = 0; turn < 120; turn++) {
    tick(world, 1 / 12)
    assert.equal(world.shots.convertWild, 0, 'the opening does not award a free spell')
    assert.equal(world.levelStart.length, 1, 'no duplicate opening controller')
    assert.equal(world.levelStart[0], site)
    if (site.phase !== phases.at(-1)) phases.push(site.phase)
  }

  assert.deepEqual(phases, [0, 1, 2, 3, 4])
  assert.equal(openingCommand(world, shaman), undefined)
  assert.ok(wildmen.every(wildman => !world.units.some(unit => unit.id === wildman.id)))
  const recruits = world.units.filter(unit => unit.team === 'blue' && !initialBlue.has(unit.id))
  assert.equal(recruits.length, 6)
  assert.ok(recruits.every(unit => unit.kind === 'brave'))
})

test('moving during the Mission 18 opening can be saved, loaded and continued', async () => {
  let checkpoint
  const io = {
    write: async (_, value) => {
      checkpoint = structuredClone(value)
      return true
    },
    read: async () => ({ checkpoint, completed: [], incompatible: false }),
  }
  const store = createGameStore(io)
  store.startMission(18)
  const world = store.getWorld()
  for (let i = 0; i < 25; i++) tick(world, 1 / 12)
  const shaman = blueShaman(world)
  assert.equal(openingCommand(world, shaman), 18)
  selectUnit(world, shaman.id, false)
  assert.equal(command(world, { x: -41, z: -1 }), true)
  assert.equal(openingCommand(world, shaman), 3)
  assert.equal(await store.saveCheckpoint(), true)

  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  const loaded = fresh.getWorld(),
    traveler = blueShaman(loaded)
  assert.equal(loaded.turn, world.turn)
  assert.equal(blueMarks(loaded), 77)
  assert.equal(openingCommand(loaded, traveler), 3)
  const start = { x: traveler.x, z: traveler.z }
  for (let i = 0; i < 120; i++) {
    tick(world, 1 / 12)
    tick(loaded, 1 / 12)
  }
  assert.ok(distance(traveler, start) > 5)
  assert.deepEqual([traveler.x, traveler.z], [shaman.x, shaman.z])
  assert.equal(loaded.levelStart[0].phase, 4)
  assert.equal(blueMarks(loaded), 77)
  fresh.restart()
  assert.equal(blueMarks(fresh.getWorld()), 77)
  assert.equal(openingCommand(fresh.getWorld(), blueShaman(fresh.getWorld())), 18)
})

test('a new Mission 18 factory start does not retain or duplicate finished opening state', () => {
  const first = createWorld(18, 'scalable')
  for (let turn = 0; turn < 60; turn++) tick(first, 1 / 12)
  if (first.levelStart.length) assert.equal(first.levelStart[0].phase, 4)
  const fresh = createWorld(18, 'scalable')
  assert.equal(fresh.levelStart.length, 1)
  assert.equal(fresh.levelStart[0].phase, 0)
  assert.equal(openingCommand(fresh, blueShaman(fresh)), 18)
  assert.equal(fresh.shots.convertWild, 0)
  assert.deepEqual(
    fresh.units
      .filter(unit => unit.team === 'wild' && openingWildmen.includes(unit.id))
      .map(unit => unit.id)
      .sort((a, b) => a - b),
    openingWildmen
  )
})

test('Mission 1 retains its existing authored opener', () => {
  const world = createWorld(1)
  assert.equal(openingCommand(world, blueShaman(world)), 18)
})

test('Mission 17 remains outside the modeled opening controller', () => {
  assert.equal(createWorld(17).levelStart.length, 0)
})

const blueMarks = world =>
  world.land.flags.reduce(
    (count, flags, i) => count + Number(!!(flags & 0x10000) && (world.land.owners[i] & 15) === 1),
    0
  )

test('Mission 18 protects the wrapped Blue site at initialization and phase 3', () => {
  const w = createWorld(18, 'scalable')
  assert.equal(blueMarks(w), 77)
  const center = 128 + 117
  assert.ok(w.land.flags[127 * 128 + 117] & 0x10000, 'across the north seam')
  assert.equal(w.land.flags[124 * 128 + 117] & 0x10000, 0)
  for (let t = 0; t < 35; t++) tick(w, 1 / 12)
  assert.equal(w.levelStart[0].phase, 3)
  assert.equal(w.levelStart[0].entering, true)
  // Phase 3 refreshes a missing mark even with a light value in the upper bits.
  w.land.flags[center] &= ~0x10000
  w.land.owners[center] = 0xa2
  w.land.buildingIds[center] = 0xfc00
  tick(w, 1 / 12)
  assert.equal(w.land.owners[center], 0xa1)
  assert.equal(w.land.buildingIds[center], 0xfc00)
  assert.equal(blueMarks(w), 77)
})

test('the opening site writer leaves occupied cells and their ownership alone', () => {
  const w = createWorld(18)
  const center = 128 + 117
  w.land.flags[center] &= ~0x10000
  w.land.owners[center] = 0xa3
  w.land.buildingIds[center] = 0xfc05
  markOpeningSite(w.land, w.levelStart[0].center, 0)
  assert.equal(w.land.flags[center] & 0x10000, 0)
  assert.equal(w.land.owners[center], 0xa3)
  assert.equal(w.land.buildingIds[center], 0xfc05)
})

test('an ordinary Mission 18 Hut cannot cover the stones after the opening', () => {
  const w = createWorld(18)
  for (let t = 0; t < 60; t++) tick(w, 1 / 12)
  assert.equal(blueMarks(w), 77)
  const site = { x: -29, z: -11 }
  assert.match(placementError(w, 'hut', site), /reincarnation site/)
  assert.equal(placeBuilding(w, 'hut', site), false)
  assert.equal(
    w.buildings.some(b => b.team === 'blue'),
    false
  )
  assert.ok(placeBuilding(w, 'hut', { x: -41, z: -15 }))
  assert.equal(blueMarks(w), 77)
})
