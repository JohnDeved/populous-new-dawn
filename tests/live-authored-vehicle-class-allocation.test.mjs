import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, tick } from '../app/model.ts'
import { missionData } from '../app/mission-data.ts'
import { migrateCheckpoint } from '../app/game-store.ts'

test('authored Mission 22 allocates a shared class-4 sequence across vehicle models', () => {
  const roster = missionData(22).level.objects.filter(object => object.type === 4)
  assert.deepEqual(roster.map(object => [object.index, object.model]), [[1, 3], [132, 1]])
  const world = createWorld(22)
  assert.deepEqual(world.vehicles.map(vehicle => [vehicle.id, vehicle.model, vehicle.counter, vehicle.active]),
    [[1, 3, 0, true], [95, 1, 1, true]])
  assert.equal(world.vehicleAllocationSeed, 2)
  tick(world, 1 / 12)
  assert.equal(world.vehicleAllocationSeed, 2)
  assert.deepEqual(world.vehicles.map(vehicle => vehicle.counter), [1, 2])
  const restored = migrateCheckpoint(structuredClone(world))
  assert.equal(restored.vehicleAllocationSeed, 2)
  assert.deepEqual(restored.vehicles.map(vehicle => vehicle.counter), [1, 2])
})
