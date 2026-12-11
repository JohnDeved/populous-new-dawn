import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, browserPosition, createWorld, nativePosition, tick } from '../app/model.ts'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { random } from '../app/native-math.ts'
import { damageTornadoBuilding } from '../app/building-runtime.ts'
import { stepLiveTornado } from '../app/tornado-runtime.ts'
import { stepDebrisEffect } from '../app/world-effects.ts'
import { createGameStore } from '../app/game-store.ts'
import { buildingStage, syncLandscapeObjects } from '../app/world-terrain-runtime.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

// Controlled real-caller cases. Ordinary earned-stock/UI evidence is separate.
// createWorld retains its source marker, so newly released logs carry dynamic provenance.
function setup() {
  const world = createWorld()
  world.units = []
  world.buildings = []
  world.trees = []
  world.effects = []
  const building = addBuilding(world, 'red', 'hut', { x: 0, z: 8 })
  syncLandscapeObjects(world)
  return { world, building }
}

function hit(world, building, seed = 0, id = 99999) {
  const position = nativePosition(world, building)
  // Empty particles and a stationary controller isolate the actual class-2
  // admission draw. No production damage callback is replaced.
  const effect = {
    id,
    kind: 'tornado',
    x: building.x,
    z: building.z,
    age: 0,
    duration: Infinity,
    tornado: {
      ...position,
      tribe: 0,
      destinationX: position.x,
      destinationY: position.y,
      spawnX: position.x,
      spawnY: position.y,
      remaining: 200,
      phase: 0,
      heading: 0,
      headingTimer: 2,
      step: 0,
      steering: 100,
      particles: [],
      soundPlaying: true,
    },
  }
  world.randomState = seed
  assert.equal(stepLiveTornado(world, effect), true)
  return effect
}

test('a Tornado hit carries each lost Hut face, then releases it across Save and Load', async () => {
  const store = createGameStore()
  const world = store.getWorld()
  const building = addBuilding(world, 'red', 'hut', { x: 0, z: 8 })
  syncLandscapeObjects(world)
  const controller = hit(world, building, 0, world.nextId++)
  world.effects.push(controller)
  const fragments = world.effects.filter(fx => fx.debris)
  assert.ok(fragments.length > 1)
  for (const fx of fragments) {
    assert.equal(fx.debris.tornadoId, controller.id)
    assert.equal(fx.debris.tornadoPhase, (fx.id & 7) + 1)
    assert.equal(fx.debris.flags2 & 0x4000, 0x4000)
  }
  const child = fragments[0]
  await store.saveCheckpoint()
  assert.equal(store.loadCheckpoint(), true)
  const restored = store.getWorld()
  const restoredChild = restored.effects.find(fx => fx.id === child.id)
  const restoredController = restored.effects.find(fx => fx.id === controller.id)
  function throughRelease(w, fx, parent) {
    const piece = fx.debris
    // Keep the controller alive in its decay phase and move its native center across the seam.
    Object.assign(parent.tornado, { x: 65520, y: 8, h: 2700, phase: 1 })
    const phase = piece.tornadoPhase
    assert.equal(stepDebrisEffect(w, fx, w), true)
    const angle = (323 * phase) & 2047
    const radius = Math.trunc((((19402 * phase) >> 8) * 255) / 1440)
    assert.equal(
      piece.x,
      (65520 + (Math.imul(rules.sine[(angle + 512) & 2047], radius) >> 16)) & 65535
    )
    assert.equal(piece.y, (8 + (Math.imul(rules.sine[angle], radius) >> 16)) & 65535)
    assert.deepEqual({ x: fx.x, z: fx.z }, browserPosition(piece))
    for (let i = phase + 1; i < 19; i++) assert.equal(stepDebrisEffect(w, fx, w), true)
    const anchor = [piece.x, piece.y, piece.h]
    assert.equal(stepDebrisEffect(w, fx, w), true)
    assert.deepEqual([piece.x, piece.y, piece.h], anchor)
    assert.equal(piece.tornadoId, undefined)
    assert.equal(piece.tornadoPhase, 20)
    assert.equal(piece.flags2 & 0x86000, 0x82000)
    assert.equal(piece.velocity.y, 230)
    assert.equal(stepDebrisEffect(w, fx, w), true)
    assert.notDeepEqual([piece.x, piece.y, piece.h], anchor)
    return { piece, rng: w.randomState }
  }
  assert.deepEqual(
    throughRelease(restored, restoredChild, restoredController),
    throughRelease(world, child, controller)
  )
  restoredChild.debris.tornadoId = restoredController.id
  await assert.rejects(store.saveCheckpoint(), /incompatible/)
  assert.equal(store.loadCheckpoint(), true)
  assert.equal(
    store.getWorld().effects.find(fx => fx.id === child.id).debris.tornadoPhase,
    (child.id & 7) + 1
  )
})

test('a released face cannot regain a saved backlink when its parent disappears early', async () => {
  const store = createGameStore()
  const world = store.getWorld()
  const hut = addBuilding(world, 'red', 'hut', { x: 0, z: 8 })
  syncLandscapeObjects(world)
  // The initial hit receives the live controller. It is absent from the next world visit.
  const parent = hit(world, hut, 0, world.nextId++)
  const child = world.effects.find(fx => fx.debris?.tornadoId === parent.id)
  assert.ok(child)
  assert.equal(stepDebrisEffect(world, child, world), true)
  const released = structuredClone(child.debris)
  assert.equal(released.tornadoId, undefined)
  assert.ok(released.tornadoPhase >= 1 && released.tornadoPhase <= 8)
  assert.equal(released.flags2 & 0x86000, 0x82000)
  await store.saveCheckpoint()
  child.debris.tornadoId = parent.id
  await assert.rejects(store.saveCheckpoint(), /incompatible/)
  assert.equal(store.loadCheckpoint(), true)
  assert.deepEqual(store.getWorld().effects.find(fx => fx.id === child.id).debris, released)
})

test('live Tornado releases one loose log at the damaged building before debris allocation', () => {
  const { world, building } = setup()
  const untouched = { id: world.nextId++, x: 40, z: 40, model: 11, logs: 2 }
  world.trees.push(untouched)
  const beforeId = world.nextId
  const position = placedLog(0, true).point
  const beforeHp = building.hp

  hit(world, building)

  assert.deepEqual(world.trees, [
    untouched,
    {
      id: beforeId,
      ...position,
      logs: 1,
      model: 11,
      authoredSlot: null,
      sceneryBirth: 'loose-log',
    },
  ])
  assert.equal(untouched.logs, 2)
  assert.ok(world.nextId >= beforeId + 1, 'Debris may allocate later effect IDs')
  assert.equal(building.damageState.plan.remaining, 200)
  assert.equal(buildingStage(building), 2)
  assert.equal(building.damageState.state, 1)
  assert.equal(building.progress, 2 / 3)
  assert.equal(building.hp, beforeHp * (2 / 3))
  assert.equal(building.damageState.attacker, 0)
  assert.equal(building.damageState.plan.attacker, 0)
  assert.equal(building.damageState.plan.repairDelay, rules.buildingRepairDelay)
  assert.equal(world.sounds.filter(sound => sound.cue === 18).length, 1)
})

test('live Tornado reuses plan work and retires exhausted buildings through normal turn cleanup', () => {
  const { world, building } = setup()
  const plan = ensureBuildingDamage(building).plan
  const occupied = Array.from(world.land.buildingIds.keys()).filter(
    index => (world.land.buildingIds[index] & 1023) === building.id
  )
  assert.ok(occupied.length > 0, 'Live target must own terrain before retirement')
  for (const remaining of [200, 100, 0]) {
    const beforeId = world.nextId
    const beforeTrees = world.trees.length
    hit(world, building)
    assert.equal(building.damageState.plan, plan)
    assert.equal(plan.remaining, remaining)
    assert.equal(world.trees.length, beforeTrees + 1)
    assert.deepEqual(world.trees.at(-1), {
      id: beforeId,
      ...placedLog(0, true).point,
      logs: 1,
      model: 11,
      authoredSlot: null,
      sceneryBirth: 'loose-log',
    })
  }
  assert.equal(building.hp, 0)
  const after = structuredClone({ trees: world.trees, state: building.damageState })
  hit(world, building)
  assert.deepEqual({ trees: world.trees, state: building.damageState }, after)

  world.effects = []
  tick(world, 1 / 12)
  assert.equal(world.buildings.includes(building), false)
  assert.ok(occupied.every(index => (world.land.buildingIds[index] & 1023) !== building.id))
  assert.equal(
    Array.from(world.land.buildingIds).some(id => (id & 1023) === building.id),
    false
  )
})

test('live Tornado leaves protected, rejected, unactivated and retired buildings alone', () => {
  for (const control of ['protected', 'rejected', 'preparation', 'retired']) {
    const { world, building } = setup()
    if (control === 'protected') building.level = 18
    if (control === 'preparation') building.preparation = { work: 0 }
    if (control === 'retired') building.hp = 0
    const before = structuredClone(building)
    const beforeId = world.nextId
    hit(world, building, control === 'rejected' ? 3 : 0)
    assert.deepEqual(building, before, control)
    assert.deepEqual(world.trees, [], control)
    assert.equal(world.nextId, beforeId, control)
    assert.equal(world.randomState, control === 'rejected' ? 0x96100004 : 0, control)
  }
})

test('supplied Tornado allocation failure keeps work while stage, attribution and debris advance', () => {
  const { world, building } = setup()
  const state = ensureBuildingDamage(building)
  const plan = state.plan
  const before = { hp: building.hp, progress: building.progress, logs: building.logs }
  const beforeId = world.nextId
  const point = nativePosition(world, building)
  let attempts = 0
  // This is supplied component failure, not an actual production allocator path.
  damageTornadoBuilding(world, building, 2, position => {
    attempts++
    assert.deepEqual(position, point)
    assert.equal(state.stage, 3, 'Stage decrements before wood allocation')
    assert.equal(state.state, 1, 'Completed building enters repair state before allocation')
    assert.equal(state.plan, plan)
    assert.equal(plan.remaining, 300)
    assert.equal(world.nextId, beforeId)
    return false
  })
  assert.equal(attempts, 1)
  assert.deepEqual(world.trees, [])
  assert.equal(plan.remaining, 300)
  assert.equal(buildingStage(building), 3)
  assert.deepEqual({ hp: building.hp, progress: building.progress, logs: building.logs }, before)
  assert.equal(state.attacker, 2)
  assert.equal(plan.attacker, 2)
  assert.equal(plan.repairDelay, rules.buildingRepairDelay)
  assert.equal(world.sounds.filter(sound => sound.cue === 18).length, 1)
  assert.ok(world.effects.some(effect => effect.kind === 'debris'))
  assert.ok(world.nextId > beforeId, 'Legitimate debris effects retain their own allocations')
})

test('Tornado byte decrement wraps on supplied failure and neutral attacker preserves attribution', () => {
  const { world, building } = setup()
  const state = ensureBuildingDamage(building)
  state.stage = 0
  state.attacker = 2
  state.plan.attacker = 3
  damageTornadoBuilding(world, building, 255, () => {
    assert.equal(state.stage, 255)
    return false
  })
  assert.equal(buildingStage(building), 255)
  assert.equal(state.plan.remaining, 300)
  assert.equal(state.attacker, 2)
  assert.equal(state.plan.attacker, 3)
  assert.equal(state.plan.repairDelay, rules.buildingRepairDelay)
})

test('Tornado compares final stage with the saved stage before emitting debris', () => {
  const { world, building } = setup()
  const state = ensureBuildingDamage(building)
  // Reach this split through two supplied failures; native pool failure itself
  // remains unimplemented by the production unbounded scenery adapter.
  damageTornadoBuilding(world, building, 0, () => false)
  damageTornadoBuilding(world, building, 0, () => false)
  assert.equal(state.stage, 2)
  assert.equal(state.plan.remaining, 300)
  const before = {
    id: world.nextId,
    random: world.randomState,
    effects: world.effects.length,
    sounds: world.sounds.length,
  }
  damageTornadoBuilding(world, building, 0)
  assert.equal(state.stage, 2)
  assert.equal(state.plan.remaining, 200)
  const expected = placedLog(before.random, false)
  assert.deepEqual(world.trees, [
    {
      id: before.id,
      ...expected.point,
      logs: 1,
      model: 11,
      authoredSlot: null,
      sceneryBirth: 'loose-log',
    },
  ])
  assert.equal(world.nextId, before.id + 1)
  assert.equal(world.randomState, expected.randomState)
  assert.equal(world.effects.length, before.effects)
  assert.equal(world.sounds.length, before.sounds)
})

test('Tornado exhausted work retires without allocation or post-retirement plan bookkeeping', () => {
  for (const remaining of [0, -1, 100]) {
    const { world, building } = setup()
    const state = ensureBuildingDamage(building)
    Object.assign(state.plan, { remaining, repairDelay: 17, attacker: 2 })
    let attempts = 0
    damageTornadoBuilding(world, building, 3, () => {
      attempts++
      return true
    })
    assert.equal(attempts, remaining > 0 ? 1 : 0)
    assert.equal(state.plan.remaining, remaining > 0 ? 0 : remaining)
    assert.equal(state.plan.repairDelay, 17)
    assert.equal(state.plan.attacker, 2)
    assert.equal(state.attacker, 3)
    assert.equal(building.hp, 0)
    assert.equal(building.progress, 0)
    assert.equal(world.sounds.filter(sound => sound.cue === 18).length, 1)
  }
})

// The first open tile outside this registered Hut is centered at (0x900, 0xf500).
function placedLog(seed, admission) {
  const rng = { randomState: seed }
  if (admission) random(rng)
  const x = 0x900 + 32 - (random(rng) & 63)
  const y = 0xf500 + 32 - (random(rng) & 63)
  return { point: browserPosition({ x, y }), randomState: rng.randomState }
}
