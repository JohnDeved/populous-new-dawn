import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, tick } from '../app/model.ts'
import { createGameStore, migrateCheckpoint } from '../app/game-store.ts'
import { animationDescriptor, stepObjectAnimation } from '../app/animation.ts'
import { globeEffectFrame } from '../app/globe.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

test('fault steam cycles through ten frame IDs in the animation and globe helpers', () => {
  const w = createWorld(21)
  advance(w, 128)
  const a = components(w).find(f => f.fault.model === 85).animation
  assert.deepEqual(animationDescriptor(a.draw), {
    hold: 10,
    step: 4,
    mode: 1,
    person: 0,
    variant: 0,
    palette: 0,
    reset: 1,
    flags: 4,
  })
  assert.equal(animationDescriptor(40), rules.animationDescriptors[40])
  const phase = a.f1
  const frames = []
  for (let i = 0; i < 10; i++) {
    frames.push(globeEffectFrame(a).id)
    stepObjectAnimation(a, { counter: a.stamp, levelFlags: 0, levelFlags2: 0 }, {}, () =>
      assert.fail('unexpected footprint')
    )
  }
  assert.equal(a.f1, phase)
  assert.deepEqual(
    frames,
    Array.from({ length: 10 }, (_, i) => 1574 + (((phase >> 2) + i) % 10))
  )
})

const components = w => w.effects.filter(f => f.fault)
function advance(w, n) {
  while (w.turn < n) tick(w, 1 / 12)
}
test('first Mission 21 marker trio survives until the script cleans up the region', () => {
  const w = createWorld(21)
  advance(w, 127)
  assert.equal(components(w).length, 0)
  advance(w, 128)
  const opening = components(w)
  assert.equal(opening.length, 24)
  assert.deepEqual(
    opening.map(f => f.fault.source),
    [354, 355, 360, 361, 357, 356, 358, 359, 365, 52, 51, 50, 49, 48, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
  )
  assert.deepEqual(
    opening.map(f => f.animation.object),
    [...Array(9).fill(1369), ...Array(5).fill(1385), ...Array(10).fill(1574)]
  )
  assert.equal(new Set(opening.map(f => f.id)).size, 24)
  advance(w, 1983)
  assert.deepEqual(
    components(w).map(f => f.id),
    opening.map(f => f.id)
  )
  assert.equal(w.campaignAIs[1].variables[22], 1)
  const before = migrateCheckpoint(structuredClone(w))
  for (const state of [w, before]) {
    advance(state, 1984)
    assert.equal(state.campaignAIs[1].variables[22], 2)
    const fading = components(state)
    assert.equal(fading.length, 9)
    assert.ok(
      fading.every(f => f.fault.model === 79 && f.animation.draw === 40 && f.fault.remaining === 15)
    )
    assert.equal(state.effects.filter(f => f.volcano).length, 1)
  }
  assert.deepEqual(components(before), components(w))
  const restored = migrateCheckpoint(structuredClone(w))
  for (const state of [w, restored]) {
    advance(state, 1998)
    assert.equal(components(state).length, 9)
    assert.ok(components(state).every(f => f.fault.remaining === 1))
    advance(state, 1999)
    assert.equal(components(state).length, 0)
    assert.equal(state.effects.filter(f => f.volcano).length, 1)
  }
  assert.equal(restored.randomState, w.randomState)
  assert.equal(restored.cosmeticRandom.randomState, w.cosmeticRandom.randomState)
})

async function rejectWithoutWriting(disk) {
  const before = structuredClone(disk)
  let writes = 0
  const store = createGameStore({
    read: async () => ({ checkpoint: disk, completed: [1], incompatible: false }),
    write: async () => {
      writes++
      return true
    },
  })
  const active = store.getWorld()
  assert.equal(await store.restoreCheckpoint(), false)
  assert.equal(store.getCheckpointReadStatus(), 'incompatible')
  assert.equal(store.loadCheckpoint(), false)
  assert.equal(store.getWorld(), active)
  assert.deepEqual(store.getCompletedMissions(), [1])
  assert.equal(writes, 0)
  assert.deepEqual(disk, before)
}

async function rejectEarlyExpiry(saved) {
  for (const patch of [
    { duration: 0 },
    { duration: 1 },
    { turnsRemaining: 1 },
    { age: NaN },
    { age: -1 },
    { height: Infinity },
  ]) {
    const disk = structuredClone(saved)
    Object.assign(components(disk.world)[0], patch)
    await rejectWithoutWriting(disk)
  }
}

test('current fault saves restore, older active saves and malformed groups leave storage unchanged', async () => {
  let saved
  const writer = createGameStore({
    write: async (_, v) => {
      saved = structuredClone(v)
      return true
    },
  })
  writer.startMission(21)
  advance(writer.getWorld(), 150)
  assert.equal(await writer.saveCheckpoint(), true)
  assert.equal(components(saved.world).length, 24)
  const reader = createGameStore({
    read: async () => ({ checkpoint: structuredClone(saved), completed: [], incompatible: false }),
  })
  assert.ok(await reader.restoreCheckpoint())
  assert.ok(reader.loadCheckpoint())
  assert.deepEqual(components(reader.getWorld()), components(writer.getWorld()))
  await rejectEarlyExpiry(saved)
  for (const alter of [
    w => {
      // Model 85 from a later fault has valid coordinates outside the cleanup square.
      const wrong = components(w).find(f => f.fault.source === 9)
      wrong.fault.source = 10
      wrong.x = 51
      wrong.z = 53
    },
    w => {
      components(w)[1].id = components(w)[0].id
    },
    w => {
      w.effects = w.effects.filter(f => !f.fault)
    },
    w => {
      components(w)[0].animation.draw = 40
    },
    w => {
      components(w)[0].fault.remaining = -1
    },
    w => {
      components(w)[1].fault.source = components(w)[0].fault.source
    },
  ]) {
    const disk = structuredClone(saved)
    alter(disk.world)
    await rejectWithoutWriting(disk)
  }
})

test('the fading nine retain their source identities through storage and load', async () => {
  let saved
  const writer = createGameStore({
    write: async (_, v) => {
      saved = structuredClone(v)
      return true
    },
  })
  writer.startMission(21)
  advance(writer.getWorld(), 1988)
  assert.equal(await writer.saveCheckpoint(), true)
  assert.equal(components(saved.world).length, 9)
  const reader = createGameStore({
    read: async () => ({ checkpoint: structuredClone(saved), completed: [], incompatible: false }),
  })
  assert.ok(await reader.restoreCheckpoint())
  assert.ok(reader.loadCheckpoint())
  assert.deepEqual(components(reader.getWorld()), components(writer.getWorld()))
  advance(reader.getWorld(), 1999)
  assert.equal(components(reader.getWorld()).length, 0)
  await rejectEarlyExpiry(saved)
  const [wrong, other] = components(saved.world)
  wrong.fault.source = other.fault.source
  wrong.x = other.x
  wrong.z = other.z
  await rejectWithoutWriting(saved)
})
