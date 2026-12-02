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
