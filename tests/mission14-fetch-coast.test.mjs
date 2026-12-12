import assert from 'node:assert/strict'
import test from 'node:test'
import { command, createWorld, placeBuilding, selectUnit, tick } from '../app/model.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { supportedFetchSlide } from '../app/building-fetch-slide.ts'

test('loaded M14 builder keeps the registered route around a coastal notch and deposits once', () => {
  const w = createWorld(14)
  selectUnit(w, 50, false)
  assert.ok(placeBuilding(w, 'balloonHut', { x: 101, z: -25 }))
  const site = w.buildings.find(b => b.id === 336)
  for (const id of [50, 53]) {
    selectUnit(w, id, false)
    command(w, { x: site.x, z: site.z, id: site.id })
  }
  tick(w, 2502 / 12)
  const brave = world => world.units.find(u => u.id === 50)
  assert.deepEqual([site.logs, brave(w).cargo, brave(w).builder.phase], [6, 1, 1])
  const restored = migrateCheckpoint(structuredClone(w))
  const stale = structuredClone(w)
  stale.pathfinding.people.get(50).goalX++
  tick(stale, 1 / 12)
  assert.deepEqual([brave(stale).path.length, brave(stale).cargo, brave(stale).x], [0, 1, 95.3046875])
  tick(stale, 8 / 12)
  assert.equal(stale.pathfinding.people.has(50), false)
  assert.equal(brave(stale).path.length, 0)
  for (const world of [w, restored]) {
    const u = brave(world), b = world.buildings.find(b => b.id === 336)
    const registered = world.pathfinding.people.get(50)
    const cursor = [registered.motionGroup, registered.motionIndex]
    tick(world, 1 / 12)
    assert.equal(world.pathfinding.people.get(50), registered)
    assert.deepEqual([registered.motionGroup, registered.motionIndex], cursor)
    assert.deepEqual([u.x, u.z, u.cargo, u.work], [95.47265625, -19.73828125, 1, 336])
    tick(world, 67 / 12)
    assert.deepEqual([b.logs, u.cargo, u.work], [7, 0, 336])
  }
})

test('no slide across an unsupported mask, outside the collision cell, or away from the waypoint', () => {
  const from = { x: 0, z: -1 }, next = { x: 1, z: -0.5 }, proposed = { x: 0.75, z: -0.5 }
  assert.equal(supportedFetchSlide({ x: 247.9, z: 0 }, { x: 248.1, z: 0 }, { x: 249, z: 0 }, () => true), null)
  assert.equal(supportedFetchSlide(from, proposed, next, () => false), null)
  // Supported endpoints alone must not skip the unsupported 64-unit subcell.
  assert.equal(supportedFetchSlide(from, proposed, next, p => p.x === proposed.x), null)
  assert.equal(supportedFetchSlide(from, { x: 2, z: -1 }, { x: 3, z: -1 }, () => true), null)
  assert.equal(supportedFetchSlide(from, { x: 0.25, z: -1 }, { x: -1, z: -1 }, () => true), null)
})

test('Mission 14 direct tree order retains its loaded door route at the coastal notch', () => {
  const w = createWorld(14, 'scalable')
  tick(w, 400 / 12)
  selectUnit(w, 50, false)
  assert.ok(placeBuilding(w, 'balloonHut', { x: 101, z: -25 }))
  const site = w.buildings.find(b => b.team === 'blue' && b.kind === 'balloonHut')
  tick(w, 1600 / 12)
  selectUnit(w, 55, false)
  assert.ok(command(w, w.trees.find(t => t.id === 40)))
  tick(w, 250 / 12)

  const carrier = world => world.units.find(u => u.id === 55)
  const position = u => [u.x, u.z, u.cargo, u.path.length]
  assert.deepEqual(position(carrier(w)), [95.33203125, -19.6015625, 1, 4])
  assert.equal(carrier(w).delivery.target, site.id)
  assert.equal(carrier(w).work, null)

  const stale = structuredClone(w)
  stale.pathfinding.people.get(55).goalX++
  tick(stale, 1 / 12)
  assert.deepEqual(position(carrier(stale)), [95.33203125, -19.6015625, 1, 0])

  for (const world of [w, migrateCheckpoint(structuredClone(w))]) {
    const u = carrier(world)
    const registered = world.pathfinding.people.get(u.id)
    const cursor = [registered.motionGroup, registered.motionIndex]
    tick(world, 1 / 12)
    assert.equal(world.pathfinding.people.get(u.id), registered)
    assert.deepEqual([registered.motionGroup, registered.motionIndex], cursor)
    assert.deepEqual(position(u), [95.4765625, -19.6015625, 1, 4])
    const dropped = () => world.trees.filter(t => t.model === 11).map(t => [t.x, t.z, t.logs])
    tick(world, 43 / 12)
    assert.equal(u.cargo, 1)
    assert.deepEqual(dropped(), [])
    tick(world, 1 / 12)
    assert.equal(world.turn, 2295)
    assert.deepEqual([u.cargo, u.native.cargo, u.delivery], [0, 0, undefined])
    assert.deepEqual(dropped(), [[104, -20.75, 1]])
    tick(world, 56 / 12)
    assert.deepEqual(dropped(), [[104, -20.75, 1]])
  }
})

test('a fresh order to the waiting Mission 14 builder takes the last delivered log', () => {
  const w = createWorld(14, 'scalable')
  selectUnit(w, 50, false)
  assert.ok(placeBuilding(w, 'balloonHut', { x: 101, z: -25 }))
  const site = w.buildings.find(b => b.team === 'blue' && b.kind === 'balloonHut')
  const assign = id => {
    selectUnit(w, id, false)
    assert.ok(command(w, { x: site.x, z: site.z, id: site.id }))
  }
  assign(50)
  assign(53)
  tick(w, 4096 / 12)
  assert.equal(site.logs, 10)
  selectUnit(w, 55, false)
  assert.ok(command(w, w.trees.find(t => t.id === 40)))
  tick(w, (4502 - w.turn) / 12)
  const atDoor = () => w.trees.filter(t => t.model === 11 && t.x === 104 && t.z === -20.75)
  const builder = w.units.find(u => u.id === 50)
  assert.equal(site.logs, 10)
  assert.deepEqual(atDoor().map(t => t.logs), [1])
  assign(50)
  tick(w, 19 / 12)
  assert.deepEqual([atDoor().length, builder.cargo, site.logs], [0, 1, 10])
  tick(w, 23 / 12)
  assert.deepEqual([builder.cargo, site.logs, site.progress], [0, 11, 1])
})
