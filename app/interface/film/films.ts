/** Films over the whole window, as the original's player (0057a9a0) shows them. */
import type { Game } from '../../../bridge/game.ts'
import { isHeard, onFront } from '../../front.ts'
import { arrived } from '../../late.ts'
import type { FilmPicture } from './tqi.ts'
import type { Answer, Order } from './worker.ts'

/**
 * The films that the original plays: its logo, the story, the end, one after each lost mission of the
 * campaign, and Coming Soon.
 */
export type FilmName = 'blogo' | 'p3intro1' | 'outro' | 'pop3mask' | 'trailer'

export interface Films {
  /**
   * Shows a film over everything, until it ends or somebody presses a key or button. It never fails:
   * a film that cannot be shown is left out. The original's program stands still meanwhile, so
   * the main loop must wait too, as long as `playing` is true.
   */
  play(name: FilmName): Promise<void>
  /** Also true from the moment on when the engine asks for a film with `play_video`. */
  readonly playing: boolean
  /** Its files are still on their way. */
  readonly loads: boolean
  /** Nothing moves, because the next picture does not come. */
  readonly waits: boolean
}

/** How it goes with the film that runs. */
type News = { -readonly [Name in 'loads' | 'waits']: Films[Name] }

const WORKER = new URL('./worker.ts', import.meta.url)

/** Of the pictures and of the sound, for a second. */
const [PICTURES, RATE] = [25, 22050]
/** Seconds from the first picture to the sound. */
const SILENCE = 0x2000 / RATE
/** Begins when so many pictures are there. */
const ENOUGH = 10
/** A film that has nothing to show for so many seconds is over. */
const PATIENCE = 10
/** After so many seconds without a new picture something else should move. */
const LATE = 0.7
/** The story is black for its first 11 seconds. After so many milliseconds the page says how to go on. */
const INTRO: FilmName = 'p3intro1'
const TELLS = 1000
/** A picture with a brighter colour than this can be seen, of 255. */
const DARK = 24
/** The film goes on so many seconds after its next sound has come at last. */
const SOON = 0.1
/** A slow page counts as standing still, in seconds. */
const LONGEST = 0.1
/** The browser may refuse sound before the first click. After so many seconds the film begins without. */
const SOUND_WAIT = 0.5
/**
 * What a player does while the film runs. None of it reaches the game. What comes up does: the game
 * may know that it is down, and else does not care.
 */
const INPUT = [
  'keydown',
  'pointerdown',
  'mousedown',
  'click',
  'dblclick',
  'contextmenu',
  'wheel',
  'touchstart',
]

const STYLE = {
  film: 'position: fixed; inset: 0; z-index: 100; background: #000; cursor: none; touch-action: none',
  // As wide as 640 x 480 fits into the window. The height comes from the picture
  canvas: 'position: absolute; inset: 0; margin: auto; width: min(100vw, 400vh / 3); height: auto',
  // Where #message of start.css is, which covers it if there is something to say
  hint: 'position: absolute; inset: auto 0 14%; margin: auto; opacity: 0; transition: opacity 0.6s',
}

/**
 * `filesOf` gives the addresses of a film's files, which together are the film. `skips` says that one
 * is better left out. `hintOf` makes the words that say how to skip one.
 */
export function createFilms(
  game: Game,
  filesOf: (name: string) => Promise<string[]>,
  skips: (name: string) => boolean = () => false,
  hintOf?: () => HTMLElement
): Films {
  const news: News = { loads: false, waits: false }
  let playing = 0
  let last = Promise.resolve()

  /** The film is worth more than the words. */
  function hint() {
    try {
      return hintOf?.()
    } catch (error) {
      game.complain(error, 'words over a film')
      return undefined
    }
  }
  function play(name: string): Promise<void> {
    if (skips(name)) return last
    playing++
    game.events.tell('stop_music')
    last = last
      .then(() => show(filesOf(name), news, name === INTRO ? hint() : undefined))
      .catch((error: unknown) => game.complain(error, `film ${name}`))
      .finally(() => playing--)
    return last
  }

  game.events.on('play_video', file => {
    // Its name is a text in memory, such as FMV\\outro.tgq
    const text = new Uint8Array(game.engine.memory.buffer, file)
    const name = String.fromCharCode(...text.subarray(0, text.indexOf(0)))
    void play(name.toLowerCase().replace(/^.*\\|\.tgq$/g, ''))
  })
  return {
    play,
    get playing() {
      return playing > 0
    },
    get loads() {
      return news.loads
    },
    get waits() {
      return news.waits
    },
  }
}

/** Plays a film to its end, or until somebody has enough. */
async function show(files: Promise<string[]>, news: News, hint?: HTMLElement): Promise<void> {
  news.loads = news.waits = true
  const film = document.createElement('div')
  film.style.cssText = STYLE.film
  if (hint) {
    hint.style.cssText += STYLE.hint
    film.append(hint)
  }
  document.body.append(film)
  const light = (opacity: string) => hint && (hint.style.opacity = opacity)
  const tells = setTimeout(light, TELLS, '1')
  const seen = () => {
    clearTimeout(tells)
    light('0')
  }
  const ended = Promise.withResolvers<void>()
  const forget = listen(ended.resolve)
  let context: AudioContext | undefined
  let worker: Worker | undefined
  let run: Run | undefined
  const settle = () => {
    const change = document.hidden ? context?.suspend() : context?.resume()
    change?.catch(() => {})
    // Behind another window the original's film goes on without a sound
    if (run) run.volume.gain.value = Number(isHeard())
  }
  const forgetFront = onFront(settle)
  try {
    context = new AudioContext({ sampleRate: RATE })
    files.catch(ended.reject)
    // A key ends also that
    if (await Promise.race([arrived(WORKER.href), ended.promise.then(() => true)])) return
    worker = new Worker(WORKER, { type: 'module' })
    worker.addEventListener('error', ({ message }) => ended.reject(new Error(message)))
    run = new Run(film, context, worker, ended, news, seen)
    settle()
    files.then(run.load, ended.reject)
    await ended.promise
  } finally {
    if (run) run.over = true
    clearTimeout(tells)
    news.loads = news.waits = false
    forget()
    forgetFront()
    worker?.terminate()
    context?.close().catch(() => {})
    film.remove()
  }
}

/**
 * Keeps all input from the game and calls `press` for a new key or button. The result ends that. If
 * such a press ended the film, what still belongs to it does not reach the game either.
 */
function listen(press: () => void): () => void {
  let pressed = false
  let over = false
  const hear = (event: Event) => {
    const { type } = event
    const { repeat, buttons } = event as KeyboardEvent & MouseEvent
    const begins =
      type === 'pointerdown' ||
      (type === 'keydown' && !repeat) ||
      // While one mouse button is held there is no pointerdown for another one
      (type === 'mousedown' && (buttons & (buttons - 1)) !== 0)
    if (over && (begins || type === 'wheel')) return stop()
    event.stopImmediatePropagation()
    if (type === 'contextmenu') event.preventDefault()
    if (!begins) return
    pressed = true
    press()
  }
  const stop = () => INPUT.forEach(name => removeEventListener(name, hear, true))
  INPUT.forEach(name => addEventListener(name, hear, true))
  return () => {
    over = true
    if (!pressed) stop()
  }
}

/** Shows the pictures at their time. The sound is the clock. */
class Run {
  over = false
  readonly volume: GainNode
  private readonly canvas = document.createElement('canvas')
  /** Called with the first picture that is not dark. Then undefined. */
  private seen: (() => void) | undefined
  private readonly paper: CanvasRenderingContext2D
  private readonly context: AudioContext
  private readonly worker: Worker
  private readonly ended: PromiseWithResolvers<void>
  private readonly news: News

  private readonly pictures: { picture: FilmPicture; number: number }[] = []
  /** How many there are, once the worker has come to the end. */
  private count = Infinity
  private readonly sounds: Float32Array<ArrayBuffer>[][] = []
  /** Seconds of sound that have been handed over, or that nobody could hear. */
  private heard = 0

  /** Of the film, in seconds. 0 is the begin of the sound. */
  private time = -SILENCE
  private started = false
  /** Where the clock of the sound was at 0. Undefined: the browser gives no sound yet. */
  private start: number | undefined
  private waited = 0
  private before = performance.now()

  constructor(
    film: HTMLElement,
    context: AudioContext,
    worker: Worker,
    ended: PromiseWithResolvers<void>,
    news: News,
    seen: () => void
  ) {
    this.seen = seen
    this.canvas.style.cssText = STYLE.canvas
    // Under the words
    film.prepend(this.canvas)
    this.paper = this.canvas.getContext('2d', { alpha: false })!
    this.context = context
    this.volume = new GainNode(context)
    this.volume.connect(context.destination)
    this.worker = worker
    this.ended = ended
    this.news = news
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => this.take(data))
    requestAnimationFrame(this.loop)
  }

  private take(answer: Answer): void {
    if ('picture' in answer) this.pictures.push(answer)
    else if ('sound' in answer) this.sounds.push(answer.sound)
    else if ('pictures' in answer) this.count = answer.pictures
    else if ('loaded' in answer) this.news.loads = false
    else this.ended.reject(new Error(answer.problem))
  }

  load = (files: string[]): void => {
    if (!this.over) this.order({ files })
  }

  private readonly loop = (now: number): void => {
    if (this.over) return
    requestAnimationFrame(this.loop)
    try {
      this.step(Math.min((now - this.before) / 1000, LONGEST))
    } catch (error) {
      this.ended.reject(error)
    }
    this.before = now
  }

  /** Once per picture of the display, `passed` seconds after the last one. */
  private step(passed: number): void {
    const { context, pictures, count } = this
    if (this.started) this.move(passed)
    else {
      this.waited += passed
      const enough = pictures.length >= ENOUGH || count < Infinity
      if (enough && (context.state === 'running' || this.waited > SOUND_WAIT)) {
        this.started = true
        this.waited = 0
      }
    }
    // The original is one picture ahead of its sound. The first picture is there at once
    const due = Math.max(0, Math.floor(this.time * PICTURES) + 1)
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
    this.news.waits = this.waited > LATE || !this.canvas.style.aspectRatio
    if (due >= count || this.waited > PATIENCE) this.ended.resolve()
  }

  /** Moves the clock on and hands over the sound that has come. */
  private move(passed: number): void {
    const { context, sounds } = this
    const complete = this.count < Infinity
    if (this.start === undefined) {
      if (this.pictures.length || complete) this.time += passed
      while (sounds.length && this.heard < this.time) {
        this.heard += sounds.shift()![0]!.length / RATE
      }
      // It may come late. The sound joins in then
      if (context.state !== 'running') return
      this.start = context.currentTime - this.time
    }
    for (const sides of sounds.splice(0)) {
      const { length } = sides[0]!
      const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: RATE })
      sides.forEach((samples, side) => buffer.copyToChannel(samples, side))
      const source = new AudioBufferSourceNode(context, { buffer })
      source.connect(this.volume)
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
      // The original shows each line of the trailer, the only film with so few, twice
      canvas.style.aspectRatio = `640 / ${height > 240 ? height : 2 * height}`
    }
    paper.putImageData(new ImageData(pixels, width, height), 0, 0)
    if (!this.seen || !isSeen(pixels)) return
    this.seen()
    this.seen = undefined
  }

  private order(order: Order): void {
    this.worker.postMessage(order, 'old' in order && order.old ? [order.old.buffer] : [])
  }
}

/** Not each pixel: only what fills some place counts. */
function isSeen(pixels: FilmPicture['pixels']): boolean {
  for (let i = 0; i < pixels.length; i += 64)
    if (Math.max(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!) > DARK) return true
  return false
}
