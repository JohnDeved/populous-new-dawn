/**
 * Plays the voices with Web Audio as the original's mixer (qmixer.dll) did. All numbers here are
 * measured from what it wrote into its buffers, see app/docs/platform.md.
 */
import type { Files } from '../parts.ts'
import { FAR_FROM_LEFT, FAR_FROM_RIGHT, FROM_LEFT, FROM_RIGHT } from './room.ts'
import { decode, describe, fromBank } from './samples.ts'
import { FLAG, type Output, type Voice } from './voices.ts'

/** Samples per second of nearly all sounds, and of the room's filters. */
export const RATE = 22050
/**
 * From this side on: loudness left, right, and through the filter for the ear that is turned away.
 * 0 is left, 127 right.
 */
// prettier-ignore
const SIDES = [
  [0, 1, 0, 1], [3, 1, 0, 0.83], [7, 1, 0, 0.69], [11, 1, 0, 0.52], [15, 1, 0, 0.29], [20, 1, 0, 0.16],
  [24, 1, 0.1, 0], [28, 0.95, 0.2, 0], [32, 0.95, 0.3, 0], [36, 0.9, 0.4, 0], [41, 0.9, 0.5, 0],
  [45, 0.85, 0.55, 0], [49, 0.85, 0.6, 0], [53, 0.8, 0.65, 0], [58, 0.7, 0.7, 0], [66, 0.65, 0.8, 0],
  [70, 0.6, 0.85, 0], [75, 0.55, 0.85, 0], [79, 0.5, 0.9, 0], [83, 0.4, 0.9, 0], [87, 0.3, 0.95, 0],
  [92, 0.2, 0.95, 0], [96, 0.1, 1, 0], [100, 0, 1, 0.15], [104, 0, 1, 0.28], [108, 0, 1, 0.47],
  [113, 0, 1, 0.62], [117, 0, 1, 0.75], [121, 0, 1, 0.87], [125, 0, 1, 1],
] as const
/** Sounds nearer than this have their full loudness, in steps of `near`. */
const FULL = 20.48
/** Loudness of a voice that circles. */
const CIRCLING = 0.5
const MIDDLE = 64
/** Lengths of fades, in bytes of the sound: the ends of voices, and from layer to layer. */
const [FADE, CROSSING] = [0x1400, 0x7800]
/** Changes of loudness take about this long, in seconds, or they would click. */
const SMOOTH = 0.015
/** The next sample of a chain is made ready so long before, in seconds. A slow page may miss some pictures. */
const AHEAD = 0.3

/** One sample of a voice. A chain has two while one follows the other. */
interface Part {
  source: AudioBufferSourceNode
  swell: GainNode
  start: number
  end: number
}
interface Play {
  parts: Part[]
  /** Mono: left, right, and the filters for sounds from the left and from the right. Stereo: one. */
  gains: GainNode[]
  chain: boolean
  /** Seconds from one sample of a chain into the next. */
  crossing: number
  /** Loudness and side that are set. */
  loud: number
  side: number
  fadesUntil: number
}

export class Mixer implements Output {
  readonly context = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' })
  next: (voice: Voice) => boolean = () => false
  done: (voice: Voice) => void = () => {}
  level: (voice: Voice) => number = () => 0
  private readonly files: Files
  private readonly plays = new Map<Voice, Play>()
  private readonly buffers = new Map<string, AudioBuffer>()
  /** Where the gains of a mono voice go, in the order of `Play.gains`, and those of a stereo voice. */
  private readonly mono: AudioNode[]
  private readonly stereo: AudioNode

  constructor(files: Files) {
    this.files = files
    const { context } = this
    const ears = new ChannelMergerNode(context, { numberOfInputs: 2 })
    ears.connect(context.destination)
    const [LEFT, RIGHT] = [0, 1]
    const into = (ear: number, node: AudioNode = new GainNode(context, MONO)) => {
      node.connect(ears, 0, ear)
      return node
    }
    this.mono = [
      into(LEFT),
      into(RIGHT),
      into(RIGHT, this.filter(FAR_FROM_LEFT)),
      into(LEFT, this.filter(FAR_FROM_RIGHT)),
    ]
    const sides = new ChannelSplitterNode(context, { numberOfOutputs: 2 })
    for (const [side, filters] of [FROM_LEFT, FROM_RIGHT].entries()) {
      for (const [ear, filter] of filters.entries()) {
        sides.connect(into(ear, this.filter(filter)), side)
      }
    }
    this.stereo = sides
  }

  get now(): number {
    return this.context.currentTime * 1000
  }

  get ready(): boolean {
    return this.context.state === 'running'
  }

  /** Once per picture of the display: go on with chains, and tell which voices are over. */
  step(): void {
    const time = this.context.currentTime
    for (const [voice, play] of this.plays) {
      const last = play.parts.at(-1)!
      if (play.chain && play.fadesUntil > time && last.end - play.crossing - AHEAD < time) {
        const start = last.end - play.crossing
        play.chain = this.next(voice) && this.begin(voice, play, start, play.crossing)
        if (play.chain && play.crossing) {
          last.swell.gain.setValueAtTime(1, start).linearRampToValueAtTime(0, last.end)
        }
      }
      while (play.parts.length && Math.min(play.parts[0]!.end, play.fadesUntil) <= time) {
        silence(play.parts.shift()!)
      }
      if (play.parts.length) continue
      for (const gain of play.gains) gain.disconnect()
      this.plays.delete(voice)
      this.done(voice)
    }
  }

  start(voice: Voice): boolean {
    const buffer = this.buffer(voice)
    if (!buffer) return false
    const second = 2 * buffer.numberOfChannels * buffer.sampleRate
    const targets = buffer.numberOfChannels === 2 ? [this.stereo] : this.mono
    const play: Play = {
      parts: [],
      gains: targets.map(target => {
        const gain = new GainNode(this.context, { gain: 0 })
        gain.connect(target)
        return gain
      }),
      chain: (voice.flags & (FLAG.chain | FLAG.layer)) !== 0,
      crossing: voice.flags & FLAG.layer ? CROSSING / second : 0,
      loud: -1,
      side: -1,
      fadesUntil: Infinity,
    }
    this.plays.set(voice, play)
    this.set(voice, play, 0)
    const swells = voice.flags & FLAG.chain ? FADE / second : 0
    return this.begin(voice, play, this.context.currentTime, swells)
  }

  move(voice: Voice): void {
    const play = this.plays.get(voice)
    if (play) this.set(voice, play, SMOOTH)
  }

  fade(voice: Voice): void {
    const play = this.plays.get(voice)
    if (!play) return
    const time = this.context.currentTime
    const { buffer } = play.parts[0]!.source
    play.fadesUntil = time + FADE / (2 * buffer!.numberOfChannels * buffer!.sampleRate)
    play.chain = false
    for (const { swell } of play.parts) {
      const { value } = swell.gain
      swell.gain.cancelScheduledValues(time)
      swell.gain.setValueAtTime(value, time).linearRampToValueAtTime(0, play.fadesUntil)
    }
  }

  stop(voice: Voice): void {
    const play = this.plays.get(voice)
    if (!play) return
    play.fadesUntil = 0
    play.chain = false
    play.parts.forEach(silence)
  }

  finish(voice: Voice): void {
    const part = this.plays.get(voice)?.parts[0]
    if (!part?.source.loop) return
    const { loopStart, loopEnd } = part.source
    const played = this.context.currentTime - part.start
    const rounds = Math.max(0, Math.ceil((played - loopEnd) / (loopEnd - loopStart)))
    part.end = part.start + loopEnd + rounds * (loopEnd - loopStart)
    part.source.stop(part.end)
    part.source.loop = false
  }

  pause(): void {
    this.paused = true
    this.settle()
  }
  resume(): void {
    this.paused = false
    this.settle()
  }
  private paused = false

  /** Sound needs a click or key first, and nobody wants it from a hidden page. */
  settle(): void {
    settle(this.context, !this.paused)
  }

  /** Plays the sample of a voice from `start` on, louder and louder for `swells` seconds. */
  private begin(voice: Voice, play: Play, start: number, swells: number): boolean {
    const buffer = this.buffer(voice)
    if (!buffer) return false
    const { context } = this
    const loop = (voice.flags & FLAG.loop) !== 0
    const { loopStart, loopEnd } = this.loops.get(buffer)!
    const source = new AudioBufferSourceNode(context, { buffer, loop, loopStart, loopEnd })
    const swell = new GainNode(context, { gain: swells ? 0 : 1 })
    if (swells) swell.gain.setValueAtTime(0, start).linearRampToValueAtTime(1, start + swells)
    source.connect(swell)
    for (const gain of play.gains) swell.connect(gain)
    source.start(start)
    play.parts.push({ source, swell, start, end: loop ? Infinity : start + buffer.duration })
    return true
  }

  /** Gives the gains of a voice its loudness and side, if they have changed. */
  private set(voice: Voice, play: Play, smooth: number): void {
    const far = voice.flags & (FLAG.everywhere | FLAG.layer) ? 0 : 127 - voice.near
    const near = voice.turning ? CIRCLING : Math.min(1, FULL / far)
    const loud = (this.level(voice) / 127) * near
    const side = voice.turning
      ? MIDDLE + Math.trunc((MIDDLE - 1) * Math.cos((voice.angle * Math.PI) / 1024))
      : voice.side
    if (loud === play.loud && side === play.side) return
    play.loud = loud
    play.side = side
    const time = this.context.currentTime
    const to = (gain: GainNode | undefined, value: number) => {
      if (smooth) gain?.gain.setTargetAtTime(value, time, smooth)
      else gain?.gain.setValueAtTime(value, time)
    }
    if (play.gains.length === 1) return to(play.gains[0], loud)
    let i = SIDES.length - 1
    while (SIDES[i]![0] > side) i--
    const [, left, right, away] = SIDES[i]!
    to(play.gains[0], loud * left)
    to(play.gains[1], loud * right)
    to(play.gains[2], side < MIDDLE ? loud * away : 0)
    to(play.gains[3], side < MIDDLE ? 0 : loud * away)
  }

  private readonly loops = new WeakMap<AudioBuffer, { loopStart: number; loopEnd: number }>()

  /** The sample of a voice, decoded once. Nothing if it is not loaded. */
  private buffer({ sample, fights }: Voice): AudioBuffer | undefined {
    const name = fights ? `fight ${sample}` : String(sample)
    const known = this.buffers.get(name)
    if (known) return known
    const bank = fights ? this.files.read('sound/popfightnew.sdt') : undefined
    const file = fights
      ? bank && fromBank(bank, sample)
      : this.files.read(`sound/effects/${sample}`)
    if (!file) return undefined
    const buffer = toBuffer(file)
    const { loopStart, loopEnd, rate } = describe(file)
    this.loops.set(buffer, { loopStart: loopStart / rate, loopEnd: loopEnd / rate })
    this.buffers.set(name, buffer)
    return buffer
  }

  /** A filter of the room as the original had it, so not made louder or quieter. */
  private filter(numbers: readonly number[]): AudioNode {
    const buffer = new AudioBuffer({ length: numbers.length, sampleRate: RATE })
    buffer.copyToChannel(Float32Array.from(numbers), 0)
    return new ConvolverNode(this.context, { buffer, disableNormalization: true, ...MONO })
  }
}

const MONO = { channelCount: 1, channelCountMode: 'explicit' } as const

export function toBuffer(file: Uint8Array): AudioBuffer {
  const { channels, length, rate } = describe(file)
  const buffer = new AudioBuffer({ numberOfChannels: channels, length, sampleRate: rate })
  for (let i = 0; i < channels; i++) buffer.copyToChannel(decode(file, i), i)
  return buffer
}

export function settle(context: AudioContext, wanted: boolean): void {
  // Without a click so far it refuses, and is asked again with the first one
  const change = wanted && !document.hidden ? context.resume() : context.suspend()
  change.catch(() => {})
}

function silence({ source, swell }: Part): void {
  source.stop()
  source.disconnect()
  swell.disconnect()
}
