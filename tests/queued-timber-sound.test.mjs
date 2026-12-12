import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape, TimberSounds, playWorldSounds } from '../app/audio.ts'
import { createGameStore } from '../app/game-store.ts'
import { advanceGame } from '../app/game-clock.ts'
import { cancelInteraction, command, selectUnit } from '../app/model.ts'
import { timberDrawFrames, unitRenderAnimationSource } from '../app/unit-animation-source.ts'

// Use the mixer with a supplied device boundary. Playback duration and
// rejection are controlled by the test. The browser exercises actual WebAudio.
function mixer(world, worker) {
  const starts = [],
    audio = new Soundscape(),
    sounds = new TimberSounds()
  Object.assign(audio, { randomState: 123, enabled: true, context: {}, master: {} })
  audio.playSample = (variant, gain, pan, ended) => {
    const start = { turn: world.turn, frame: worker.native.f2, sample: variant.key, ended }
    starts.push(start)
    return { stop: () => assert.fail('an in-flight chop should finish naturally') }
  }
  const scene = {
    world,
    ownedSounds: new Map(),
    soundSerial: world.soundSerial,
    viewPoint: worker,
    screen: () => ({ x: 0 }),
    onSound: (cue, ...args) => (cue === 1 ? audio.cue(cue, ...args) : undefined),
  }
  return { scene, audio, starts, visit: () => sounds.visit(scene, audio) }
}

function supplied(initial) {
  const p = {
    state: 10,
    commandStatus: 7,
    substate: 0,
    class: 1,
    model: 2,
    flags2: 0,
    object: 88,
    f2: initial,
  }
  const u = { x: 0, z: 0, id: 120, hp: 100, native: p, harvest: { remaining: 19 } }
  const world = { land: { landFlags: 0 }, turn: 1, units: [u], sounds: [], soundSerial: 0 }
  const device = mixer(world, u)
  function enqueue() {
    world.sounds.push({
      cue: 1,
      x: 0,
      z: 0,
      turn: world.turn,
      serial: ++world.soundSerial,
      timberWorker: u.id,
    })
  }
  enqueue()
  function step() {
    device.visit()
    playWorldSounds(device.scene)
    world.turn++
    p.f2 = (p.f2 + 1) % 4
  }
  return { ...device, p, u, world, step, enqueue }
}

for (const [frame, wait] of [1, 0, 3, 2].entries()) {
  test('work frame ' + frame + ' waits ' + wait + ' visits before submitting the chop', () => {
    const { starts, audio, step } = supplied(frame)
    for (let i = 0; i < wait; i++) {
      step()
      assert.equal(starts.length, 0)
      assert.equal(audio.randomState, 4056940685)
    }
    step()
    assert.equal(audio.randomState, 2355273506)
    assert.equal(starts[0].sample, 'sound-17')
    for (let i = 0; i < 4; i++) step()
    assert.equal(starts.length, 1)
    starts[0].ended()
    for (let i = 0; i < 4; i++) step()
    assert.equal(starts[1].sample, 'sound-18')
    assert.deepEqual(
      starts.map(s => s.frame),
      [1, 1]
    )
  })
}

test('disabled, rejected and muted requests retire without a later retry', () => {
  for (const reason of ['disabled', 'reject', 'mute']) {
    const { starts, audio, step } = supplied(0)
    if (reason === 'disabled') audio.enabled = false
    step()
    if (reason === 'mute') audio.generation++
    if (reason === 'reject') audio.buffers.clear()
    const play = audio.playSample
    if (reason === 'reject') delete audio.playSample
    step()
    audio.enabled = true
    audio.playSample = play
    for (let i = 0; i < 5; i++) step()
    assert.equal(starts.length, 0)
    assert.equal(audio.randomState, { disabled: 123, reject: 2355273506, mute: 4056940685 }[reason])
  }
})

test('owner retirement cancels immediately and a changed object is checked at the gate', () => {
  for (const reason of [
    'dead',
    'empty',
    'removed',
    'replaced',
    'interrupt',
    'changed',
    'restored',
  ]) {
    const { starts, u, p, world, step } = supplied(2)
    step()
    if (reason === 'dead') p.flags2 |= 1
    if (reason === 'empty') p.class = 0
    if (reason === 'removed') world.units.length = 0
    if (reason === 'replaced') world.units[0] = { ...u }
    if (reason === 'interrupt') u.harvest = undefined
    if (reason === 'changed' || reason === 'restored') p.object = 96
    step()
    p.flags2 = 0
    p.class = 1
    world.units[0] = u
    step()
    if (reason === 'restored') p.object = 88
    step()
    p.object = 88
    for (let i = 0; i < 4; i++) step()
    assert.equal(starts.length, Number(reason === 'restored'), reason)
  }
})

test('a late completion cannot rearm a replacement, and completion after object change retires', () => {
  const { p, u, starts, world, step, enqueue } = supplied(1)
  step()
  u.harvest = { remaining: 19 }
  enqueue()
  for (let i = 0; i < 4; i++) step()
  starts[0].ended()
  for (let i = 0; i < 4; i++) step()
  assert.equal(starts.length, 2)
  p.object = 96
  starts[1].ended()
  step()
  p.object = 88
  for (let i = 0; i < 4; i++) step()
  assert.equal(starts.length, 2)
  const restored = mixer(world, u)
  restored.visit()
  playWorldSounds(restored.scene)
  assert.equal(restored.starts.length, 0)
})

function queue() {
  const store = createGameStore()
  store.startMission(10)
  const world = store.getWorld(),
    u = world.units.find(u => u.id === 120)
  for (const id of [108, 109]) {
    selectUnit(world, u.id, false)
    assert.ok(
      command(
        world,
        world.trees.find(t => t.id === id),
        { ctrlKey: true }
      )
    )
  }
  cancelInteraction(world)
  const device = mixer(world, u),
    clock = { animationTime: 0, animationFrame: 0, afterTurn: device.visit }
  const step = (turns = 1) => {
    advanceGame(world, clock, turns / 12)
    playWorldSounds(device.scene)
  }
  return { world, u, step, ...device }
}

test('Mission 10 carries the approach phase into both harvests through catch-up turns with no renderer', () => {
  const { world, u, step, starts } = queue()
  const silent = queue()
  silent.audio.enabled = false
  for (const [tree, approach] of [
    [108, 40],
    [109, 72],
  ]) {
    while (world.turn < 300 && !(u.tree === tree && u.harvest)) {
      const p = u.native,
        previous = timberDrawFrames.get(p)
      step()
      if (u.harvest && u.tree === tree) {
        assert.equal(unitRenderAnimationSource(u), p)
        assert.equal(p.object, 88)
        assert.equal(p.speed, 0)
        assert.equal(timberDrawFrames.get(p), (previous + 1) % 4)
      } else if (u.tree === tree && u.path.length) assert.equal(u.native.object, approach)
    }
    assert.equal(u.tree, tree)
    const turn = world.turn,
      first = timberDrawFrames.get(u.native)
    step(6)
    assert.equal(starts.at(-1).turn, turn + ((5 - first) % 4))
    assert.equal(starts.at(-1).frame, 1)
    assert.equal(world.sounds.filter(s => s.turn === turn && s.timberWorker === u.id).length, 1)
  }
  silent.step(world.turn)
  assert.equal(starts.length, 2)
  assert.equal(silent.starts.length, 0)
  assert.equal(silent.world.randomState, world.randomState)
  assert.equal(silent.u.native.f2, u.native.f2)
})

test('retiring the second tree during work restarts carrying toward its replacement', () => {
  const { world, u, step } = queue()
  while (world.turn < 300 && !(u.tree === 109 && u.harvest)) step()
  assert.equal(u.tree, 109)
  world.trees.find(t => t.id === 109).logs = 0
  step()
  assert.equal(u.harvest, undefined)
  step()
  const replacement = u.tree
  assert.ok(replacement && replacement !== 109)
  assert.equal(u.native.object, 72)
  assert.ok(u.native.speed > 0)
  while (world.turn < 380 && !u.harvest) step()
  assert.equal(u.tree, replacement)
  assert.equal(u.native.object, 88)
  assert.equal(u.harvest.remaining, 19)
  assert.equal(u.native.cargo, 100)
})
