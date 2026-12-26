/** Films over the whole window, as the original's player (0057a9a0) shows them. */
import type { Game } from '../../../game/game.ts'
import type { FilmPicture } from './tqi.ts'
import type { Answer, Order } from './worker.ts'

/** The films that the original plays: its logo, the story, the end and "Coming Soon". */
export type FilmName = 'blogo' | 'p3intro1' | 'outro' | 'trailer'

export interface Films {
  /**
   * Shows a film over everything, until it ends or somebody presses a key or button. It never fails:
   * a film that cannot be shown is left out. The original's program stands still meanwhile, so
   * the main loop must wait too, as long as `playing` is true.
   */
  play(name: FilmName): Promise<void>
  /** Also true from the moment on when the rules ask for a film with `play_video`. */
  readonly playing: boolean
}

/** Of the pictures and of the sound, for a second. */
const [PICTURES, RATE] = [25, 22050]
/** Seconds from the first picture to the sound, and how much later than its sound a picture comes. */
const [SILENCE, LATE] = [0x2000 / RATE, 0.71 / PICTURES]
/** Begins when so many pictures are there. */
const ENOUGH = 10
/** A film that has nothing to show for so many seconds is over. */
const PATIENCE = 10
/** The film goes on so many seconds after its next sound has come at last. */
const SOON = 0.1
/** A slow page counts as standing still, in seconds. */
const LONGEST = 0.1
/** The browser may refuse sound before the first click. After so many seconds the film begins without. */
const SOUND_WAIT = 0.5
/** What a player does while the film runs. None of it reaches the game. */
const INPUT = [
  'keydown',
  'keyup',
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'contextmenu',
  'wheel',
  'touchstart',
  'touchend',
]

const STYLE = {
  film: 'position: fixed; inset: 0; z-index: 100; background: #000; cursor: none; touch-action: none',
  // As wide as 640 x 480 fits into the window. The height comes from the picture
  canvas: 'position: absolute; inset: 0; margin: auto; width: min(100vw, 400vh / 3); height: auto',
}

/** `packs` is the address of the folder with the packed files. */
export function createFilms(game: Game, packs: string): Films {
  let playing = 0
  let last = Promise.resolve()

  async function filesOf(name: string): Promise<string[]> {
    const folder = new URL(packs, document.baseURI)
    const signal = AbortSignal.timeout(PATIENCE * 1000)
    const index = await fetch(new URL('index.json', folder), { cache: 'no-cache', signal })
    const { films }: { films: Record<string, string[]> } = await index.json()
    return films[name]!.map(file => new URL(file, folder).href)
  }

  function play(name: string): Promise<void> {
    playing++
    game.events.tell('stop_music')
    last = last
      .then(() => show(filesOf(name)))
      .catch((error: unknown) => game.complain(error, `film ${name}`))
      .finally(() => playing--)
    return last
  }

  game.events.on('play_video', file => {
    // Its name is a text in memory, such as FMV\\outro.tgq
    const text = new Uint8Array(game.rules.memory.buffer, file)
    const name = String.fromCharCode(...text.subarray(0, text.indexOf(0)))
    void play(name.toLowerCase().replace(/^.*\\|\.tgq$/g, ''))
  })
  return {
    play,
    get playing() {
      return playing > 0
    },
  }
}

/** Plays a film to its end, or until somebody has enough. */
async function show(files: Promise<string[]>): Promise<void> {
  const film = document.createElement('div')
  film.style.cssText = STYLE.film
  document.body.append(film)
  const ended = Promise.withResolvers<void>()
  const forget = listen(ended.resolve)
  let context: AudioContext | undefined
  let worker: Worker | undefined
  let run: Run | undefined
  const settle = () => {
    const change = document.hidden ? context?.suspend() : context?.resume()
    change?.catch(() => {})
  }
  document.addEventListener('visibilitychange', settle)
  try {
    context = new AudioContext({ sampleRate: RATE })
    settle()
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('error', ({ message }) => ended.reject(new Error(message)))
    run = new Run(film, context, worker, ended)
    files.then(run.go, ended.reject)
    await ended.promise
  } finally {
    if (run) run.over = true
    forget()
    document.removeEventListener('visibilitychange', settle)
    worker?.terminate()
    context?.close().catch(() => {})
    film.remove()
  }
}

/**
 * Keeps all input from the game and calls `press` for a new key or button. The result ends that. What
 * still belongs to this last press does not reach the game either.
 */
function listen(press: () => void): () => void {
  let over = false
  const hear = (event: Event) => {
    const pressed =
      event.type === 'pointerdown' || (event.type === 'keydown' && !(event as KeyboardEvent).repeat)
    if (over && pressed) return stop()
    event.stopImmediatePropagation()
    if (event.type === 'contextmenu') event.preventDefault()
    if (pressed) press()
  }
  const stop = () => INPUT.forEach(name => removeEventListener(name, hear, true))
  INPUT.forEach(name => addEventListener(name, hear, true))
  return () => (over = true)
}

/** Shows the pictures at their time. The sound is the clock. */
class Run {
  over = false
  private readonly canvas = document.createElement('canvas')
  private readonly paper: CanvasRenderingContext2D
  private readonly context: AudioContext
  private readonly worker: Worker
  private readonly ended: PromiseWithResolvers<void>

  private readonly pictures: { picture: FilmPicture; number: number }[] = []
  /** How many there are, once the worker has come to the end. */
  private count = Infinity
  private readonly sounds: Float32Array<ArrayBuffer>[][] = []
  /** Seconds of sound that have been handed over. */
  private heard = 0

  /** Of the film, in seconds. 0 is the begin of the sound. */
  private time = -SILENCE
  private started = false
  /** Where the clock of the sound was at 0. Undefined: the browser refuses sound. */
  private start: number | undefined
  private waited = 0
  private before = 0

  constructor(
    film: HTMLElement,
    context: AudioContext,
    worker: Worker,
    ended: PromiseWithResolvers<void>
  ) {
    this.canvas.style.cssText = STYLE.canvas
    film.append(this.canvas)
    this.paper = this.canvas.getContext('2d', { alpha: false })!
    this.context = context
    this.worker = worker
    this.ended = ended
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => this.take(data))
  }

  private take(answer: Answer): void {
    if ('picture' in answer) this.pictures.push(answer)
    else if ('sound' in answer) this.sounds.push(answer.sound)
    else if ('pictures' in answer) this.count = answer.pictures
    else this.ended.reject(new Error(answer.problem))
  }

  go = (files: string[]): void => {
    if (this.over) return
    this.order({ files })
    this.before = performance.now()
    const step = (now: number) => {
      if (this.over) return
      requestAnimationFrame(step)
      try {
        this.step(Math.min((now - this.before) / 1000, LONGEST))
      } catch (error) {
        this.ended.reject(error)
      }
      this.before = now
    }
    requestAnimationFrame(step)
  }

  /** Once per picture of the display, `passed` seconds after the last one. */
  private step(passed: number): void {
    const { context, pictures, count } = this
    if (this.started) this.move(passed)
    else {
      this.waited += passed
      const sounds = context.state === 'running'
      const complete = pictures.length >= ENOUGH || count < Infinity
      if (complete && (sounds || this.waited > SOUND_WAIT)) {
        this.started = true
        this.waited = 0
        if (sounds) this.start = context.currentTime + SILENCE
      }
    }
    // The first picture is there at once
    const due = Math.max(0, Math.floor((this.time - LATE) * PICTURES))
    let next: (typeof pictures)[number] | undefined
    while (pictures.length && pictures[0]!.number <= due) {
      if (next) this.order({ due, old: next.picture.pixels })
      next = pictures.shift()
    }
    if (next) {
      this.waited = 0
      this.paint(next.picture)
      this.order({ due, old: next.picture.pixels })
    } else {
      if (this.started) this.waited += passed
      if (!pictures.length) this.order({ due, old: undefined })
    }
    if (due >= count || this.waited > PATIENCE) this.ended.resolve()
  }

  /** Moves the clock on and hands over the sound that has come. */
  private move(passed: number): void {
    const { context, sounds } = this
    const complete = this.count < Infinity
    if (this.start === undefined) {
      if (this.pictures.length || complete) this.time += passed
      sounds.length = 0
      return
    }
    for (const sides of sounds.splice(0)) {
      const { length } = sides[0]!
      const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: RATE })
      sides.forEach((samples, side) => buffer.copyToChannel(samples, side))
      const source = new AudioBufferSourceNode(context, { buffer })
      source.connect(context.destination)
      // After a break of the connection picture and sound go on together
      const late = context.currentTime - (this.start + this.heard)
      if (late > 0) this.start += late + SOON
      source.start(this.start + this.heard)
      this.heard += length / RATE
    }
    // What the player hears now left the clock a moment ago. Safari does not know how long
    const time = context.currentTime - (context.outputLatency || 0) - this.start
    this.time = complete ? time : Math.min(time, this.heard)
  }

  private paint({ width, height, pixels }: FilmPicture): void {
    const { canvas, paper } = this
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      // A pixel is as wide as two of the original's screen, and in the low trailer also as high
      canvas.style.aspectRatio = `640 / ${height > 240 ? height : 2 * height}`
    }
    paper.putImageData(new ImageData(pixels, width, height), 0, 0)
  }

  private order(order: Order): void {
    this.worker.postMessage(order, 'old' in order && order.old ? [order.old.buffer] : [])
  }
}
