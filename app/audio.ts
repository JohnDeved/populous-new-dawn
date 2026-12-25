import { short } from './native-math.ts'
import native from './original-sound.json' with { type: 'json' }
import { Music } from './music.ts'
import { DEFAULT_AUDIO_PREFERENCES } from './audio-preferences.ts'
import { residentPerson } from './building-resident.ts'
import { SELECTION_CUES } from './person-selection.ts'
import { SPELL_CAST_CUES } from './spell-audio-cues.ts'
import {
  ambientLayers,
  ambientWeights,
  ambientGain,
  ambientAccent,
  type SoundEnvironment,
} from './ambient-sound.ts'
import type { GameScene } from './scene.ts'
import { queuedTimberPerson } from './unit-animation-source.ts'
import type { Unit } from './world-types.ts'
// Load the live cue samples before enabling playback so gameplay never waits on a fetch.
export const AUDIO_CUES = [
  ...SELECTION_CUES,
  ...SPELL_CAST_CUES,
  9, // Follower landing.
  0x12, // Building damage and demolition.
  0x15, // Earthquake fissure.
  0x1a, // Player Shaman airborne voice.
  0x1b, // Shaman landing.
  0x2a, // Hypnotise effect.
  0x31, // Invisibility application.
  0x35, // Invisibility reveal.
  0x36, // Spy ignition action.
  0x55, // Firestorm water impact.
  0xa3, // Tornado.
  0xa4, // Swarm effect.
  0xa8, // Ghost Army effect.
  0xa9, // Erosion.
  0xaa, // Swamp effect.
  0xad, // Earthquake rumble.
  0xaf, // Volcano rumble.
  0xb0, // Volcano eruption.
  0xb3, // Firestorm projectile launch.
  0xb4, // Convert Wild effect.
  0xb6, // Firestorm land impact.
  0xc4, // Follower airborne voice.
  5, // 0x4d7fd0: opening Wildman conversion
  0x9e, // 0x50c780: opening terrain wave
  0x6a,
  0x6b,
  0x6e,
  0x6f,
  0x26,
  0x53,
  0x6,
  0x13,
  0x2c,
  0x34,
  0xb,
  0xd,
  0xe,
  0x18,
  0x19,
  0x24,
  0x25,
  0x27,
  0x2b,
  0x32,
  0x37,
  0x43,
  0x51,
  0x58,
  0x66,
  0x70,
  0x71, // Ordinary worship spell acquisition.
  0xcc, // M1 building acquisition start, then its gathering layer.
  0xcb,
  0x76,
  0x77,
  0x80,
  0x8c,
  0x8d,
  0x96,
  0x9f,
  0xc5, // Armageddon reincarnation stone descent.
  0xa1,
  0xa2,
  0xb2,
  0xab,
  0x29,
  0xe3,
  0xe4,
  0x28,
  1,
  2,
  10,
  20,
  28,
  29,
  30,
  31,
  32,
  33,
  45,
  46,
  47,
  48,
  51,
  189,
  80,
  82,
  84,
  221,
  222,
  225,
  226,
  0xd7, // 0x4049d0: Boat House completion bell.
  217,
  219,
  220,
]
export function audioRandom(state: number) {
  const n = (Math.imul(state, 0x24a1) + 0x24df) >>> 0
  return ((n >>> 13) | (n << 19)) >>> 0
}
export function cueVariant(cue: number, state: number) {
  const row = native.cues[cue]
  if (!row?.samples.length) return null
  state = audioRandom(state)
  const sample = row.samples[state % row.samples.length]
  let pitch = 100
  if (row.pitchVariation) {
    state = audioRandom(state)
    pitch += (state % (row.pitchVariation * 2)) - row.pitchVariation
  }
  return { state, key: `${row.bank}-${sample}`, pitch: pitch / 100, volume: row.volume / 127 }
}
// 0x48b100: quadratic distance attenuation in native 1/256 map units.
export function soundAttenuation(distanceSquared: number) {
  return Math.max(0, Math.floor((0x9000000 - distanceSquared) / 0x900)) / 65536
}

export function soundEnvironment(scene: GameScene): SoundEnvironment {
  // Sample the next rendered view at the existing 4 Hz audio-input cadence.
  const painter = scene.view.painter
  const result: SoundEnvironment = {
    ...painter.terrainAmbience.result(),
    trees: false,
    overview: scene.overviewActive,
    activity: scene.world.musicActivity,
  }
  // Audio owns this snapshot; the next rendered frame fills its terrain counts.
  painter.pendingSoundEnvironment = result
  return result
}

export function orderSound(scene: GameScene, selected = scene.world.selected) {
  if (!selected.length) return
  const selectedIds = new Set(selected)
  let cue: number | undefined
  for (const unit of scene.world.units) {
    if (!selectedIds.has(unit.id)) continue
    cue = 0x37
    if (unit.kind === 'shaman') {
      cue = 0x19
      break
    }
  }
  if (cue !== undefined) scene.onSound(cue)
}

type StopSound = (() => void) & {
  position?: (attenuation: number, pan: number) => void
}

function liveSoundOwner(world: GameScene['world'], id: number) {
  const effect = world.effects.find(effect => effect.id === id)
  const building = world.buildings.find(building => building.id === id)
  const unit = world.units.find(unit => unit.id === id)
  return {
    fire: effect?.fire,
    burn: building?.burn,
    unit,
    point: unit ?? building ?? effect,
  }
}

function trackOwnedSound(
  scene: GameScene,
  id: number,
  play: (finish: StopSound) => StopSound | void
) {
  const owner = liveSoundOwner(scene.world, id)
  const world = scene.world
  const previous = scene.ownedSounds.get(id)
  let stopAll = previous
  let group = previous && ownedVoiceGroups.get(previous)
  if (
    !group ||
    group.world !== world ||
    group.point !== owner.point ||
    group.fire !== owner.fire ||
    group.burn !== owner.burn ||
    group.unit !== owner.unit
  ) {
    // A replacement may have the same numeric ID. Its predecessor must not
    // clear the replacement's flags, even if stop dispatches ended immediately.
    scene.ownedSounds.delete(id)
    previous?.()
    const voices = new Set<{ stop?: StopSound; requested?: boolean }>()
    group = { world, ...owner, voices }
    stopAll = () => {
      for (const voice of voices) {
        if (voice.requested) continue
        voice.requested = true
        voice.stop?.()
      }
    }
    ownedVoiceGroups.set(stopAll, group)
    scene.ownedSounds.set(id, stopAll)
  }
  const voices = group.voices
  const voice: { stop?: StopSound; requested?: boolean } = {}
  voices.add(voice)
  const finish = () => {
    // 0x48ad50: remove only this voice; the last voice releases the owner bit.
    if (!voices.delete(voice) || voices.size || scene.ownedSounds.get(id) !== stopAll) return
    scene.ownedSounds.delete(id)
    if (scene.disposed || scene.world !== world) return
    const retained = liveSoundOwner(world, id)
    if (owner.fire && retained.fire === owner.fire) owner.fire.soundPlaying = false
    if (owner.burn && retained.burn === owner.burn) owner.burn.soundPlaying = false
    const unit = owner.unit
    if (unit && retained.unit === unit)
      for (const person of new Set([
        unit.native,
        unit.flight,
        unit.entry?.person,
        unit.builder?.person,
        unit.fight?.motion,
        residentPerson(world, unit),
      ]))
        if (person) person.flags4 &= ~16
  }
  let stop
  try {
    stop = play(finish)
  } catch (error) {
    finish()
    throw error
  }
  if (!stop) finish()
  else if (voices.has(voice)) {
    voice.stop = stop
    if (voice.requested) stop()
  }
}

const ownedVoiceGroups = new WeakMap<
  StopSound,
  ReturnType<typeof liveSoundOwner> & {
    world: GameScene['world']
    voices: Set<{ stop?: StopSound; requested?: boolean }>
  }
>()

// 0048a050 binds cue 1 to the work object. 0048a900 tests its frame
// before animation, including the first visit. Keep device state local to
// the scene so loading a checkpoint cannot replay a historical request.
export class TimberSounds {
  private lastTurn = -1
  private voices = new Map<
    Unit,
    {
      person: NonNullable<Unit['native']>
      harvest: Unit['harvest']
      generation: number
      state: 'waiting' | 'playing' | 'ended'
    }
  >()

  visit(scene: GameScene, audio: Soundscape | null) {
    if (scene.world.turn === this.lastTurn || scene.world.land.landFlags & 2) return
    this.lastTurn = scene.world.turn
    if (!audio?.enabled || !audio.context || !audio.master || scene.disposed) {
      this.voices.clear()
      return
    }
    const { sounds, turn, units } = scene.world
    for (let i = sounds.length - 1; i >= 0 && sounds[i].turn === turn; i--) {
      const event = sounds[i]
      if (event.timberWorker === undefined) continue
      const u = units.find(unit => unit.id === event.timberWorker)
      if (!u?.harvest || !u.native) continue
      // The mixer selects once on allocation and again on each submission.
      audio.randomState = cueVariant(1, audio.randomState)!.state
      this.voices.set(u, {
        person: u.native,
        harvest: u.harvest,
        generation: audio.generation,
        state: 'waiting',
      })
    }
    for (const [u, voice] of this.voices) {
      const p = voice.person
      if (
        voice.generation !== audio.generation ||
        u.hp <= 0 ||
        p.class !== 1 ||
        p.flags2 & 1 ||
        voice.harvest !== u.harvest ||
        queuedTimberPerson(u) !== p ||
        !units.includes(u)
      ) {
        this.voices.delete(u)
        continue
      }
      if (voice.state === 'playing') continue
      if (voice.state === 'ended') {
        if (p.object === 88) voice.state = 'waiting'
        else this.voices.delete(u)
        continue
      }
      if (p.f2 !== native.cues[1].frameGate) continue
      if (p.object !== 88) {
        this.voices.delete(u)
        continue
      }
      const dx = short(Math.round((u.x - scene.viewPoint.x) * 256)),
        dz = short(Math.round((u.z - scene.viewPoint.z) * 256))
      voice.state = 'playing'
      const stop = scene.onSound(1, soundAttenuation(dx * dx + dz * dz), scene.screen(u).x, () => {
        voice.state = 'ended'
      })
      if (!stop) this.voices.delete(u)
    }
  }
}

// 0048a900 revisits surviving positional voices even without a new event.
// Keep the browser's signed-distance and screen-pan convention on refresh.
function refreshOwnedSounds(scene: GameScene) {
  for (const [id, stop] of scene.ownedSounds) {
    const group = ownedVoiceGroups.get(stop)
    if (!group?.point || group.world !== scene.world) continue
    const owner = liveSoundOwner(scene.world, id)
    if (owner.point !== group.point || owner.fire !== group.fire || owner.burn !== group.burn)
      continue
    const point = group.point
    const dx = short(Math.round((point.x - scene.viewPoint.x) * 256)),
      dz = short(Math.round((point.z - scene.viewPoint.z) * 256))
    const attenuation = soundAttenuation(dx * dx + dz * dz)
    const pan = scene.screen(point).x
    for (const voice of group.voices) if (!voice.requested) voice.stop?.position?.(attenuation, pan)
  }
}

export function playWorldSounds(scene: GameScene) {
  if (!scene.disposed && scene.ownedSounds.size) refreshOwnedSounds(scene)
  for (const event of scene.world.sounds)
    if (event.serial > scene.soundSerial) {
      scene.soundSerial = event.serial
      if (event.timberWorker !== undefined) continue
      if (event.stop && event.owner !== undefined) {
        scene.ownedSounds.get(event.owner)?.()
        continue
      }
      if (
        event.cue === 0x6b ||
        event.cue === 0xe3 ||
        event.cue === 0xe4 ||
        event.cue === 0xa2 ||
        event.cue === 225 ||
        event.cue === 226
      ) {
        scene.onSound(event.cue, 1, 0)
        continue
      } // Native notification and defeat-sky cues are not positional.
      const dx = short(Math.round((event.x - scene.viewPoint.x) * 256)),
        dz = short(Math.round((event.z - scene.viewPoint.z) * 256))
      const screen = scene.screen(event)
      // Native distance curve and projected pan; the full native mixer is still unported.
      const attenuation = soundAttenuation(dx * dx + dz * dz)
      if (event.owner === undefined) scene.onSound(event.cue, attenuation, screen.x)
      else
        trackOwnedSound(scene, event.owner, finish =>
          scene.onSound(event.cue, attenuation, screen.x, finish)
        )
    }
}

export class Soundscape {
  context: AudioContext | null = null
  master: GainNode | null = null
  buffers = new Map<string, AudioBuffer>()
  loading: Promise<void> | null = null
  private loadController = new AbortController()
  active = new Set<AudioBufferSourceNode>()
  enabled = false
  disposed = false
  randomState = 1 // Independent of simulation RNG; native initialization is still to be matched.
  volume = DEFAULT_AUDIO_PREFERENCES.volume
  musicVolume = DEFAULT_AUDIO_PREFERENCES.musicVolume
  music: Music | null = null
  paused = false
  generation = 0
  private playbackRequest = 0
  backgroundTimer: ReturnType<typeof setInterval> | null = null
  nextAccent = 0
  ambientVoices = new Map<number, { gain: GainNode; stop: () => void }>()
  environment: SoundEnvironment = {
    total: 1,
    low: 1,
    water: 0,
    high: 0,
    trees: true,
    overview: false,
    activity: 0,
  }

  async setPaused(paused: boolean) {
    const request = ++this.playbackRequest
    const current = () => request === this.playbackRequest && this.enabled && !this.disposed
    this.paused = paused
    if (!this.enabled || !this.context || this.disposed) return
    try {
      if (paused) {
        if (this.backgroundTimer) clearInterval(this.backgroundTimer)
        this.backgroundTimer = null
        this.music?.element.pause()
        await this.context.suspend()
      } else {
        await this.context.resume()
        if (!current()) return
        await this.music?.element.play()
        if (current() && !this.backgroundTimer)
          this.backgroundTimer = setInterval(() => this.updateBackground(), 50)
      }
    } catch (error) {
      // Pause, mute or a newer resume can cancel an outstanding play/resume.
      // Only the current request may report a playback failure to the UI.
      if (current()) throw error
    }
  }
  setMusicVolume(value: number) {
    this.musicVolume = Math.max(0, Math.min(1, value))
    if (this.music && this.context)
      this.music.gain.gain.setValueAtTime(this.musicVolume, this.context.currentTime)
  }
  updateBackground() {
    if (!this.enabled || this.paused || !this.context || this.context.state !== 'running') return
    if (this.music) {
      this.music.section.activity = this.environment.activity
      this.music.schedule()
    }
    const now = this.context.currentTime
    // Keep playing samples alive as the view changes, including layers which
    // leave the top three. Native 0x48a900 updates these voices until they end.
    for (const { cue, weight } of ambientWeights(this.environment))
      // 0x4895c0 returns before driver submission for the globe layer (33).
      if (cue !== 33)
        this.ambientVoices
          .get(cue)
          ?.gain.gain.setValueAtTime(ambientGain(weight, native.cues[cue].volume), now)
    for (const { cue, weight } of ambientLayers(this.environment)) {
      if (this.ambientVoices.has(cue)) continue
      const variant = cueVariant(cue, this.randomState)
      if (!variant) continue
      this.randomState = variant.state
      // A missing buffer completes synchronously, before playSample returns.
      let voice: ReturnType<Soundscape['playSample']> = undefined
      voice = this.playSample(variant, 1, 0, () => {
        // An ended callback from before reset/mute must not remove its successor.
        if (this.ambientVoices.get(cue) === voice) this.ambientVoices.delete(cue)
      })
      if (voice) {
        voice.gain.gain.setValueAtTime(ambientGain(weight, native.cues[cue].volume), now)
        this.ambientVoices.set(cue, voice)
      }
    }
    // A delayed timer schedules from now; no storm of stale ambience after a stall.
    if (this.nextAccent < now - 0.25) this.nextAccent = now
    while (this.nextAccent <= now) {
      ambientAccent(this, this.environment, cue => {
        const variant = cueVariant(cue, this.randomState)
        if (!variant) return
        this.randomState = audioRandom(variant.state)
        variant.volume = (this.randomState % native.cues[cue].volume) / 127
        let pan = 0
        if (cue !== 84) {
          this.randomState = audioRandom(this.randomState)
          pan = (this.randomState & 127) / 63.5 - 1
        }
        this.playSample(variant, 1, pan)
      })
      this.nextAccent += 1 / 24
    }
  }
  // The first cue confirms an explicit Enable sound press, not an automatic start.
  async enable(confirm = true) {
    if (this.disposed) return false
    const { generation } = this
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.gain.value = 0
      this.master.connect(this.context.destination)
    }
    const ctx = this.context
    if (!this.music) this.music = new Music(ctx, this.master!, this)
    const { music } = this
    this.setMusicVolume(this.musicVolume)
    // Music starts loading before the context resumes. Observe early failures
    // without replacing the original promise awaited by this enable attempt.
    void music.loading.catch(() => {})
    try {
      await ctx.resume()
      // Mute or disposal can cancel startup while the context is resuming.
      if (this.disposed || generation !== this.generation) return false
      if (!this.loading) {
        // Cue loads are shared across mute/re-enable and retries, until disposal.
        const { signal } = this.loadController
        const samples = new Set(
          AUDIO_CUES.flatMap(c => native.cues[c].samples.map(s => `${native.cues[c].bank}-${s}`))
        )
        this.loading = Promise.all(
          [...samples].map(async key => {
            if (this.buffers.has(key)) return
            const response = await fetch(`/original/audio/${key}.wav`, { signal })
            if (signal.aborted) return
            if (!response.ok) throw new Error(`Sound sample failed: ${key}`)
            const bytes = await response.arrayBuffer()
            if (signal.aborted) return
            const buffer = await ctx.decodeAudioData(bytes)
            if (!signal.aborted) this.buffers.set(key, buffer)
          })
        )
          .then(() => {})
          .catch(e => {
            // Only disposal cancels this owner; live failures still reach enable().
            if (signal.aborted) return
            this.loading = null
            throw e
          })
      }
      await Promise.all([this.loading, music.loading])
    } catch (error) {
      // A cancelled startup no longer owns playback or a reused Music instance.
      if (this.disposed || generation !== this.generation) return false
      music.dispose()
      if (this.music === music) this.music = null
      throw error
    }
    if (this.disposed || generation !== this.generation) return false
    this.enabled = true
    this.master!.gain.setValueAtTime(this.volume, ctx.currentTime)
    await this.setPaused(this.paused)
    if (this.disposed || generation !== this.generation) return false
    if (confirm) this.cue(0x66)
    return true
  }
  stopAll() {
    for (const source of this.active) source.stop()
    this.active.clear()
    this.ambientVoices.clear()
  }
  reset() {
    this.stopAll()
    this.randomState = 1
    this.music?.reset()
    this.nextAccent = 0
  }
  mute() {
    this.generation++
    this.playbackRequest++
    this.enabled = false
    this.music?.element.pause()
    // Muting is the error fallback itself; local silence must not spawn a new
    // unhandled rejection when the context cannot suspend.
    if (this.context && this.context.state !== 'closed') void this.context.suspend().catch(() => {})
    if (this.backgroundTimer) clearInterval(this.backgroundTimer)
    this.backgroundTimer = null
    this.stopAll()
    if (this.master && this.context) this.master.gain.setValueAtTime(0, this.context.currentTime)
  }
  setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value))
    if (this.enabled && this.master && this.context)
      this.master.gain.setValueAtTime(this.volume, this.context.currentTime)
  }
  cue(cue: number, attenuation = 1, pan = 0, finished?: () => void) {
    if (!this.enabled || !this.context || !this.master || attenuation <= 0) return finished?.()
    const variant = cueVariant(cue, this.randomState)
    if (!variant) return finished?.()
    this.randomState = variant.state
    return this.playSample(variant, attenuation, pan, finished)?.stop
  }
  private playSample(
    variant: NonNullable<ReturnType<typeof cueVariant>>,
    attenuation: number,
    pan: number,
    finished?: () => void
  ) {
    const buffer = this.buffers.get(variant.key)
    if (!buffer || !this.context || !this.master) {
      finished?.()
      return
    }
    // ponytail: browser voice cap; the original priority/stealing scheduler is not ported yet.
    if (this.active.size >= 64) {
      const oldest = this.active.values().next().value!
      oldest.stop()
      // 'ended' is asynchronous: release the slot now, including same-frame bursts.
      this.active.delete(oldest)
    }
    const ctx = this.context,
      source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      panner = ctx.createStereoPanner()
    source.buffer = buffer
    source.playbackRate.value = variant.pitch
    const position = (level: number, x: number) => {
      gain.gain.value = Math.floor(Math.min(1, level) * variant.volume * 127) / 127
      panner.pan.value = Math.max(-1, Math.min(1, x))
    }
    position(attenuation, pan)
    source.connect(gain)
    gain.connect(panner)
    panner.connect(this.master)
    this.active.add(source)
    source.addEventListener(
      'ended',
      () => {
        this.active.delete(source)
        source.disconnect()
        gain.disconnect()
        panner.disconnect()
        finished?.()
      },
      { once: true }
    )
    source.start()
    const stop: StopSound = () => source.stop()
    if (finished)
      stop.position = (level, x) => {
        if (this.active.has(source)) position(level, x)
      }
    return { stop, gain }
  }
  dispose() {
    this.disposed = true
    this.loadController.abort()
    this.loading = null
    this.mute()
    this.music?.dispose()
    this.music = null
    this.buffers.clear()
    void this.context?.close().catch(() => {})
  }
}
