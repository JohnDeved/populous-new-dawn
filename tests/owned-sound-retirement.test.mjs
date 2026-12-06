import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape, playWorldSounds } from '../app/audio.ts'

// Actual module/voice-owner methods with supplied scene and WebAudio boundaries.
// No browser, media loading or audible output is exercised.
function fixture({ synchronous = false } = {}) {
  const owner = 17, voices = []
  const fire = { soundPlaying: true }, burn = { soundPlaying: true }
  const person = { id: owner, native: { flags4: 48 }, flight: { flags4: 48 } }
  const scene = {
    world: { sounds: [], effects: [{ id: owner, fire }], buildings: [{ id: owner, burn }], units: [person] },
    ownedSounds: new Map(), soundSerial: 0, viewPoint: { x: 0, z: 0 },
    screen: () => ({ x: 0.25 }),
    onSound(cue, attenuation, pan, finished) {
      if (synchronous) { finished?.(); return }
      const voice = { cue, attenuation, pan, finished, stops: 0 }
      voice.stop = () => { voice.stops++ }
      voices.push(voice)
      return voice.stop
    },
  }
  let serial = 0
  const emit = (extra = {}) => {
    scene.world.sounds.push({ serial: ++serial, cue: 7, owner, x: 0, z: 0, ...extra })
    playWorldSounds(scene)
  }
  const flags = () => [fire.soundPlaying, burn.soundPlaying, person.native.flags4, person.flight.flags4]
  return { scene, owner, voices, emit, flags }
}

test('a late ended callback cannot remove a newer same-owner stop handle or flags', () => {
  const f = fixture()
  f.emit(); f.emit()
  const [old, current] = f.voices
  old.finished()
  assert.equal(f.scene.ownedSounds.has(f.owner), true)
  assert.deepEqual(f.flags(), [true, true, 48, 48])
  current.finished()
  assert.equal(f.scene.ownedSounds.has(f.owner), false)
  assert.deepEqual(f.flags(), [false, false, 32, 32])
})

test('a stop/restart followed by delayed ended still allows stopping the successor', () => {
  const f = fixture()
  f.emit(); const old = f.voices[0]
  f.emit({ stop: true }); assert.equal(old.stops, 1)
  f.emit(); const current = f.voices[1]
  old.finished()
  f.emit({ stop: true })
  assert.equal(current.stops, 1)
})

test('out-of-order retirement of multiple voices preserves the latest owner', () => {
  const f = fixture()
  f.emit(); f.emit(); f.emit()
  f.voices[1].finished(); f.voices[0].finished()
  assert.equal(f.scene.ownedSounds.has(f.owner), true)
})

test('ordinary owner completion clears only its voice and sound-playing bit', () => {
  const f = fixture()
  f.emit(); f.voices[0].finished()
  assert.deepEqual(f.flags(), [false, false, 32, 32])
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('stopped voice without replacement retains existing eventual flag cleanup', () => {
  const f = fixture()
  f.emit(); f.emit({ stop: true }); f.voices[0].finished()
  assert.deepEqual(f.flags(), [false, false, 32, 32])
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('synchronous no-playback completion retains cleanup without a temporal-dead-zone error', () => {
  const f = fixture({ synchronous: true })
  assert.doesNotThrow(() => f.emit())
  assert.deepEqual(f.flags(), [false, false, 32, 32])
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('unowned and nonpositional notification playback remain unchanged', () => {
  const f = fixture()
  f.emit({ owner: undefined }); f.emit({ cue: 225 })
  assert.equal(f.voices[0].finished, undefined)
  assert.equal(f.voices[1].finished, undefined)
  assert.deepEqual([f.voices[1].attenuation, f.voices[1].pan], [1, 0])
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('replaying an already-consumed sound list does not start duplicate voices', () => {
  const f = fixture()
  f.emit(); playWorldSounds(f.scene)
  assert.equal(f.voices.length, 1)
  assert.equal(f.scene.soundSerial, 1)
})

function soundscapeFixture() {
  const playSample = Soundscape.prototype.playSample
  assert.equal(typeof playSample, 'function')
  const nodes = [], noop = () => {}
  const plainNode = () => ({ connect: noop, disconnect: noop })
  const sound = {
    buffers: new Map([['sample', {}]]), master: {}, active: new Set(),
    context: {
      createGain: () => ({ ...plainNode(), gain: { value: 0 } }),
      createStereoPanner: () => ({ ...plainNode(), pan: { value: 0 } }),
      createBufferSource() {
        const node = { ...plainNode(), playbackRate: { value: 0 }, stops: 0,
          addEventListener(_name, callback) { this.ended = callback }, start: noop,
          stop() { this.stops++ } }
        nodes.push(node); return node
      },
    },
  }
  const f = fixture()
  f.scene.onSound = (_cue, attenuation, pan, finished) =>
    playSample.call(sound, { key: 'sample', pitch: 1, volume: 1 }, attenuation, pan, finished)?.stop
  return { ...f, nodes, sound }
}

test('actual playSample stop handles survive a delayed ended event from a replaced source', () => {
  const f = soundscapeFixture(), { nodes, sound } = f
  f.emit(); f.emit({ stop: true }); f.emit()
  nodes[0].ended()
  assert.deepEqual(f.flags(), [true, true, 48, 48])
  f.emit({ stop: true })
  assert.equal(nodes[1].stops, 1)
  nodes[1].ended()
  assert.deepEqual(f.flags(), [false, false, 32, 32])
  assert.equal(sound.active.size, 0)
})

function transferOwner(f, destination) {
  const unit = f.scene.world.units[0], person = unit.native
  unit.native = null
  if (destination === 'resident') {
    delete unit.flight
    for (const key of ['model', 'state', 'life', 'flags2', 'flags3', 'x', 'y', 'h',
      'assignment', 'renderFlags', 'angle', 'heading', 'turnAngle', 'anchorX', 'anchorY',
      'anchorFlags', 'commandCursor']) person[key] = 0
    Object.assign(person, { id: f.owner, class: 1, building: 31,
      commands: Array(8).fill(0), immediateCommand: 0, displacement: { x: 0, y: 0, h: 0 } })
    unit.inside = 31
    unit.resident = { building: 31, slot: 0, person }
    f.scene.world.buildings.push({ id: 31, admission: { id: 31, occupants: [f.owner, 0, 0, 0, 0, 0] } })
  } else if (destination === 'fight') unit.fight = { motion: person }
  else unit[destination] = { person }
  return person
}

for (const destination of ['entry', 'builder', 'fight', 'resident']) {
  test(`voice completion releases the same person after ownership moves to ${destination}`, () => {
    const f = fixture()
    f.emit()
    const person = transferOwner(f, destination)
    f.voices[0].finished()
    assert.equal(person.flags4, 32, 'only the sound-playing bit must clear on the transferred owner')
    assert.equal(f.scene.ownedSounds.size, 0)
  })

  test(`late predecessor completion preserves a successor voice after transfer to ${destination}`, () => {
    const f = fixture()
    f.emit()
    const person = transferOwner(f, destination)
    f.emit()
    f.voices[0].finished()
    assert.equal(person.flags4, 48)
    assert.equal(f.scene.ownedSounds.has(f.owner), true)
    f.voices[1].finished()
    assert.equal(person.flags4, 32)
  })
}

test('completion does not mutate an invalid detached resident record', () => {
  const f = fixture()
  f.emit()
  const person = transferOwner(f, 'resident')
  f.scene.world.buildings.at(-1).admission.occupants[0] = 0
  f.voices[0].finished()
  assert.equal(person.flags4, 48)
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('completion after person retirement does not mutate the detached record', () => {
  const f = fixture()
  f.emit()
  const person = transferOwner(f, 'entry')
  f.scene.world.units = []
  f.voices[0].finished()
  assert.equal(person.flags4, 48)
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('ending the newer voice first leaves the older owner and its stop handle', () => {
  const f = fixture()
  f.emit({ cue: 82 }); f.emit({ cue: 0x35 })
  const [older, newer] = f.voices
  newer.finished()
  assert.deepEqual(f.flags(), [true, true, 48, 48])
  f.emit({ stop: true }); f.emit({ stop: true })
  assert.equal(older.stops, 1)
  assert.equal(newer.stops, 0)
  older.finished()
  assert.deepEqual(f.flags(), [false, false, 32, 32])
  assert.equal(f.scene.ownedSounds.size, 0)
})

test('an inaudible successor cannot retire an outstanding same-owner voice', () => {
  const f = fixture()
  f.emit({ cue: 82 })
  f.scene.onSound = (_cue, _attenuation, _pan, finished) => { finished() }
  f.emit({ cue: 0x35 })
  assert.deepEqual(f.flags(), [true, true, 48, 48])
  f.voices[0].finished()
  assert.deepEqual(f.flags(), [false, false, 32, 32])
})

test('an owner ID reused by a different unit does not inherit the obsolete callback', () => {
  const f = fixture()
  f.emit()
  const original = f.scene.world.units[0].native
  const replacement = { id: f.owner, native: { flags4: 0x70 } }
  f.scene.world.units = [replacement]
  f.emit()
  assert.equal(f.voices[0].stops, 1)
  f.voices[0].finished()
  assert.equal(original.flags4, 0x30)
  assert.equal(replacement.native.flags4, 0x70)
  f.voices[1].finished()
  assert.equal(replacement.native.flags4, 0x60)
})

test('scene disposal stops all associated voices once and ignores delayed retirements', () => {
  const f = fixture()
  f.emit(); f.emit()
  f.scene.disposed = true
  for (const stop of f.scene.ownedSounds.values()) stop()
  f.scene.ownedSounds.clear()
  f.voices[1].finished(); f.voices[0].finished()
  assert.deepEqual(f.voices.map(voice => voice.stops), [1, 1])
  assert.deepEqual(f.flags(), [true, true, 48, 48])
})

test('simultaneous voices for different owners retain unrelated flags', () => {
  const f = fixture()
  f.emit()
  const other = { id: 21, native: { flags4: 0x50 } }
  f.scene.world.units.push(other)
  f.emit({ owner: other.id })
  f.voices[0].finished()
  assert.equal(other.native.flags4, 0x50)
  f.voices[1].finished()
  assert.equal(other.native.flags4, 0x40)
})

test('voice-cap eviction with delayed ended retires only that owner token', () => {
  const f = soundscapeFixture(), { nodes, sound } = f
  f.emit()
  for (let i = 0; i < 63; i++) f.emit({ owner: undefined })
  f.emit()
  assert.equal(sound.active.size, 64)
  assert.equal(nodes[0].stops, 1)
  nodes[64].ended()
  assert.deepEqual(f.flags(), [true, true, 48, 48])
  nodes[0].ended()
  assert.deepEqual(f.flags(), [false, false, 32, 32])
  assert.equal(sound.active.size, 63)
})
