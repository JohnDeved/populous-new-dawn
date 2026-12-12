import test from 'node:test'
import assert from 'node:assert/strict'
import { cueVariant, playWorldSounds, soundAttenuation, Soundscape } from '../app/audio.ts'

// Keep WebAudio completion under test control. Use the actual cue selection,
// gain quantization, source lifetime, world event and owner paths.
function setup() {
  const sources = []
  const audio = new Soundscape()
  const node = () => ({
    connect(to) {
      this.to = to
    },
    disconnect() {},
  })
  audio.context = {
    createBufferSource() {
      const source = {
        ...node(),
        playbackRate: {},
        start() {
          sources.push(this)
        },
        stop() {
          this.stopped = true
        },
        addEventListener(name, callback) {
          assert.equal(name, 'ended')
          this.end = callback
        },
      }
      return source
    },
    createGain: () => ({ ...node(), gain: {} }),
    createStereoPanner: () => ({ ...node(), pan: {} }),
  }
  audio.master = {}
  audio.enabled = true
  audio.randomState = 123
  const unit = { id: 17, x: 127, z: 0, native: { flags4: 16 } }
  const world = { sounds: [], units: [unit], effects: [], buildings: [] }
  const scene = {
    world,
    viewPoint: { x: 127, z: 0 },
    screen: p => ({ x: (p.z - scene.viewPoint.z) / 8 }),
    soundSerial: 0,
    onSound: audio.cue.bind(audio),
    ownedSounds: new Map(),
  }
  function emit(extra = {}) {
    const variant = cueVariant(54, audio.randomState)
    audio.buffers.set(variant.key, {})
    world.sounds.push({
      serial: scene.soundSerial + 1,
      cue: 54,
      owner: unit.id,
      x: unit.x,
      z: unit.z,
      ...extra,
    })
    playWorldSounds(scene)
    return variant
  }
  return { audio, world, unit, scene, sources, emit }
}

function levels(source) {
  return [source.to.gain.value, source.to.to.pan.value]
}

test('existing owned samples follow the listener and source across the seam without reselection', () => {
  const { audio, scene, unit, sources, emit } = setup()
  const variants = [emit(), emit()]
  const state = audio.randomState
  const pitches = sources.map(s => s.playbackRate.value)
  scene.viewPoint = { x: -127, z: -4 }
  playWorldSounds(scene)
  for (const [i, source] of sources.entries()) {
    const gain = Math.floor(soundAttenuation(20 * 256 ** 2) * variants[i].volume * 127) / 127
    assert.deepEqual(levels(source), [gain, 0.5])
  }
  const earlier = levels(sources[0])
  sources[0].end()
  unit.z = 48
  playWorldSounds(scene)
  assert.deepEqual(levels(sources[0]), earlier)
  assert.deepEqual(levels(sources[1]), [0, 1])
  assert.equal(unit.native.flags4, 16)
  assert.equal(audio.randomState, state)
  assert.deepEqual(
    sources.map(s => s.playbackRate.value),
    pitches
  )
  assert.equal(sources.length, 2)
  sources[1].end()
  assert.equal(unit.native.flags4, 0)
  assert.equal(scene.ownedSounds.size, 0)
})

test('stopped, replaced, stolen and unowned voices ignore further listener movement', () => {
  for (const mode of ['stop', 'replace', 'steal', 'unowned', 'dispose']) {
    const { audio, world, scene, unit, sources, emit } = setup()
    emit(mode === 'unowned' ? { owner: undefined } : {})
    const [source] = sources
    const before = levels(source)
    if (mode === 'stop') emit({ stop: true })
    if (mode === 'replace') world.units = [{ ...unit }]
    if (mode === 'steal') audio.active.delete(source)
    if (mode === 'dispose') scene.disposed = true
    scene.viewPoint.z = 12
    playWorldSounds(scene)
    assert.deepEqual(levels(source), before, mode)
    assert.equal(sources.length, 1)
  }
})

test('building and effect voices follow their own object and ignore recycled IDs', () => {
  for (const kind of ['burn', 'fire', 'tornado']) {
    const { world, scene, sources, emit } = setup()
    const point = { id: 33, x: 127, z: 0 }
    const list = kind === 'burn' ? world.buildings : world.effects
    if (kind !== 'tornado') point[kind] = { soundPlaying: true }
    list.push(point)
    emit({ owner: 33 })
    point.z = 4
    playWorldSounds(scene)
    assert.equal(levels(sources[0])[1], 0.5)
    list[0] = { ...point, z: -4 }
    playWorldSounds(scene)
    assert.equal(levels(sources[0])[1], 0.5)
    emit({ owner: 33, z: -4 })
    assert.ok(sources[0].stopped)
    sources[0].end()
    assert.equal(scene.ownedSounds.size, 1)
    assert.equal(levels(sources[1])[1], -0.5)
    sources[1].end()
    assert.equal(scene.ownedSounds.size, 0)
  }
})
