import assert from 'node:assert/strict'
import test from 'node:test'
import { cast, command, createWorld, setSelection, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import {
  directFireFrame,
  directWaitFrame,
  unitRenderAnimationSource,
} from '../app/unit-animation-source.ts'

function train() {
  const w = createWorld(10, 'scalable')
  const school = w.buildings.find(b => b.id === 98)
  const brave = w.units.find(u => u.id === 121)
  assert.equal(school.kind, 'firewarriorHut')
  assert.equal(brave.kind, 'brave')
  setSelection(w, [brave.id])
  assert.ok(command(w, school))
  const shooter = world =>
    world.units.find(u => u.kind === 'firewarrior' && u.team === 'blue' && u.inside === null)
  for (let i = 0; i < 300 && !shooter(w); i++) tick(w, 1 / 12)
  const u = shooter(w),
    enemy = w.units.find(t => t.id === 66)
  assert.equal(enemy.kind, 'shaman')
  assert.equal(enemy.team, 'green')
  return { w, u, enemy, shooter }
}

async function verifyWaitCheckpoint(world, id) {
  let saved,
    writes = 0
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = value
      writes++
      return true
    },
  }
  const store = createGameStore(io)
  store.change(current => Object.assign(current, structuredClone(world)))
  assert.ok(await store.saveCheckpoint())
  const reader = createGameStore(io)
  assert.ok(await reader.restoreCheckpoint())
  assert.ok(reader.loadCheckpoint())
  const restored = reader.getWorld()
  const shooter = restored.units.find(u => u.id === id)
  const stored = saved.world.units.find(u => u.id === id)
  const wait = stored.directWait
  assert.deepEqual(shooter.directWait, wait)
  setSelection(restored, [id])
  assert.ok(command(restored, { x: 21, z: -7 }))
  assert.ok(command(restored, { x: 19, z: -1 }))
  assert.equal(shooter.native.commandStatus, 3)
  assert.equal(shooter.directWait, undefined)

  const missing = { ...wait }
  delete missing.frame
  for (const bad of [
    missing,
    null,
    { ...wait, frame: 4 },
    { ...wait, frame: -1 },
    { ...wait, frame: 0.5 },
    { ...wait, turn: -1 },
    { ...wait, turn: 2 ** 32 },
    { ...wait, target: NaN },
    { ...wait, target: 0 },
  ]) {
    stored.directWait = bad
    const fresh = createGameStore(io)
    assert.equal(await fresh.restoreCheckpoint(), false)
    assert.equal(fresh.getCheckpointReadStatus(), 'incompatible')
    assert.equal(fresh.loadCheckpoint(), false)
    assert.deepEqual(stored.directWait, bad)
    assert.equal(writes, 1)
  }
}

test('Mission 10 direct order from the low bank cannot fire across the cliff', () => {
  const { w, u, enemy } = train()
  setSelection(w, [u.id])
  assert.ok(command(w, { x: 14.1, z: 0 }))
  for (let i = 0; i < 160 && Math.hypot(u.x - enemy.x, u.z - enemy.z) >= 11; i++) tick(w, 1 / 12)
  assert.ok(Math.hypot(u.x - enemy.x, u.z - enemy.z) < 11)
  assert.ok(u.cooldown > 0, 'an automatic shot preceded the direct order')
  setSelection(w, [u.id])
  assert.ok(command(w, enemy, { ctrlKey: true }))
  assert.equal(u.native.commandStatus, 28)
  assert.equal(u.target, enemy.id)
  const shots = world => world.effects.filter(f => f.firewarriorShot?.source === u.id)
  assert.deepEqual(shots(w), [])
  for (let i = 0; i < 40; i++) {
    tick(w, 1 / 12)
    assert.equal(u.native.commandStatus, 28)
    assert.equal(u.target, enemy.id)
    assert.equal(u.fighting, false)
    assert.equal(u.directFire, undefined)
    assert.equal(u.directWait, undefined)
    assert.deepEqual(shots(w), [])
  }
  assert.equal(u.cooldown, 0)
})

test('Mission 10 training and Ctrl-click fire twice after Land Bridge, with a mid-shot checkpoint', async () => {
  const { w, u, enemy, shooter } = train()
  const shaman = w.units.find(v => v.id === 63)
  setSelection(w, [shaman.id])
  assert.ok(command(w, { x: 14.1, z: 0 }))
  for (let i = 0; i < 5000 && !w.shots.bridge; i++) tick(w, 1 / 12)
  assert.equal(w.shots.bridge, 1)
  setSelection(w, [shaman.id])
  assert.ok(cast(w, 'bridge', { x: 4, z: 2 }))
  for (let i = 0; i < 220; i++) tick(w, 1 / 12)
  assert.equal(w.shots.bridge, 0)
  setSelection(w, [u.id])
  assert.ok(command(w, { x: 6, z: -7.5 }))
  for (let i = 0; i < 550 && u.native.h < 256; i++) tick(w, 1 / 12)
  assert.equal(u.native.h, 256)
  assert.equal(u.cooldown, 0)
  setSelection(w, [u.id])
  assert.ok(command(w, enemy, { ctrlKey: true }))
  assert.equal(u.native.commandStatus, 28)
  assert.equal(u.target, enemy.id)
  const shots = world => world.effects.filter(f => f.firewarriorShot?.source === u.id)
  tick(w, 1 / 12)
  assert.equal(shots(w).length, 2)
  const first = shots(w)[1]
  assert.equal(first.firewarriorShot.impact, true)
  assert.deepEqual(u.directFire, { target: enemy.id, projectile: first.id, turn: w.turn })
  const view = world => {
    const person = shooter(world)
    assert.equal(unitRenderAnimationSource(person), null)
    assert.equal(person.fighting, true)
    return [
      world.turn,
      person.target,
      person.cooldown,
      person.directFire,
      directFireFrame(world, person.directFire),
      shots(world).map(f => f.id),
    ]
  }
  const frames = [],
    store = createGameStore()
  let restored
  for (let age = 0; age < 27; age++) {
    if (age === 2) {
      store.change(world => Object.assign(world, structuredClone(w)))
      await store.saveCheckpoint()
      assert.ok(store.loadCheckpoint())
      restored = store.getWorld()
    }
    if (restored) assert.deepEqual(view(restored), view(w))
    frames.push(view(w)[4])
    tick(w, 1 / 12)
    if (restored) tick(restored, 1 / 12)
  }
  assert.deepEqual(frames.slice(0, 7), [0, 0, 1, 2, 3, 0, undefined])
  assert.ok(frames.slice(7, 26).every(frame => frame === undefined))
  assert.equal(frames[26], 0)
  assert.notEqual(u.directFire.projectile, first.id)
  setSelection(w, [u.id])
  assert.ok(command(w, { x: 21, z: -7 }))
  assert.equal(u.native.commandStatus, 28, 'the first move finishes the Ctrl queue')
  assert.equal(u.directFire.turn, w.turn - 1)
  setSelection(w, [u.id])
  assert.ok(command(w, { x: 19, z: -1 }))
  assert.equal(u.native.commandStatus, 3)
  assert.equal(u.directFire, undefined)
  assert.equal(u.fighting, false)
  assert.ok(shots(w).length, 'replacement cancels the pose and leaves projectiles in flight')

  // Return to the live mid-shot checkpoint and replace the order during reload.
  assert.ok(store.loadCheckpoint())
  const branch = store.getWorld()
  for (let i = 0; i < 12; i++) tick(branch, 1 / 12)
  const person = shooter(branch)
  setSelection(branch, [person.id])
  assert.ok(command(branch, { x: 6, z: -7.5 }))
  tick(branch, 1 / 12)
  setSelection(branch, [person.id])
  assert.ok(
    command(
      branch,
      branch.units.find(t => t.id === enemy.id),
      { ctrlKey: true }
    )
  )
  assert.equal(person.directFire, undefined)
  assert.equal(Math.round(person.cooldown * 12), 10)
  const framesBeforeLaunch = []
  for (let i = 0; i < 10; i++) {
    tick(branch, 1 / 12)
    assert.equal(person.native.commandStatus, 28)
    assert.equal(person.fighting, true)
    assert.equal(person.directFire, undefined)
    assert.deepEqual(shots(branch), [])
    assert.ok(person.directWait)
    if (i === 3) await verifyWaitCheckpoint(branch, person.id)
    framesBeforeLaunch.push(directWaitFrame(branch, person.directWait))
  }
  assert.deepEqual(framesBeforeLaunch, [0, 1, 1, 2, 2, 3, 3, 4, 4, 5])
  tick(branch, 1 / 12)
  assert.equal(person.directWait, undefined)
  assert.equal(person.directFire.turn, branch.turn)
  assert.equal(shots(branch).length, 2)
})

test('phase 45 keeps the incoming frame and wraps the idle cycle and logical clock', () => {
  const wait = { target: 2, turn: 0xfffffffe, frame: 3 }
  assert.deepEqual(
    Array.from({ length: 9 }, (_, i) => directWaitFrame({ turn: (wait.turn + i) >>> 0 }, wait)),
    [3, 4, 4, 5, 5, 0, 0, 1, 1]
  )
})

test('0051a2a0 and 004ee7b0 fire for five visits, then wait for the tracked projectile', () => {
  const volley = { target: 2, turn: 0xfffffffe, projectile: 4 }
  const frames = effects =>
    Array.from({ length: 11 }, (_, i) =>
      directFireFrame({ turn: (volley.turn + i) >>> 0, effects }, volley)
    )
  assert.deepEqual(frames([{ id: 4 }]), [0, 0, 1, 2, 3, 0, 0, 0, 0, 0, undefined])
  assert.deepEqual(frames([{ id: 3 }]), [0, 0, 1, 2, 3, ...Array(6).fill(undefined)])
})
