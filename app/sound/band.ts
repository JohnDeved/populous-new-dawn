/**
 * Plays the music with Web Audio: the drone, decoded a little ahead and again in each round, and
 * the drums, part after part without a gap.
 */
import type { Game } from '../../bridge/game.ts'
import type { Files } from '../parts.ts'
import { FRAME, Layer2 } from './layer2.ts'
import { RATE, settle, toBuffer } from './mixer.ts'
import type { Player } from './music.ts'
import { countOf, fromBank, HEADER } from './samples.ts'

/** Seconds of the drone in the beginning and of all in the end. */
const FADE = 0x25800 / (4 * RATE)
/** Size of a piece of the drone in frames, about a second, and how many go round. */
const [FRAMES, PIECES] = [20, 3]
/** Drums are made ready so long before they are heard, in seconds. */
const AHEAD = 0.3
/** What comes too late, because the page stood still, starts after so many seconds. */
const SOON = 0.05
const HALF_WINDOW = 257

export class Band implements Player {
  readonly context = new AudioContext({ sampleRate: RATE })
  next: (parts: number) => number = () => 1
  done: () => void = () => {}
  private readonly game: Game
  private readonly files: Files
  private readonly volume = new GainNode(this.context)
  /** Everything that plays now goes through here. Undefined: silence. */
  private out: GainNode | undefined
  private fadesUntil = Infinity
  private paused = false

  private drone: Layer2 | undefined
  private droneEnd = 0
  private droneOut!: GainNode
  /** Used again and again, so that a long drone needs little memory. */
  private readonly pieces = Array.from(
    { length: PIECES },
    () => new AudioBuffer({ numberOfChannels: 2, length: FRAMES * FRAME, sampleRate: RATE })
  )
  private piece = 0
  private frames = 0
  private readonly left = new Float32Array(FRAMES * FRAME)
  private readonly right = new Float32Array(FRAMES * FRAME)

  private bank: Uint8Array | undefined
  private parts: AudioBuffer[] = []
  private drumsEnd = 0

  constructor(game: Game, files: Files) {
    this.game = game
    this.files = files
    this.volume.connect(this.context.destination)
  }

  start(drone: number, drums?: number): void {
    const { context } = this
    const out = (this.out = new GainNode(context))
    out.connect(this.volume)
    this.fadesUntil = Infinity
    this.bank = this.drone = undefined
    const packs = [`drone ${drone}`, ...(drums === undefined ? [] : [`drums ${drums}`])]
    const begin = () => {
      // It may have been stopped, and another one started
      if (this.out !== out) return
      const file = this.files.read(`sound/drones/${drone}`)!
      const window = this.game.engine.address('mpeg_window')
      this.drone = new Layer2(
        file.subarray(HEADER),
        new Int32Array(this.game.engine.memory.buffer, window, HALF_WINDOW)
      )
      this.bank = drums === undefined ? undefined : this.files.read(`sound/popdrum${drums}22.sdt`)
      this.parts = []
      this.frames = 0
      this.droneEnd = this.drumsEnd = context.currentTime + AHEAD
      this.droneOut = new GainNode(context, { gain: 0 })
      this.droneOut.connect(out)
      this.droneOut.gain
        .setValueAtTime(0, this.droneEnd)
        .linearRampToValueAtTime(1, this.droneEnd + FADE)
    }
    this.files.later(...packs).then(begin, error => this.game.complain(error, 'music'))
  }

  /** Once per picture. */
  step(): void {
    const { context, volume, out } = this
    volume.gain.value = this.game.globals.music_volume / 127
    if (!out) return
    const time = context.currentTime
    if (this.fadesUntil <= time) {
      out.disconnect()
      this.out = undefined
      return this.done()
    }
    this.playDrone(time)
    if (!this.bank || this.drumsEnd - AHEAD > time) return
    const buffer = this.part(this.next(countOf(this.bank)))
    this.drumsEnd = this.play(buffer, out, this.drumsEnd)
  }

  /** Decodes a frame per picture, more only when it gets late. */
  private playDrone(time: number): void {
    const { drone, left, right } = this
    if (!drone || this.droneEnd - (PIECES - 1) * this.pieces[0]!.duration > time) return
    do drone.frame(left, right, this.frames++ * FRAME)
    while (this.frames < FRAMES && this.droneEnd - AHEAD < time)
    if (this.frames < FRAMES) return
    this.frames = 0
    const piece = this.pieces[this.piece++ % PIECES]!
    piece.copyToChannel(left, 0)
    piece.copyToChannel(right, 1)
    this.droneEnd = this.play(piece, this.droneOut, this.droneEnd)
  }

  /** Plays it when the part before ends. Returns when it ends itself. */
  private play(buffer: AudioBuffer, out: AudioNode, end: number): number {
    const { currentTime } = this.context
    const start = end < currentTime ? currentTime + SOON : end
    const source = new AudioBufferSourceNode(this.context, { buffer })
    source.connect(out)
    source.start(start)
    return start + buffer.duration
  }

  private part(number: number): AudioBuffer {
    return (this.parts[number] ??= toBuffer(fromBank(this.bank!, number)!))
  }

  fade(): void {
    if (!this.out || this.fadesUntil < Infinity) return
    const time = this.context.currentTime
    this.fadesUntil = time + FADE
    this.out.gain.setValueAtTime(1, time).linearRampToValueAtTime(0, this.fadesUntil)
  }

  pause(): void {
    this.paused = true
    this.settle()
  }
  resume(): void {
    this.paused = false
    this.settle()
  }
  settle(): void {
    settle(this.context, !this.paused)
  }
}
