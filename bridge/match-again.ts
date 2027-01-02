/**
 * What one player has seen of a match, once more: the same orders, at the same moments as they have come to his page, see
 * match-track.ts. It is a game of its own beside the real one, and it is wrong where his page was wrong.
 */
import type { Game } from './game.ts'
import { Match } from './match.ts'
import type { MatchPlan } from './match-start.ts'
import {
  BETTER,
  CLOSED,
  CUT,
  type Event,
  GIVEN,
  JUMP,
  NEWS,
  readPart,
  TRIP,
  TURN,
} from './match-track.ts'

/** Ticks after a turn, as on any page. */
const TICKS = 2

/** `[turn, seat, ...15 bytes]` */
type Order = readonly number[]

export class Again {
  readonly match: Match
  private readonly game: Game
  private readonly events: Event[] = []
  /** All orders as they came to the server, and how many of them he has. */
  private readonly orders: readonly Order[]
  private known = 0
  /** His own ones that he has not given yet, by the turn that he wanted. One that is not there was lost. */
  private readonly own = new Map<number, Uint8Array[]>()
  /** How many events are over, and the time of the last one. */
  private done = 0
  private time = 0
  private isCut = false
  /** When each turn came on his screen: time and turn. */
  readonly turns: readonly (readonly [at: number, turn: number])[]

  /** `orders` in the order in which they came. `parts` of his track, one for each minute. */
  constructor(game: Game, plan: MatchPlan, orders: readonly Order[], parts: readonly string[]) {
    this.game = game
    this.orders = orders
    for (const [, seat, ...rest] of orders) {
      if (seat !== plan.seat) continue
      const packet = Uint8Array.from(rest)
      const wanted = new DataView(packet.buffer).getUint32(0, true)
      this.own.set(wanted, [...(this.own.get(wanted) ?? []), packet])
    }
    for (const text of parts) {
      const part = readPart(text)
      // His page was loaded again, or a part is lost. What was until then is still right
      if (!part || part.at < (this.events.at(-1)?.at ?? 0)) break
      this.events.push(...part.events)
    }
    let turn = 0
    this.turns = this.events.flatMap(({ at, kind, more: [what, to] }) => {
      // The turn after it follows at once
      if (what === JUMP) turn = to!
      if (kind !== TURN && kind !== BETTER) return []
      return [[at, ++turn] as const]
    })
    this.match = new Match(game, plan, { send() {}, now: () => this.time })
    this.match.obey()
  }

  /** All that had happened at this time. */
  to(time: number): void {
    for (; this.events[this.done] && this.events[this.done]!.at <= time; this.done++)
      this.step(this.events[this.done]!)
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
