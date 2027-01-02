/**
 * Plays the music with Web Audio: the drone, decoded a little ahead and again in each round, and
 * the drums, part after part without a gap.
 */
import type { Game } from '../../bridge/game.ts'
import type { Files } from '../parts.ts'
import { arrived } from '../late.ts'
import type { Answer, Order } from './drone-worker.ts'
import { RATE, settle, toBuffer } from './mixer.ts'
import type { Player } from './music.ts'
import { countOf, fromBank, HEADER } from './samples.ts'

/** Seconds of the drone in the beginning and of all in the end. */
const FADE = 0x25800 / (4 * RATE)
/** Pieces of the drone, of about a second, that go round. */
const PIECES = 3
/** Drums are made ready so long before they are heard, in seconds. */
const AHEAD = 0.3
/** What comes too late, because the page stood still, starts after so many seconds. */
const SOON = 0.05
const HALF_WINDOW = 257
const WORKER = new URL('./drone-worker.ts', import.meta.url)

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

  /** Decodes all of them. It stays, because its file may not come a second time. */
  private decoder: Worker | undefined
  /** The number of the last one that was started, and its next piece, once that has come. */
  private drone = 0
  private ready: Answer['sides'] | undefined
  private droneEnd = 0
  private droneOut!: GainNode
  /** Nothing of it was played yet. */
  private isSilent = false
  /** Used again and again, so that a long drone needs little memory. */
  private readonly pieces: AudioBuffer[] = []
  private piece = 0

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
    this.bank = this.ready = undefined
    this.drone++
    const packs = [`drone ${drone}`, ...(drums === undefined ? [] : [`drums ${drums}`])]
    const begin = () => {
      // It may have been stopped, and another one started
      if (this.out !== out) return
      const file = this.files.read(`sound/drones/${drone}`)!
      const window = this.game.engine.address('mpeg_window')
      const { buffer } = this.game.engine.memory
      // Copies: with a part of a memory all of it would go to the other thread
      const half = new Int32Array(buffer, window, HALF_WINDOW).slice()
      this.decode(file.slice(HEADER), half).catch(fails)
      this.bank = drums === undefined ? undefined : this.files.read(`sound/popdrum${drums}22.sdt`)
      this.parts = []
      this.droneEnd = this.drumsEnd = context.currentTime + AHEAD
      this.droneOut = new GainNode(context, { gain: 0 })
      this.droneOut.connect(out)
      this.isSilent = true
    }
    const fails = (error: unknown) => this.game.complain(error, 'music')
    this.files.later(...packs).then(begin, fails)
  }

  /** The drums do not wait for it. */
  private async decode(file: Uint8Array<ArrayBuffer>, half: Int32Array<ArrayBuffer>) {
    const { drone } = this
    await arrived(WORKER.href)
    if (drone !== this.drone) return
    this.decoder ??= this.makeDecoder()
    const order: Order = { drone, file, half }
    this.decoder.postMessage(order, [file.buffer, half.buffer])
  }
  private makeDecoder(): Worker {
    const worker = new Worker(WORKER, { type: 'module' })
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
      if (data.drone === this.drone) this.ready = data.sides
    })
    worker.addEventListener('error', ({ message }) => {
      // The next drone tries it with a new one
      worker.terminate()
      this.decoder = undefined
      this.game.complain(new Error(message || 'The drone cannot be decoded'), 'music')
    })
    return worker
  }

  /** Once per picture. */
  step(): void {
    const { context, volume, out } = this
    volume.gain.value = this.game.globals.music_volume / 127
    if (!out) return
    const time = context.currentTime
    if (this.fadesUntil <= time) {
      out.disconnect()
      this.out = this.ready = undefined
      this.drone++
      return this.done()
    }
    this.playDrone(time)
    if (!this.bank || this.drumsEnd - AHEAD > time) return
    const buffer = this.part(this.next(countOf(this.bank)))
    this.drumsEnd = this.play(buffer, out, this.drumsEnd)
  }

  /** Plays the next piece if it is there and there is room, and asks for the one behind it. */
  private playDrone(time: number): void {
    const { ready, pieces } = this
    if (!ready) return
    const [{ length }] = ready
    const at = this.piece % PIECES
    const piece = (pieces[at] ??= new AudioBuffer({
      numberOfChannels: 2,
      length,
      sampleRate: RATE,
    }))
    if (this.droneEnd - (PIECES - 1) * piece.duration > time) return
    ready.forEach((side, channel) => piece.copyToChannel(side, channel))
    if (this.isSilent) {
      this.isSilent = false
      // The first piece can come late, and it comes in from silence then too
      const start = Math.max(this.droneEnd, time + SOON)
      this.droneOut.gain.setValueAtTime(0, start).linearRampToValueAtTime(1, start + FADE)
    }
    this.piece++
    this.droneEnd = this.play(piece, this.droneOut, this.droneEnd)
    this.ready = undefined
    this.decoder?.postMessage('next' satisfies Order, [])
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
