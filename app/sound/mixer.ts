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
 * How loud a mono voice is on its ways to the ears: left, right, from the left to the right ear and from
 * the right to the left ear, and for sounds behind the listener into the left and into the right ear. The
 * last four pass a filter of the room.
 */
type Ways = readonly number[]
/** From this side on, 0 is left and 127 right. */
// prettier-ignore
const SIDES: readonly (readonly [side: number, ways: Ways])[] = [
  [0, [1, 0, 1]], [3, [1, 0, 0.83]], [7, [1, 0, 0.69]], [11, [1, 0, 0.52]], [15, [1, 0, 0.29]],
  [20, [1, 0, 0.16]], [24, [1, 0.1, 0.03]], [28, [0.95, 0.2, 0.01]], [32, [0.95, 0.3]], [36, [0.9, 0.4]],
  [41, [0.9, 0.5]], [45, [0.85, 0.55]], [49, [0.85, 0.6]], [53, [0.8, 0.65]], [58, [0.7, 0.7]],
  [66, [0.65, 0.8]], [70, [0.6, 0.85]], [75, [0.55, 0.85]], [79, [0.5, 0.9]], [83, [0.4, 0.9]],
  [87, [0.3, 0.95, 0, 0.01]], [92, [0.2, 0.95, 0, 0.01]], [96, [0.1, 1, 0, 0.03]],
  [100, [0, 1, 0, 0.15]], [104, [0, 1, 0, 0.28]], [108, [0, 1, 0, 0.46]], [113, [0, 1, 0, 0.62]],
  [117, [0, 1, 0, 0.75]], [121, [0, 1, 0, 0.87]], [125, [0, 1, 0, 1]],
]
/** The same for all places of a mono voice that circles, with its distance. See `Voice.across`. */
// prettier-ignore
const AROUND: readonly (readonly [across: number, ahead: number, ways: Ways])[] = [
  [2, 0, [0, 0.5, 0, 0.5]], [1, 0, [0, 1, 0, 1]], [1, 1, [0.071, 0.71, 0, 0.022]],
  [0, 1, [0.7, 0.7]], [0, 2, [0.35, 0.35]], [-1, 1, [0.672, 0.141, 0.009]],
  [-2, 1, [0.447, 0, 0.13]], [-2, 0, [0.5, 0, 0.5]],
  [-2, -1, [0.345, -0.342, 0, 0, 0.093, 0.436]], [-2, -2, [0.204, -0.201, 0, 0, 0.126, 0.329]],
  [-1, -2, [0.165, -0.161, 0, 0, 0.223, 0.386]], [0, -2, [0, 0, 0, 0, 0.353, 0.353]],
  [1, -2, [-0.129, 0.133, 0, 0, 0.374, 0.243]], [1, -1, [-0.354, 0.36, 0, 0, 0.644, 0.287]],
]
/** A stereo voice has one way: through the room, or past it if it circles. */
const STEREO: Ways = [1]
/** Sounds nearer than this have their full loudness, in steps of `near`. */
const FULL = 20.48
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
/** A sample, decoded once. */
interface Ready {
  name: string
  /** A mod can bring another one. */
  file: Uint8Array
  buffer: AudioBuffer
  loopStart: number
  loopEnd: number
}
interface Play {
  parts: Part[]
  /** One for each way. */
  gains: GainNode[]
  chain: boolean
  /** Seconds from one sample of a chain into the next. */
  crossing: number
  /** What the gains are set to. */
  loud: number
  ways: Ways
  fadesUntil: number
}

export class Mixer implements Output {
  readonly context = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' })
  next: (voice: Voice) => boolean = () => false
  done: (voice: Voice) => void = () => {}
  level: (voice: Voice) => number = () => 0
  private readonly files: Files
  private readonly plays = new Map<Voice, Play>()
  private readonly samples = new Map<string, Ready>()
  /** Where the ways of a voice lead: with a side or circling, mono or stereo. */
  private readonly mono: AudioNode[]
  private readonly around: AudioNode[]
  private readonly stereo: AudioNode[]
  private readonly aroundStereo: AudioNode[]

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
    const filters = [FROM_LEFT, FROM_RIGHT].map((both, side) =>
      both.map((filter, ear) => {
        const node = into(ear, this.filter(filter))
        sides.connect(node, side)
        return node
      })
    )
    this.stereo = [sides]
    this.aroundStereo = [context.destination]
    this.around = [...this.mono, filters[LEFT]![LEFT]!, filters[RIGHT]![RIGHT]!]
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
        // Later if the page stood still
        const start = Math.max(last.end - play.crossing, time)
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
    const buffer = this.sample(voice)?.buffer
    if (!buffer) return false
    const second = 2 * buffer.numberOfChannels * buffer.sampleRate
    const [mono, stereo] = voice.turning
      ? [this.around, this.aroundStereo]
      : [this.mono, this.stereo]
    const targets = buffer.numberOfChannels === 2 ? stereo : mono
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
      ways: STEREO,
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

  /** Sound needs a click or key first, and stops with the game while the player does something else. */
  settle(): void {
    settle(this.context, !this.paused)
  }

  /** Plays the sample of a voice from `start` on, louder and louder for `swells` seconds. */
  private begin(voice: Voice, play: Play, start: number, swells: number): boolean {
    const sample = this.sample(voice)
    if (!sample) return false
    const { context } = this
    const loop = (voice.flags & FLAG.loop) !== 0
    const { buffer, loopStart, loopEnd } = sample
    const source = new AudioBufferSourceNode(context, { buffer, loop, loopStart, loopEnd })
    const swell = new GainNode(context, { gain: swells ? 0 : 1 })
    if (swells) swell.gain.setValueAtTime(0, start).linearRampToValueAtTime(1, start + swells)
    source.connect(swell)
    for (const gain of play.gains) swell.connect(gain)
    source.start(start)
    play.parts.push({ source, swell, start, end: loop ? Infinity : start + buffer.duration })
    return true
  }

  /** Gives the gains of a voice its loudness and place, if they have changed. */
  private set(voice: Voice, play: Play, smooth: number): void {
    const ways = play.gains.length === 1 ? STEREO : waysOf(voice)
    // `AROUND` has the distance already
    const distance = voice.turning && ways !== STEREO ? 1 : distanceOf(voice)
    const loud = (this.level(voice) / 127) * distance
    if (loud === play.loud && ways === play.ways) return
    play.loud = loud
    play.ways = ways
    const time = this.context.currentTime
    for (let i = 0; i < play.gains.length; i++) {
      const { gain } = play.gains[i]!
      const value = loud * (ways[i] ?? 0)
      if (smooth) gain.setTargetAtTime(value, time, smooth)
      else gain.setValueAtTime(value, time)
    }
  }

  /** Lets go of samples whose files are gone. */
  forget(): void {
    for (const [key, { name, file }] of this.samples)
      if (this.files.read(name) !== file) this.samples.delete(key)
  }

  /** Nothing if it is not loaded. */
  private sample({ sample, fights }: Voice): Ready | undefined {
    const name = fights ? 'sound/popfightnew.sdt' : `sound/effects/${sample}`
    const key = fights ? `fight ${sample}` : name
    const file = this.files.read(name)
    const known = this.samples.get(key)
    if (!file || file === known?.file) return known
    const one = fights ? fromBank(file, sample) : file
    if (!one) return undefined
    const { loopStart, loopEnd, rate } = describe(one)
    const buffer = toBuffer(one)
    const ready = { name, file, buffer, loopStart: loopStart / rate, loopEnd: loopEnd / rate }
    this.samples.set(key, ready)
    return ready
  }

  /** A filter of the room as the original had it, so not made louder or quieter. */
  private filter(numbers: readonly number[]): AudioNode {
    const buffer = new AudioBuffer({ length: numbers.length, sampleRate: RATE })
    buffer.copyToChannel(Float32Array.from(numbers), 0)
    return new ConvolverNode(this.context, { buffer, disableNormalization: true, ...MONO })
  }
}

/** How loud a voice is by its distance. */
function distanceOf({ flags, near, turning, across, ahead }: Voice): number {
  if (turning) return Math.min(1, 1 / Math.hypot(across, ahead))
  return flags & (FLAG.everywhere | FLAG.layer) ? 1 : Math.min(1, FULL / (127 - near))
}

function waysOf({ side, turning, across, ahead }: Voice): Ways {
  if (turning) {
    for (const [x, z, ways] of AROUND) if (x === across && z === ahead) return ways
  }
  let i = SIDES.length - 1
  while (SIDES[i]![0] > side) i--
  return SIDES[i]![1]
}

const MONO = { channelCount: 1, channelCountMode: 'explicit' } as const

export function toBuffer(file: Uint8Array): AudioBuffer {
  const { channels, length, rate } = describe(file)
  const buffer = new AudioBuffer({ numberOfChannels: channels, length, sampleRate: rate })
  for (let i = 0; i < channels; i++) buffer.copyToChannel(decode(file, i), i)
  return buffer
}

/** It is also heard while another window is in front, if some of the page is still seen. */
let behind = false
export const playBehind = (wanted: boolean): void => void (behind = wanted)

/** No other window is in front. Told by events, for `hasFocus` can be late, and wrong on a phone. */
let front = true
export const isInFront = (now: boolean): void => void (front = now)

export function settle(context: AudioContext, wanted: boolean): void {
  // Without a click so far it refuses, and is asked again with the first one
  const heard = !document.hidden && (behind || front)
  const change = wanted && heard ? context.resume() : context.suspend()
  change.catch(() => {})
}

function silence({ source, swell }: Part): void {
  source.stop()
  source.disconnect()
  swell.disconnect()
}
