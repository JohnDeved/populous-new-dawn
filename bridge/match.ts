/**
 * A match of several players. Every player has the whole game, and a server only says which orders belong to
 * which turn. It closes a turn every 83 ms, and what is in a closed turn is certain.
 *
 * Nobody waits for that. The game on the screen runs ahead, just as far as an order takes to the server. So
 * the order of the player happens at once, and still comes in time for the turn in which he saw it. What the
 * others do meanwhile is a guess. When an order comes that was not foreseen, the match goes back to the last
 * certain turn and plays forward again. It guesses only so much: over a long line own orders wait a little.
 *
 * There are up to three games in turn in the same memory:
 *
 * - `shown`: the one on the screen.
 * - `certain`: the last closed turn, never a guess. Everything that must be the same for all comes from it.
 * - `redone`: a better `shown` that is on its way from the certain turn, a few turns in each tick.
 *
 * README.md has the calls for the page. It knows of no line and of no page: `send` and `hear` are bytes.
 */
import { Copy } from './copy.ts'
import type { Game, Mod } from './game.ts'
import { Choice, choiceOf, countChosen } from './match-choice.ts'
import { holdDeaths } from './match-deaths.ts'
import { Glide } from './match-glide.ts'
import { Heard } from './match-heard.ts'
import { RESULT, Screen } from './match-memory.ts'
import { type MatchPlan, NETWORK, startMap } from './match-start.ts'
import { sumOf } from './match-sum.ts'
import { IMPROVED, PAUSED, WON } from './situation.ts'

/** Milliseconds of a turn: at the server, and what the clock of the engine counts for it. */
const [TURN, COUNTED] = [1000 / 12, 84]
/** So many turns the game runs on without news. */
const MOST_AHEAD = 20
/**
 * So many turns late, and behind the server, it does not run faster to be in time, but jumps. So many turns too
 * early it does not run slower, but goes back.
 */
const [JUMPS, TOO_EARLY] = [3, 6]
/**
 * Milliseconds that the page is ahead of what the line needs, and that an order has to spare at the server. The
 * first is more, because a turn can come on the screen almost a tick late.
 */
const [MARGIN, SPARE] = [25, 5]
/** The page guesses at most so many milliseconds. What the line needs beyond that, own orders wait. */
const MOST_GUESSED = 150
/** The way to the server is measured by so many of the last orders. What comes in so few milliseconds is one of them. */
const [MEASURED, TOGETHER] = [20, 40]
/**
 * The clock of the server follows from so many of the last turns. It can stand still, and goes on from there: then
 * all turns are more than so many milliseconds late, and those of before say nothing any more. After a hole in the
 * line the first ones are late too, but what has waited comes in fewer milliseconds than the last number.
 */
const [CLOCKED, STOOD_STILL, HOLE_FILLS] = [24, 900, 500]
/** An order that has not come back after so many milliseconds is lost, or the server refuses it. */
const LOST_AFTER = 4000
/** How much slower or faster the game runs to be in time. */
const [SLOWER, FASTER] = [0.08, 0.15]
/** Milliseconds of work in a tick, and after a long gap. The turn that has begun comes on top. */
const [WORK, CATCHES_UP] = [3, 6]
/** So many turns behind the server is a long gap. */
export const GAP = 24
/** Turns from one sum for the server to the next. */
const SUMS = 60
/** Bytes of an order, and with its turn and seat as the server sends it. */
const [ORDER, RECORD] = [15, 20]
/** Place of the command in an order. */
const COMMAND = 12
/** The order that takes a player out of the match. Only the server gives it. */
const GONE = 0x1c
/** The order for a spell, and what the own Shaman calls then. */
const [CAST, OWN_CAST] = [0x51, 0x76]
/** Orders that no player gives in a match: speed, options, start of a level, leaving, alliances, cheats. */
const REFUSED = new Set([
  0x0c,
  0x14,
  0x15,
  0x17,
  0x1b,
  GONE,
  0x28,
  0x29,
  0x2c,
  0x31,
  0x41,
  0x44,
  0x45,
  0x49,
  0x4a,
  0x70,
  0x76,
  0x83,
  0x86,
])
/** Bit of `session_flags`: computer players rest. */
const NO_SCRIPTS = 0x800000
/** `sky_flash_counter` when a tribe is beaten. */
const FLASHES = 20
/** Class and model of a guard post. */
const [HELPER, GUARD_POST] = [10, 16]
/** Turns whose ticks are remembered. */
const REMEMBERED = 48

/** What a turn does to the screen of the player. It happens when the turn is certain. */
const TO_SCREEN = [
  'start_death_mana_flight',
  'start_foreign_mana_flight',
  'begin_result_camera',
  'unlock_input',
] as const

interface Order {
  seat: number
  packet: Uint8Array
}
interface Given extends Order {
  /** The turn in which the player saw it, and when that was. */
  turn: number
  at: number
  /** Sent over a line that is gone. */
  old?: boolean
}
/** A game that is not certain: how far it is, and of its turns what was done in them and what came out. */
class Guess {
  turn = 0
  done = new Map<number, Order[]>()
  sums = new Map<number, number>()
  wrong = false
  /** The turn in which Lightning has struck a Shaman and the picture does not show it. */
  struck = 0
}

export interface MatchTells {
  /** Bytes for the server. Without a line they are lost, and the order vanishes. */
  send(bytes: Uint8Array): void
  /** The player has won or lost. It is certain. */
  ended?(result: 'won' | 'lost'): void
  /** This tribe is beaten, or its player has left. It is certain. */
  out?(seat: number): void
  /** Somebody has died. It is certain, and comes a moment after the picture has shown it. */
  died?(person: { id: number; seat: number; model: number }): void
  /** The clock for `hear` and `time`, for tests. */
  now?(): number
}

export class Match {
  /** The last certain turn, the last closed one of the server, and the one on the screen. */
  certainTurn = 0
  closed = 0
  result: 'won' | 'lost' | undefined
  readonly out = [false, false, false, false]
  /** Milliseconds of work in a tick. A test makes them few. */
  slice = WORK
  /** The way to the server and back, in milliseconds. */
  trip = 100
  /** Where people and vehicles are drawn after a correction. */
  readonly glide: Glide

  private readonly game: Game
  private readonly mod: Mod
  private readonly tells: MatchTells
  private readonly now: () => number
  private readonly seat: number
  private readonly undo: () => void
  /** The certain game before its first turn. */
  private readonly start: Copy
  /** The bit IMPROVED as the player had chosen it. */
  private readonly improved: number

  /** What the server has announced for each turn, closed or not. */
  private readonly orders = new Map<number, Order[]>()
  /** Orders of the player that the server has not announced yet. */
  private given: Given[] = []
  /** The turn that the server has given to the last one that it has announced. */
  private lastTurn = 0
  private readonly choice: Choice
  /** Guard posts that the player has taken away, and the turn for that. */
  private readonly freed: { turn: number; x: number; y: number }[] = []

  private shown = new Guess()
  private redone: Guess | undefined
  /** How often in a row that had to begin anew before it was done. */
  private vain = 0
  /** Up to this turn the page knows everything, also when the match plays it once more. */
  private known = 0
  private readonly copies: Record<'shown' | 'certain' | 'redone', Copy>
  private readonly screen: Screen
  /** Which game plays a turn now. */
  private plays: keyof Match['copies'] | undefined
  private away = false
  private turnNow = 0
  /** Of each turn on the screen: its first tick, and how many it had. */
  private readonly ticks = new Map<number, { frame: number; random: number; count: number }>()
  private readonly heard = new Heard()
  /** What is told now belongs to an order that waits, see `showEarly`. */
  private isEarly = false
  /** For the screen, once the shown game is back in memory. */
  private later: (() => void)[] = []
  /** Bits of `session_flags` as the shown turns have left them, and as the certain ones. */
  private paused = 0
  private over = 0

  /** When turn 0 would have come from the server, by each of the last messages. */
  private readonly starts: number[] = []
  /** Since when all of them come far too late. */
  private lateSince = Infinity
  private readonly trips: number[] = []
  private measuredAt = -Infinity
  private pace = 1
  private time0: { real: number; shown: number } | undefined

  constructor(game: Game, plan: MatchPlan, tells: MatchTells) {
    this.game = game
    this.tells = tells
    this.seat = plan.seat
    this.glide = new Glide(game)
    this.choice = new Choice(game, plan.seat)
    this.now = tells.now ?? (() => performance.now())
    this.improved = game.globals.session_flags_2 & IMPROVED
    startMap(game, plan)
    this.mod = game.mod('match')
    this.copies = { shown: new Copy(game), certain: new Copy(game), redone: new Copy(game) }
    this.screen = new Screen(game)
    this.undo = this.listen()
    this.start = new Copy(game)
    this.start.take()
    this.copies.certain.take()
  }

  /** The turn on the screen. */
  get turn(): number {
    return this.shown.turn
  }
  /** Turns that the server has closed and that the player has not seen. From `GAP` on the picture stands still. */
  get behind(): number {
    return Math.max(0, this.closed - this.turn)
  }
  /** Nothing has come for so long that the game stands still. */
  get waits(): boolean {
    return this.turn >= this.closed + MOST_AHEAD
  }

  /** Bytes of the server: the number of closed turns, then orders. */
  hear(message: Uint8Array): void {
    const now = this.now()
    const view = new DataView(message.buffer, message.byteOffset, message.length)
    for (let at = 4; at + RECORD <= message.length; at += RECORD) {
      const turn = view.getUint32(at, true)
      if (turn <= this.closed) continue
      const [seat, packet] = [message[at + 4]!, message.slice(at + 5, at + RECORD)]
      this.orders.set(turn, [...(this.orders.get(turn) ?? []), { seat, packet }])
      if (seat !== this.seat) continue
      this.lastTurn = turn
      this.answered(packet, now)
    }
    const closed = view.getUint32(0, true)
    if (closed > this.closed) {
      const start = now - closed * TURN
      const isLate = start - Math.min(...this.starts) > STOOD_STILL
      this.lateSince = isLate ? Math.min(this.lateSince, now) : Infinity
      if (now - this.lateSince > HOLE_FILLS) this.starts.length = 0
      // Late ones do not push out those that tell the clock
      if (!isLate || !this.starts.length) this.starts.push(start)
      if (this.starts.length > CLOCKED) this.starts.shift()
      this.closed = closed
    }
    // A new line begins with all that the server knows. What is not in it never came there
    this.given = this.given.filter(({ old }) => !old)
  }

  /** An order has come back. Those that were given before it never will. */
  private answered(packet: Uint8Array, now: number): void {
    const at = this.given.findIndex(one => isSame(one.packet, packet))
    if (at < 0) return
    this.measured(now - this.given[at]!.at)
    this.given.splice(0, at + 1)
  }

  /** The page has measured the way to the server and back. */
  measured(trip: number): void {
    const now = this.now()
    // After a hole in the line all that has waited comes at once. Only the last one says how long the way is
    if (now - this.measuredAt < TOGETHER) trip = Math.min(trip, this.trips.pop()!)
    else this.measuredAt = now
    this.trips.push(trip)
    if (this.trips.length > MEASURED) this.trips.shift()
    // Now and then one takes very long. That is no reason to be far ahead all the time
    this.trip = this.trips.toSorted((a, b) => b - a)[Math.ceil((this.trips.length - 1) / 4)]!
  }

  /** The line to the server is new. It tells again what it has announced and not closed. */
  reconnected(): void {
    for (const turn of this.orders.keys()) if (turn > this.closed) this.orders.delete(turn)
    for (const one of this.given) one.old = true
  }

  /** The server says that the games differ: play everything again from the start, behind the picture. */
  again(): void {
    this.start.image.forEach(({ content }, i) => this.copies.certain.image[i]!.content.set(content))
    this.known = Math.max(this.known, this.certainTurn)
    this.certainTurn = 0
    this.redone = undefined
    this.shown.wrong = true
  }

  /** The time for the clock of the page. It runs a little faster or slower, to be in time at the server. */
  time(real: number): number {
    this.time0 ??= { real, shown: real }
    this.time0.shown += (real - this.time0.real) * this.pace
    this.time0.real = real
    return this.time0.shown
  }

  /** The match is over for this page. What starts next is no network game, and has the engine of the player. */
  end(): void {
    const { globals } = this.game
    globals.session_flags &= ~NETWORK
    globals.session_flags_2 = (globals.session_flags_2 & ~IMPROVED) | this.improved
    this.mod.remove()
    this.undo()
  }

  /**
   * The order that waits goes to the server, and happens now if it comes in time for the next turn. Call it
   * where the engine has read its input, more than once in a turn if there is more.
   */
  give(): void {
    const { game, seat, shown } = this
    const { address, command } = game.waitingOrder
    if (!command) return
    const packet = game.engine.bytes.slice(address, address + ORDER)
    game.engine.bytes.fill(0, address, address + ORDER)
    if (REFUSED.has(command) || this.behind > GAP) return
    const at = this.now()
    const inTime = this.starts.length ? Math.ceil((at - this.latest) / TURN) : 0
    // No order comes before an older one. Without news nobody knows how far the server is
    const last = Math.max(this.lastTurn, this.given.at(-1)?.turn ?? 0)
    const most = this.closed + MOST_AHEAD + 1
    const turn = Math.max(shown.turn + 1, this.closed + 1, Math.min(inTime, most), last)
    new DataView(packet.buffer).setUint32(0, turn, true)
    this.tells.send(packet)
    const waits = turn > shown.turn + 1
    const isCast = (one: Given) => one.packet[COMMAND] === CAST && one.turn > shown.turn
    const calls = waits && command === CAST && !this.given.some(isCast)
    this.given.push({ seat, packet, turn, at })
    if (waits || this.choice.isEarly) this.showEarly(turn, packet, calls)
    this.giveOwn()
  }

  /**
   * An order that waits shows at once what it does to the interface: whom the player has chosen, and that his
   * Shaman calls out. Neither is told again in its turn.
   */
  private showEarly(turn: number, packet: Uint8Array, calls: boolean): void {
    const { choice, game, seat } = this
    const { engine } = game
    const { address, shaman } = game.tribe(seat)
    this.plays = 'shown'
    this.turnNow = turn
    this.isEarly = true
    if (calls && shaman) game.events.tell('play_sound', shaman, OWN_CAST, 0)
    const chooses = choiceOf(packet)
    if (chooses === 'stays') engine.call('clear_staged_orders', address)
    else if (chooses) choice.early(turn, () => this.carryOut({ seat, packet: chooses }))
    this.isEarly = false
    this.plays = undefined
  }

  /** Own orders for the next turn that the shown game has not carried out. */
  private giveOwn(): void {
    const { choice, seat, shown } = this
    const turn = shown.turn + 1
    const done = shown.done.get(turn) ?? []
    const rest = without(this.due(turn), done).filter(one => one.seat === seat)
    if (!rest.length && !choice.isEarly) return
    shown.done.set(turn, [...done, ...rest])
    this.run('shown', turn, () => rest.forEach(one => this.carryOut(one)))
  }

  /** What goes around the engine, see `end`. */
  private listen(): () => void {
    const { events, engine } = this.game
    const { mod } = this
    // It stands at the beginning of a turn. No answer ends the turn of a game on one computer
    mod.hook('collect_orders', {
      replace: () => {
        this.playTurn()
        return 0
      },
    })
    mod.hook('queue_order_packet', { replace: () => {} })
    for (const name of TO_SCREEN)
      mod.hook(name, {
        before: call => {
          if (!this.plays) return
          call.skip = true
          const given = [...call.args]
          if (this.isRecent) this.later.push(() => engine.call(name, ...given))
        },
      })
    // They step in the turns, but stand only in the shown game
    for (const name of ['open_activity_panel', 'validate_info_panels'] as const)
      mod.hook(name, {
        before: call => void (call.skip = this.plays !== undefined && this.plays !== 'shown'),
      })
    // Without a place for it, the engine lets a message be
    mod.hook('add_message', {
      replace: (original, kind) => (this.plays && !this.isRecent ? -1 : original(kind)),
    })
    mod.hook('defeat_tribe', {
      after: ({ args: [tribe] }) => {
        if (this.isNew(`beaten ${tribe}`) && this.plays !== 'shown')
          this.later.push(() => (this.game.globals.sky_flash_counter = FLASHES))
      },
    })
    mod.hook('enter_dying_state', {
      before: ({ person: { id, tribe: seat, model } }) => {
        if (this.isRecent) this.later.push(() => this.tells.died?.({ id, seat, model }))
      },
    })
    holdDeaths(
      this.game,
      mod,
      () => this.guess !== undefined,
      () => (this.guess!.struck ||= this.turnNow)
    )
    // Only the computer of the owner has them, so a click takes one away without an order
    mod.hook('free_guard_post', {
      before: ({ post: { address, x, y } }) => {
        if (this.plays || address === this.game.globals.guard_post_preview) return
        const turn = Math.max(this.turn, this.certainTurn, this.redone?.turn ?? 0) + 1
        this.freed.push({ turn, x, y })
      },
    })
    mod.on('tick', turn => {
      const ticks = this.ticks.get(this.turn)
      if (ticks) ticks.count++
      if (!turn) this.work()
    })
    const tell = events.tell
    events.tell = (name, ...given) => {
      if (!this.plays) return this.away ? undefined : tell.call(events, name, ...given)
      if (UNHEARD.has(name)) return
      if (name === 'update_fight_sounds') {
        if (this.plays === 'shown') tell.call(events, name, ...given)
      } else if (this.isNew(this.nameOf(name, given))) tell.call(events, name, ...given)
    }
    return () => (events.tell = tell)
  }

  /** The game that plays a turn now, if it is not certain. */
  private get guess(): Guess | undefined {
    return this.plays === 'shown' ? this.shown : this.plays === 'redone' ? this.redone : undefined
  }
  /** The same sound of the same object is the same, even if it comes a turn later. */
  private nameOf(name: string, given: number[]): string {
    const { data } = this.game.engine
    const id = (object: number) => (object ? data.getUint16(object + 0x24, true) : 0)
    if (name === 'play_sound') return `${name} ${given[1]} ${id(given[0]!)}`
    if (name === 'stop_object_sound') return `${name} ${given[0]} ${id(given[1]!)}`
    if (name === 'add_footprints') return `${name} ${id(given[0]!)}`
    return `${name} ${given.join()}`
  }
  /** It is certain, new, and no part of a long gap: nobody wants to hear all of that at once. */
  private get isRecent(): boolean {
    const { closed, known, plays, turnNow } = this
    return plays === 'certain' && turnNow > known && closed - turnNow <= GAP
  }
  private isNew(what: string): boolean {
    if (this.isEarly) return this.heard.early(what, this.turnNow)
    if (this.plays === 'certain' && !this.isRecent) return false
    return this.heard.isNew(what, this.turnNow, this.plays === 'certain')
  }

  /** In place of the turn of a game on one computer. */
  private playTurn(): void {
    const now = this.now()
    // The game has counted a turn already
    this.game.milliseconds = this.turn * COUNTED
    this.give()
    const next = this.turn + 1
    if (this.starts.length) this.steer(now, next)
    this.work(this.slice, true)
    if (this.waits || this.jumps(now)) return
    this.playNext()
  }

  /** The next turn on the screen. */
  private playNext(): void {
    const { globals } = this.game
    const { shown } = this
    const turn = shown.turn + 1
    this.ticks.set(turn, {
      frame: globals.frame_counter,
      random: globals.cosmetic_random,
      count: 0,
    })
    this.ticks.delete(turn - REMEMBERED)
    const done = shown.done.get(turn) ?? []
    const rest = without(this.due(turn), done)
    shown.done.set(turn, [...done, ...rest])
    this.play('shown', turn, rest)
    shown.sums.set(turn, sumOf(this.game.engine))
    shown.turn = turn
    this.glide.turn()
  }

  /** The turn that should be on the screen: an order for the next one just comes in time, or waits a little. */
  private goal(now: number): number {
    if (!this.starts.length) return this.turn
    const goal = Math.floor((now - this.origin) / TURN)
    return Math.min(Math.max(goal, this.closed), this.closed + MOST_AHEAD)
  }
  private jumps(now: number): boolean {
    const late = this.goal(now) - this.turn
    return (this.turn < this.closed && late > JUMPS) || late < -TOO_EARLY
  }
  /** When turn 0 had to be on the screen. */
  private get origin(): number {
    return Math.min(...this.starts) - Math.min(this.trip + MARGIN, MOST_GUESSED)
  }
  /** Until when an order for turn 0 came in time. */
  private get latest(): number {
    return Math.min(...this.starts) - this.trip - SPARE
  }
  private steer(now: number, turn: number): void {
    const late = now - this.origin - turn * TURN
    this.pace = 1 + Math.min(Math.max(late / 1500, -SLOWER), FASTER)
  }

  /** The orders of a turn: those announced by the server, and own ones that are on their way. */
  private due(turn: number): Order[] {
    const orders = this.orders.get(turn) ?? []
    if (turn <= this.closed || !this.given.length) return orders
    const own = this.given.filter(one => Math.max(one.turn, this.closed + 1) === turn)
    return own.length ? [...orders, ...own] : orders
  }

  /** Whether all of its turns that are not certain yet hold the orders that they should. */
  private fits(guess: Guess): boolean {
    if (guess.wrong || guess.turn < this.certainTurn) return false
    for (let turn = this.certainTurn + 1; turn <= guess.turn + 1; turn++) {
      const done = guess.done.get(turn) ?? []
      let due = this.due(turn)
      // Of the next turn it has only the own orders
      if (turn > guess.turn) due = due.filter(({ seat }) => seat === this.seat)
      if (turn > guess.turn ? done.length > due.length : done.length !== due.length) return false
      if (!done.every((one, i) => isSameOrder(one, due[i]!))) return false
    }
    return true
  }

  /**
   * What is to be done behind the picture, for so many milliseconds: the closed turns, and a better guess.
   * The page can call it too, for example while it is hidden. Only in a tick with a turn, `now`, the better
   * guess gets on the screen, because people glide from turn to turn.
   */
  work(time = this.closed - this.certainTurn > GAP ? CATCHES_UP : this.slice, now = false): void {
    const { copies, game } = this
    const { globals, engine } = game
    const real = this.now()
    this.given = this.given.filter(({ at }) => real - at < LOST_AFTER)
    const jumps = this.jumps(real)
    if (this.certainTurn === this.closed && !jumps && this.fits(this.shown)) {
      this.redone = undefined
      this.vain = 0
      return
    }
    const began = performance.now()
    const inTime = (times = 1) => performance.now() - began < time * times
    // The one in hand stands in the cells of the shown game and among its objects
    const holds = globals.pointer_tool === 7
    if (holds) this.dropPreview()
    this.screen.take()
    copies.shown.take()
    this.away = true
    let replaced = false
    engine.guarded(() => {
      let inMemory = 'shown' as keyof Match['copies']
      const change = (to: keyof Match['copies']) => {
        if (inMemory === to) return
        if (inMemory !== 'shown') copies[inMemory].take()
        copies[to].put()
        inMemory = to
      }
      if (this.certainTurn < this.closed) {
        change('certain')
        this.screen.put()
        do this.playCertain()
        while (this.certainTurn < this.closed && inTime())
        this.screen.takeMessages()
      }
      const { shown } = this
      if (this.certainTurn === this.closed && (jumps || !this.fits(shown))) {
        let { redone } = this
        if (!redone || !this.fits(redone) || redone.turn === this.certainTurn) {
          if (inMemory === 'certain') copies.certain.take()
          else copies.certain.put()
          inMemory = 'redone'
          if (redone) this.vain++
          this.redone = redone = new Guess()
          redone.turn = this.certainTurn
          this.heard.again()
        } else change('redone')
        const goal = jumps ? this.goal(real) : shown.turn
        // Or a slow computer never gets there, while the others give orders all the time
        while (redone.turn < goal && inTime(1 + this.vain)) {
          this.playTicks(redone.turn)
          const turn = ++redone.turn
          const orders = this.due(turn)
          redone.done.set(turn, orders)
          this.play('redone', turn, orders)
          redone.sums.set(turn, sumOf(engine))
        }
        replaced = now && redone.turn >= goal
        if (replaced) this.playTicks(redone.turn)
      } else this.redone = undefined
      if (!replaced) change('shown')
    })
    this.away = false
    if (replaced) this.paused = globals.session_flags & PAUSED
    this.screen.put()
    if (replaced) this.replace()
    game.milliseconds = this.turn * COUNTED
    globals.status_flags = (globals.status_flags & ~PAUSED) | this.paused
    for (const one of this.later.splice(0)) one()
    if (holds) engine.call('update_placement_preview')
  }

  private dropPreview(): void {
    this.game.engine.call('clear_placement_preview')
    this.game.engine.call('clear_guard_post_preview')
  }

  /** The better guess is in memory, and takes the place of the shown game. */
  private replace(): void {
    const old = this.copies.shown.image[0]!.content
    this.shown = this.redone!
    this.redone = undefined
    this.vain = 0
    this.screen.bringAlong(old)
    this.glide.correct(old)
    this.choice.replaced()
    // His screen has them already, and he may have pressed a button since
    this.screen.take()
    this.giveOwn()
    this.screen.put()
  }

  /** The next closed turn, in the game that is certain. */
  private playCertain(): void {
    const { shown, redone } = this
    this.playTicks(this.certainTurn)
    const turn = ++this.certainTurn
    this.play('certain', turn, this.due(turn))
    const sum = sumOf(this.game.engine)
    for (const guess of [shown, redone]) {
      if (!guess || guess.turn < turn) continue
      const isSameTurn = guess.sums.get(turn) === sum && guess.struck !== turn
      if (!isSameTurn || !isSameList(guess.done.get(turn), this.due(turn))) guess.wrong = true
      guess.sums.delete(turn)
      guess.done.delete(turn)
    }
    this.settle(turn)
    if (turn % SUMS) return
    this.heard.clean(turn)
    if (this.closed - turn < SUMS && !this.out[this.seat])
      this.tells.send(new Uint8Array(Uint32Array.of(turn, sum).buffer))
  }

  /** Who has won, and who is out. Nothing but a certain turn decides that. */
  private settle(turn: number): void {
    const { game, result } = this
    this.over = game.globals.session_flags & RESULT
    if (this.over && !result) {
      const won = (this.result = this.over & WON ? 'won' : 'lost')
      this.later.push(() => this.tells.ended?.(won))
    }
    for (let seat = 0; seat < game.state.tribe_count; seat++) {
      const { active, defeat_timer } = game.tribe(seat)
      // The engine leave his own tribe to a player who has gone
      const left = this.due(turn).some(one => one.seat === seat && one.packet[COMMAND] === GONE)
      if (this.out[seat] || (active && !defeat_timer && !left)) continue
      this.out[seat] = true
      this.later.push(() => this.tells.out?.(seat))
    }
  }

  /** One turn of the game that is in memory. */
  private play(which: keyof Match['copies'], turn: number, orders: Order[]): void {
    const { game } = this
    const { globals, engine, state } = game
    this.run(which, turn, () => {
      for (const order of orders) this.carryOut(order)
      for (const post of this.freed) if (post.turn === turn) this.free(post)
      globals.turn_played = 1
      game.milliseconds = turn * COUNTED
      state.order_turn = turn + 1
      if (!(globals.session_flags & NO_SCRIPTS)) engine.call('process_tribes')
      engine.call('step_countdown')
      engine.call('main_loop_inner')
    })
  }

  /** Something that belongs to a turn. */
  private run(which: keyof Match['copies'], turn: number, work: () => void): void {
    const { game } = this
    const { globals } = game
    this.plays = which
    this.turnNow = turn
    game.milliseconds = (turn - 1) * COUNTED
    globals.session_flags_2 |= IMPROVED
    // Only an order may pause. The opening camera changes this bit too, and only on one computer
    if (which === 'shown') {
      globals.session_flags = (globals.session_flags & ~PAUSED) | this.paused
      this.choice.before()
    }
    work()
    if (which === 'shown') {
      this.choice.after(turn)
      this.paused = globals.session_flags & PAUSED
    }
    // A guess may see a victory that never comes
    if (which !== 'certain') globals.session_flags = (globals.session_flags & ~RESULT) | this.over
    this.plays = undefined
  }

  private carryOut({ seat, packet }: Order): void {
    const { choice, screen } = this
    const { engine } = this.game
    const tribe = this.game.tribe(seat)
    if (!tribe.active) return
    // What it does to the interface was there before, see `showEarly`, and the player has gone on since
    const isShown = this.plays === 'shown' && seat === this.seat && choice.isEarly && !this.isEarly
    const keeps = isShown && choiceOf(packet) !== undefined
    if (keeps) screen.take()
    const at = engine.address('temp_tribe_command_buffer') + seat * ORDER
    // An order of the player may wait there
    const waits = engine.bytes.slice(at, at + ORDER)
    engine.bytes.set(packet, at)
    engine.data.setUint32(at, 0, true)
    engine.call('process_tribe_cmd', tribe.address, at)
    engine.bytes.set(waits, at)
    if (keeps) screen.put()
    countChosen(this.game, seat)
  }

  /** The guard post at this place goes. */
  private free({ x, y }: { x: number; y: number }): void {
    const { game } = this
    const { guard_post_preview } = game.globals
    game.each(({ address, model, x: atX, y: atY }) => {
      if (model !== GUARD_POST || atX !== x || atY !== y || address === guard_post_preview) return
      game.engine.call('delete_object', address)
    }, HELPER)
  }

  /** What the ticks after this turn have changed of the pictures of people and things. */
  private playTicks(turn: number): void {
    const { globals, engine } = this.game
    const ticks = this.ticks.get(turn)
    if (!ticks) return
    globals.frame_counter = ticks.frame
    for (let i = 0; i < ticks.count; i++) {
      if (i) globals.frame_counter++
      engine.call('step_animations')
    }
    const next = this.ticks.get(turn + 1)
    if (!next) return
    globals.frame_counter = next.frame
    globals.cosmetic_random = next.random
  }
}

/** Nobody listens to the first, and it comes for thousands of cells. A match is not saved. */
const UNHEARD = new Set(['rebuild_globe_tile', 'autosave'])

const isSame = (a: Uint8Array, b: Uint8Array) => a.every((byte, i) => byte === b[i])
const isSameOrder = (a: Order, b: Order) => a.seat === b.seat && isSame(a.packet, b.packet)
/** Those that are not among the others. Two can be the same, and both count. */
function without(orders: Order[], others: Order[]): Order[] {
  const left = [...others]
  return orders.filter(one => {
    const at = left.findIndex(other => isSameOrder(one, other))
    if (at >= 0) left.splice(at, 1)
    return at < 0
  })
}
const isSameList = (a: Order[] = [], b: Order[] = []) =>
  a.length === b.length && a.every((one, i) => isSameOrder(one, b[i]!))
