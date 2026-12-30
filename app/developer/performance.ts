import type { Game } from '../../bridge/game.ts'
import type { Moment, Part } from '../parts.ts'
import { addButton, addCopy, addText, createBox } from './box.ts'
import { Clocks, type Watched } from './clocks.ts'
import { Machine } from './machine.ts'
import { Meter, PICTURES, type Share, type Summary, TICK, TURN } from './meter.ts'
import { Rhythm } from './rhythm.ts'

/** Milliseconds: how often the numbers change, and how far they look back. */
const [EVERY, NOW, LONG] = [250, 1000, 10_000]
/** The objects are counted with every fourth change. */
const COUNTED = 4
/** Pixels of the graph, and of a picture in it. The milliseconds of its height. */
const [WIDTH, HEIGHT, BAR, TALLEST] = [660, 150, 2, 40]
const LINES = [144, 60, 30]
const [PLAIN, INK, SURFACE] = ['#9c9c9c', '#efefef', '#191919']
const COLOURS = [PLAIN, '#338ced', '#e76624']
/** A tap with three fingers: milliseconds, and the pixels that they may slide. */
const [TAP, SLIDE, FINGERS] = [600, 25, 3]
/** CSS pixels. Narrower than this the display begins small. */
const NARROW = 640
/** Letters in the first column of the table. */
const NAMES = 23
/** What the browser remembers. */
const LESS = 'performance less'

const NOTES = `Processor and card work side by side, so the slower one counts.
Turns come 12, ticks 40 times a second. Worst 1 %: one picture in a hundred took longer.`

export interface Watch extends Part {
  readonly meter: Meter
  readonly rhythm: Rhythm
  readonly machine: Machine
  /** Whether the browser tells the time of the card. */
  readonly cardAnswers: boolean | undefined
  /**
   * A picture begins. `now` is the time that the browser gives for it. True if it has to stay
   * empty, to find out how often the screen changes.
   */
  begin(now: number): boolean
  measure(on: boolean): void
}

/**
 * How fast the game runs: F3, `&performance` in the address, or a tap with three fingers. While
 * it is off, nothing is measured.
 */
export function createPerformance(game: Game, parts: Watched): Watch {
  const meter = new Meter()
  const rhythm = new Rhythm(meter)
  /** Asking for the card takes a moment, so only when somebody wants to know. */
  let machine: Machine | undefined
  const clocks = new Clocks(game, parts, meter)
  let measures = false
  document.addEventListener('visibilitychange', () => meter.skip())
  return {
    meter,
    rhythm,
    get machine() {
      return (machine ??= new Machine(game, parts.picture))
    },
    get cardAnswers() {
      return clocks.cardAnswers
    },
    measure(on) {
      if (on === measures) return
      measures = on
      meter.skip()
      if (!on) return clocks.take()
      clocks.put()
      // tools/speed.ts lets the browser draw without waiting for a screen
      if (!new URLSearchParams(location.search).has('free')) rhythm.ask()
    },
    begin(now) {
      if (!measures) return false
      if (rhythm.begin(now)) {
        meter.skip()
        return true
      }
      clocks.renew()
      meter.begin(now)
      return false
    },
    // The last of the parts, so all work is done
    draw({ screen }: Moment) {
      if (!measures) return
      this.machine.look(screen)
      meter.end()
    },
  }
}

/**
 * Gives what shows or hides it. `wish` carries out the player's own, with a key, a tap or the button in
 * the display: it leads back here, by way of the settings.
 */
export function showPerformance(watch: Watch, wish: (on: boolean) => void): (on: boolean) => void {
  const { meter } = watch
  const box = createBox()
  const rates = addText(box)
  const graph = document.createElement('canvas')
  graph.width = WIDTH
  graph.height = HEIGHT
  const pen = graph.getContext('2d')!
  const legend = addText(box)
  legend.innerHTML =
    `<span style="color:${COLOURS[TICK]}">■</span> with a tick  ` +
    `<span style="color:${COLOURS[TURN]}">■</span> with a turn  ` +
    `<span style="color:${PLAIN}">■</span> only drawn`
  legend.before(graph)
  const work = addText(box, 'more')
  const drawn = addText(box, 'more')
  const cost = addText(box, 'more')
  let timer: ReturnType<typeof setInterval> | undefined
  let changes = 0
  /** Milliseconds that the last change of the display took. */
  let own = 0

  function change() {
    if (!meter.count) return
    const start = performance.now()
    if (changes++ % COUNTED === 0) watch.machine.count()
    const summary = meter.summary(meter.recent(LONG), meter.count)
    watch.rhythm.hear(summary)
    rates.textContent = describeRates(summary, meter.now(NOW), meter.screen)
    draw(pen, meter)
    work.textContent = describeWork(summary, watch.cardAnswers)
    drawn.textContent = watch.machine.drawn()
    cost.textContent = `${NOTES}\nThis display: ${own.toFixed(1)} ms, 4 times a second.`
    own = performance.now() - start
  }

  function show(on: boolean) {
    if (on === box.isConnected) return
    watch.measure(on)
    clearInterval(timer)
    if (on) {
      document.body.append(box)
      timer = setInterval(change, EVERY)
    } else {
      box.remove()
    }
  }
  function showLess(less: boolean) {
    remember(LESS, less)
    box.classList.toggle('less', less)
    size.textContent = less ? 'More' : 'Less'
  }

  addCopy(box, () => {
    change()
    const texts = [rates, work, drawn, cost].map(text => text.textContent)
    return [watch.machine.about(), ...texts].join('\n\n')
  })
  addButton(box, 'Speed test', startSpeedTest)
  const size = addButton(box, '', () => showLess(!box.classList.contains('less')))
  addButton(box, 'Close', () => wish(false))
  showLess(remembers(LESS) ?? innerWidth < NARROW)

  // Before the game hears of the key
  addEventListener(
    'keydown',
    event => {
      if (event.code !== 'F3') return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) wish(!box.isConnected)
    },
    { capture: true }
  )
  onThreeFingers(() => wish(!box.isConnected))
  return show
}

/** The test wants a fresh page, so that it finds the same game on every machine. */
function startSpeedTest() {
  const webgl = new URLSearchParams(location.search).has('webgl')
  location.search = webgl ? '?speedtest&webgl' : '?speedtest'
}

const digits = (number: number) => (Number.isFinite(number) ? number.toFixed(1) : '-')

function describeRates(summary: Summary, now: number, screen: number): string {
  const { perSecond, middle, hundredth, worst, missed, pictures } = summary
  const rhythm = screen
    ? `${Math.round(1000 / screen)} per second, ${missed} missed`
    : 'pictures per second not known'
  return [
    `${digits(now)} pictures per second, ${digits(perSecond)} over 10 s`,
    `ms between: middle ${digits(middle)}, worst 1 % ${digits(hundredth)}, worst ${digits(worst)}`,
    `Screen: ${rhythm}, ${pictures} shown`,
  ].join('\n')
}

function describeWork({ sections, work, card }: Summary, cardAnswers?: boolean): string {
  const row = ({ name, average, worst }: Share) =>
    name.padEnd(NAMES) + average.toFixed(2).padStart(8) + digits(worst).padStart(8)
  const none = cardAnswers === false ? 'not offered by this browser' : 'no answer yet'
  return [
    `${'ms per picture (10 s)'.padEnd(NAMES)}${'average'.padStart(8)}${'worst'.padStart(8)}`,
    ...sections.map(row),
    row({ ...work, name: 'Processor, all of this' }),
    card ? row({ ...card, name: 'Graphics card' }) : `Graphics card: ${none}`,
  ].join('\n')
}

/** The time after each of the last pictures, the newest on the right. */
function draw(pen: CanvasRenderingContext2D, meter: Meter): void {
  pen.fillStyle = SURFACE
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  const height = (milliseconds: number) =>
    Math.min(Math.round((milliseconds / TALLEST) * HEIGHT), HEIGHT)
  // The newest picture has no next one yet
  let x = WIDTH - BAR
  for (let number = meter.count - 2; x >= 0 && meter.has(number); number--, x -= BAR) {
    const at = number % PICTURES
    const tall = height(meter.gap[at]!)
    pen.fillStyle = COLOURS[meter.due[at]!]!
    pen.fillRect(x, HEIGHT - tall, BAR, tall)
  }
  pen.font = '20px ui-monospace, monospace'
  for (const rate of LINES) {
    const y = HEIGHT - height(1000 / rate)
    pen.fillStyle = INK
    pen.globalAlpha = 0.5
    pen.fillRect(0, y, WIDTH, 1)
    pen.globalAlpha = 1
    pen.fillText(String(rate), 2, y - 4)
  }
}

function onThreeFingers(act: () => void): void {
  let [start, x, y] = [-Infinity, 0, 0]
  const options = { capture: true, passive: true }
  addEventListener(
    'touchstart',
    ({ touches, timeStamp }) => {
      start = touches.length === FINGERS ? timeStamp : -Infinity
      x = touches[0]!.clientX
      y = touches[0]!.clientY
    },
    options
  )
  addEventListener(
    'touchmove',
    ({ touches: [first] }) => {
      if (Math.hypot(first!.clientX - x, first!.clientY - y) > SLIDE) start = -Infinity
    },
    options
  )
  addEventListener(
    'touchend',
    ({ touches, timeStamp }) => {
      if (touches.length || timeStamp - start > TAP) return
      start = -Infinity
      act()
    },
    options
  )
}

/** Private windows may forbid to keep something. */
function remember(name: string, on: boolean): void {
  try {
    localStorage.setItem(name, String(on))
  } catch {}
}
function remembers(name: string): boolean | undefined {
  try {
    const kept = localStorage.getItem(name)
    return kept === null ? undefined : kept === 'true'
  } catch {
    return undefined
  }
}
