/**
 * What one player has seen of a match, once more: the same orders, at the same moments as they have come to his page, see
 * match-track.ts. It is a game of its own beside the real one, and it is wrong where his page was wrong.
 */
import type { Game } from './game.ts'
import { GAP, Match } from './match.ts'
import type { Frames } from './match-frames.ts'
import type { MatchPlan } from './match-start.ts'
import {
  BETTER,
  CLOSED,
  CUT,
  type Event,
  GIVEN,
  JUMP,
  NEWS,
  OTHER,
  type Part,
  readPart,
  TRIP,
  TURN,
} from './match-track.ts'

/** Ticks after a turn, as on any page, and milliseconds of a turn. */
const [TICKS, TURN_TIME] = [2, 1000 / 12]
/** How far he is ahead of the closed turns is the middle of so many turns before and after. It is kept for a few. */
const [AROUND, STAYS] = [360, 120]
/** More than so many milliseconds back: not by playing on. */
const BACK = 500
/** At the beginning of a part nobody knows who was still gliding to his place, and which orders were on their way. */
const BEFORE = 3000
/** So many turns a page can be ahead of the last closed one, and a bit more. */
const AHEAD = 60

/** `[turn, seat, ...15 bytes]` */
type Order = readonly number[]
/** From one load of his page to the next: which parts are of it, and when each turn came on his screen. */
interface Page {
  first: number
  end: number
  turns: (readonly [at: number, turn: number])[]
  /** When turn 0 would have been on his screen, by where he was in the match. */
  starts: Map<number, number>
}

export class Again {
  readonly match: Match
  readonly pages: readonly Page[]
  private readonly game: Game
  private readonly parts: readonly Part[]
  /** When the track of a part ends, if the next one does not go on there: it is lost, or his page was gone. */
  private readonly ends: readonly number[]
  private readonly frames: Pick<Frames, 'before'>
  /** All orders as they came to the server, and how many of them he has. */
  private readonly orders: readonly Order[]
  private known = 0
  /** His own ones that he has not given yet, by the turn that he wanted. One that is not there was lost. */
  private readonly own = new Map<number, Uint8Array[]>()
  /** The part that is played, how many of its events are over, and the time of the last one and of the last turn. */
  private part = 0
  private done = 0
  private time = 0
  private turnAt = 0
  private isCut = false

  /**
   * `orders` in the order in which they came. `texts`: the parts of his track, one for each minute. `turns`: so
   * many the match had. `frames`: those of the
   * same match, to begin in the middle of it, or only its start.
   */
  constructor(
    game: Game,
    plan: MatchPlan,
    orders: readonly Order[],
    texts: readonly string[],
    turns: number,
    frames?: Pick<Frames, 'before'>
  ) {
    this.game = game
    this.orders = orders
    this.parts = texts.flatMap(text => {
      const part = readPart(text)
      return part && isWithin(part, turns) ? part : []
    })
    this.ends = this.parts.map((part, i) => endOf(part, this.parts[i + 1]))
    this.pages = pagesOf(this.parts)
    this.match = new Match(game, plan, { send() {}, now: () => this.time })
    this.match.obey()
    if (!frames) this.match.keepFrames()
    this.frames = frames ?? this.match.frames!
    if (this.parts.length) this.begin(0)
  }

  /** From here on each part goes on where the last one ends, if none is lost and his page was not loaded again. */
  private begin(part: number): void {
    const { match, orders } = this
    const { at, turn, closed, known } = this.parts[part]!
    Object.assign(this, { part, done: 0, time: at, turnAt: at, known, isCut: false })
    match.orders.clear()
    this.own.clear()
    for (const [i, [of, seat, ...rest]] of orders.entries()) {
      const packet = Uint8Array.from(rest)
      if (i < known || of! <= closed)
        match.orders.set(of!, [...(match.orders.get(of!) ?? []), { seat: seat!, packet }])
      else if (seat === match.plan.seat) {
        const wanted = new DataView(packet.buffer).getUint32(0, true)
        this.own.set(wanted, [...(this.own.get(wanted) ?? []), packet])
      }
    }
    match.goFrom(this.frames.before(Math.min(turn, closed))!, turn, closed)
  }

  /**
   * To the moment at which the match was so far, with a part of a turn. Calls `turned` after each turn on his screen, and
   * says how much of the last one is over. Nothing: his page or its track was not there, or it takes longer than `most`
   * milliseconds to get there and has to go on later.
   */
  show(turn: number, turned: () => void, most = Infinity): number | undefined {
    const page = this.pages.findLast(({ turns }) => turns[0]![1] <= turn)
    if (!page || turn > this.pages.at(-1)!.turns.at(-1)![1] + GAP) return undefined
    const time = turn * TURN_TIME + startOf(page, turn)
    const partAt = (at: number) => {
      let part = page.end - 1
      while (part > page.first && this.parts[part]!.at > at) part--
      return part
    }
    const part = partAt(time)
    // Nobody knows what he saw then. If he stood still there, it would look like a freeze
    if (time > this.ends[part]! + TURN_TIME) return undefined
    const isNear = part === this.part || part === this.part + 1
    if (this.part < page.first || !isNear || time < this.time - BACK) {
      this.begin(partAt(time - BEFORE))
      turned()
    }
    if (!this.play(part, time, turned, performance.now() + most)) return undefined
    return Math.min(Math.max((time - this.turnAt) / TURN_TIME, 0), 1)
  }

  /** The events until this time, of parts up to this one. False: it is not there at `until`. */
  play(
    last = this.parts.length - 1,
    time = Infinity,
    turned = () => {},
    until = Infinity
  ): boolean {
    for (;;) {
      const { events } = this.parts[this.part]!
      const event = events[this.done]
      if (!event && this.part < last) {
        const { turn, closed, known } = this.parts[this.part + 1]!
        const { match } = this
        const goesOn = turn === match.turn && closed === match.closed && known === this.known
        if (!goesOn) {
          this.begin(this.part + 1)
          turned()
        } else Object.assign(this, { part: this.part + 1, done: 0 })
        continue
      }
      if (!event || event.at > time) return true
      if (performance.now() > until) return false
      this.done++
      this.step(event)
      if (event.kind === TURN || event.kind === BETTER) {
        this.turnAt = event.at
        turned()
      }
    }
  }

  private step({ at, kind, more: [what, first = 0, second = 0] }: Event): void {
    const { match } = this
    this.time = at
    if (kind === CLOSED) this.hear(match.closed + 1, 0)
    else if (kind === TURN || kind === BETTER) this.next(kind === BETTER)
    else if (what === NEWS) this.hear(match.closed + first, second)
    else if (what === TRIP) match.measured(first * 4)
    else if (what === GIVEN) this.give(match.turn + first)
    else if (what === CUT) {
      match.reconnected()
      this.isCut = true
    } else if (what === JUMP) match.tell(true, first)
  }

  private hear(closed: number, count: number): void {
    const { match, orders } = this
    // A new line tells again what was not closed, and only that
    let at = this.isCut ? 0 : this.known
    const isNew = ([turn]: Order) => !this.isCut || turn! > match.closed
    const news: Order[] = []
    for (; news.length < count && at < orders.length; at++)
      if (isNew(orders[at]!)) news.push(orders[at]!)
    this.known = Math.max(at, this.known)
    this.isCut = false
    const message = new Uint8Array(4 + 20 * news.length)
    const view = new DataView(message.buffer)
    view.setUint32(0, closed, true)
    for (const [i, [turn, ...rest]] of news.entries()) {
      view.setUint32(4 + 20 * i, turn!, true)
      message.set(rest, 8 + 20 * i)
    }
    match.hear(message)
  }

  private give(wanted: number): void {
    const packet = this.own.get(wanted)?.shift()
    if (packet) this.match.repeat(packet)
  }

  private next(isBetter: boolean): void {
    const { match, game } = this
    if (!match['told']?.goal) match.tell(isBetter)
    game.tick({ turn: true })
    match.tell(false)
    for (let i = 0; i < TICKS; i++) game.tick()
  }
}

/** The track can have been made by anybody, and a turn that never was would take for ever. */
const isWithin = ({ turn, closed, events }: Part, turns: number): boolean =>
  Math.max(turn, closed) <= turns + AHEAD &&
  events.every(({ kind, more }) => kind !== OTHER || more[0] !== JUMP || more[1]! <= turns + AHEAD)

function endOf({ at, turn, closed, events }: Part, next: Part | undefined): number {
  const end = events.at(-1)?.at ?? at
  for (const { kind, more } of events) {
    if (kind === CLOSED) closed++
    else if (kind !== OTHER) turn++
    else if (more[0] === NEWS) closed += Math.max(more[1]!, 0)
    else if (more[0] === JUMP) turn = more[1]!
  }
  return next && next.turn === turn && next.closed === closed && next.at >= end ? Infinity : end
}

function pagesOf(parts: readonly Part[]): Page[] {
  const pages: Page[] = []
  let last = Infinity
  for (const [i, { at: began, turn: before, events }] of parts.entries()) {
    if (began < last) pages.push({ first: i, end: i, turns: [], starts: new Map() })
    const page = pages.at(-1)!
    page.end = i + 1
    last = began
    let turn = before
    for (const { at, kind, more } of events) {
      last = at
      // The turn after it follows at once
      if (kind === OTHER && more[0] === JUMP) turn = more[1]!
      if (kind === TURN || kind === BETTER) page.turns.push([at, ++turn])
    }
  }
  return pages.filter(({ turns }) => turns.length)
}

/** The middle of some turns, so a freeze does not count. */
function startOf({ turns, starts }: Page, turn: number): number {
  const around = Math.round(turn / STAYS) * STAYS
  let start = starts.get(around)
  if (start === undefined) {
    const near = turns.filter(([, one]) => Math.abs(one - around) <= AROUND)
    const all = (near.length ? near : turns).map(([at, one]) => at - one * TURN_TIME)
    start = all.toSorted((a, b) => a - b)[all.length >> 1]!
    starts.set(around, start)
  }
  return start
}
