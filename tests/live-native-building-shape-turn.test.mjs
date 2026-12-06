import assert from 'node:assert/strict'
import test from 'node:test'
import { buildingGradeVertices, buildingPose } from '../app/building-shapes.ts'
import { addBuilding } from '../app/construction-runtime.ts'
import { createWorld, placeBuilding, tick, TURNS_PER_SECOND } from '../app/model.ts'

// Scope: the two class-9 dispatcher branches represented by live building
// state, not the native object layout, flag clocks, or unrelated subtypes.
test('live building turn separates plan preparation from active construction', () => {
  for (const phase of ['pending', 'active', 'complete']) {
    const world = createWorld(4)
    const building = addBuilding(world, 'green', 'camp', { x: -48, z: -64 }, phase === 'complete', {
      plan: phase === 'pending',
    })
    world.paused = false
    assert.equal(building.builders, undefined, phase)
    const turn = world.turn
    const counter = building.counter
    const plan = building.preparation
    assert.equal(Boolean(plan), phase === 'pending', phase)
    tick(world, 1 / TURNS_PER_SECOND)
    assert.equal(world.turn, turn + 1, phase)
    assert.equal(building.counter, (counter + 1) & 255, phase)
    assert.ok(world.buildings.includes(building), phase)
    if (phase === 'complete') {
      assert.equal(building.builders, undefined, phase)
    } else {
      assert.ok(building.builders.length > 0, phase)
      assert.ok(building.builders.every(slot => slot === 0), phase)
    }
    assert.equal(building.preparation, plan, phase)
    if (plan) assert.equal(plan.counter, building.counter, phase)
    assert.equal(building.progress, phase === 'complete' ? 1 : 0, phase)
  }
})

// Player-command initialization only: this does not assert the secondary
// native subtype's initialization path.
test('placing a live Hut initializes its preparation height from the grade vertices', () => {
  const world = createWorld(1, 'scalable')
  const existing = new Set(world.buildings)
  assert.ok(placeBuilding(world, 'hut', { x: 8, z: 32 }))
  const added = world.buildings.filter(building => !existing.has(building))
  assert.equal(added.length, 1)
  const [hut] = added
  assert.ok(hut.preparation)
  const heights = buildingGradeVertices(buildingPose(hut)).map(cell => world.land.heights[cell.index])
  assert.ok(heights.length > 0)
  const mean = Math.trunc(heights.reduce((sum, height) => sum + height, 0) / heights.length)
  const expected = Math.max(64, Math.min(1024, Math.floor((mean + 31) / 64) * 64))
  assert.equal(hut.preparation.height, expected)
})
