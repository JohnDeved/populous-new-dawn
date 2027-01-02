/**
 * When what has come to one player's page, and when each turn came on his screen. With the orders of the match, that is
 * all it takes to play what he has seen once more, with its mistakes: see match-again.ts. It is a byte or two for each
 * event, two kilobytes for a minute, and goes to the records of the server once in a minute.
 *
 * A part begins with the time, the turn on the screen, the last closed turn, and how many orders his page has, so that one
 * can begin with any of them, and a lost one costs only itself. Then each event is a number: the time since the last one, and in its two lowest bits what it is.
 */

/** Milliseconds of a step of the time. */
export const STEP = 4
/** One more turn is closed. Another turn is on the screen, or a better guess and then the turn. Anything else. */
export const [CLOSED, TURN, BETTER, OTHER] = [0, 1, 2, 3] as const
/**
 * What else: news with so many closed turns and orders. The way to the server, in steps. An own order, for the turn that is
 * so much later than the one on the screen. The line
 * is gone. The screen goes to this turn at once, and that is what it takes a better guess for.
 */
export const [NEWS, TRIP, GIVEN, CUT, JUMP] = [0, 1, 2, 3, 4] as const

/** The server takes a text of 1900 letters, and three bytes make four of them. An event has at most a few bytes. */
const LARGEST = 1400

export class Track {
  private readonly now: () => number
  private readonly began: number
  private readonly bytes: number[] = []
  /** Whole parts that nobody has taken. */
  private readonly parts: string[] = []
  /** Time of the last event, in steps. */
  private at = 0
  private isNew = true
  /** The turn on the screen, and the last closed one. */
  private turn = 0
  private closed = 0
  private known = 0
  private hasBetter = false

  constructor(now: () => number) {
    this.now = now
    this.began = now()
  }

  private number(value: number): void {
    let left = Math.max(Math.round(value), 0)
    for (; left > 127; left = Math.floor(left / 128)) this.bytes.push((left % 128) | 128)
    this.bytes.push(left)
  }
  private event(kind: number, ...more: number[]): void {
    if (this.bytes.length >= LARGEST) this.close()
    if (this.isNew)
      for (const one of [this.at, this.turn, this.closed, this.known]) this.number(one)
    this.isNew = false
    const at = Math.max(Math.round((this.now() - this.began) / STEP), this.at)
    this.number(4 * (at - this.at) + kind)
    this.at = at
    for (const one of more) this.number(one)
  }

  /** Something has come from the server: the turns that are closed now, so many new orders, and how many he has by now. */
  news(closed: number, orders: number, known: number): void {
    const more = closed - this.closed
    if (more === 1 && !orders) this.event(CLOSED)
    else this.event(OTHER, NEWS, more, orders)
    this.closed = Math.max(closed, this.closed)
    this.known = known
  }
  trip(ms: number): void {
    this.event(OTHER, TRIP, ms / STEP)
  }
  given(turn: number): void {
    this.event(OTHER, GIVEN, turn - this.turn)
  }
  cut(): void {
    this.event(OTHER, CUT)
  }
  /** A better guess is there, and it has come to this turn. The next turn follows at once. */
  better(turn: number): void {
    if (turn === this.turn) return void (this.hasBetter = true)
    this.event(OTHER, JUMP, turn)
    this.turn = turn
  }
  /** One more turn is on the screen. */
  next(): void {
    this.event(this.hasBetter ? BETTER : TURN)
    this.hasBetter = false
    this.turn++
  }

  private close(): void {
    if (this.isNew) return
    this.isNew = true
    this.parts.push(btoa(String.fromCharCode(...this.bytes.splice(0))))
  }
  /** What is new since the last time, as texts. */
  take(): string[] {
    this.close()
    return this.parts.splice(0)
  }
}

export interface Event {
  /** Milliseconds since the page had the match. */
  at: number
  kind: number
  /** For OTHER: what it is, and its numbers. */
  more: number[]
}
/** One part. */
export interface Part {
  at: number
  turn: number
  closed: number
  known: number
  events: Event[]
}
/** Nothing if it is none: the records have what a page has sent, and that can be anything. */
export function readPart(text: string): Part | undefined {
  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(atob(text), letter => letter.charCodeAt(0))
  } catch {
    return undefined
  }
  let place = 0
  const number = () => {
    let [value, size] = [0, 1]
    for (; place < bytes.length; size *= 128) {
      const byte = bytes[place++]!
      value += (byte & 127) * size
      if (byte < 128) return value
    }
    return Number.NaN
  }
  const [began, turn, closed, known] = [number(), number(), number(), number()]
  if (![began, turn, closed, known].every(Number.isFinite)) return undefined
  let at = began
  const events: Event[] = []
  while (place < bytes.length) {
    const first = number()
    const kind = first % 4
    at += Math.floor(first / 4)
    const what = kind === OTHER ? number() : 0
    const count = kind === OTHER ? [2, 1, 1, 0, 1][what] : 0
    if (count === undefined || !Number.isFinite(at)) return undefined
    const more = kind === OTHER ? [what, ...Array.from({ length: count }, number)] : []
    if (!more.every(Number.isFinite)) return undefined
    events.push({ at: at * STEP, kind, more })
  }
  return { at: began * STEP, turn, closed, known, events }
}
