/**
 * A match of several players. Every player has the whole game, and a server only says which orders belong to
 * which turn. It closes a turn every 83 ms, and what is in a closed turn is certain.
 *
 * Nobody waits for that. The game on the screen runs ahead, just as far as an order takes to the server. So
 * the order of the player happens at once, and still comes in time for the turn in which he saw it. What the
 * others do meanwhile is a guess. When an order comes that was not foreseen, the match goes back to the last
 * certain turn and plays forward again.
 *
 * There are up to four games in turn in the same memory:
 *
 * - `shown`: the one on the screen.
 * - `certain`: the last closed turn, never a guess. Everything that must be the same for all comes from it.
 * - `redone`: a better `shown` that is on its way from the certain turn, a few turns in each tick.
 * - `again`: a new `certain` that is on its way from the start, because the games of the players differ.
 *
 * Somebody can also watch, without a seat. His `shown` keeps a little behind the server, so it is never a guess,
 * and `certain` follows it. He gives no orders.
 *
 * README.md has the calls for the page. It knows of no line and of no page: `send` and `hear` are bytes.
 */
import { Copy } from './copy.ts'
import type { Game, Mod } from './game.ts'
import { Choice, choiceOf, countChosen } from './match-choice.ts'
import { holdDeaths } from './match-deaths.ts'
import { drawing } from './match-drawn.ts'
import { type Frame, Frames } from './match-frames.ts'
import { Glide } from './match-glide.ts'
import { Heard, type Teller } from './match-heard.ts'
import { MatchLog } from './match-log.ts'
import { RESULT, Screen } from './match-memory.ts'
import { ALLOWED, mayGive } from './match-orders.ts'
import { endReturn, type MatchPlan, startMap } from './match-start.ts'
import { sumOf } from './match-sum.ts'
import { Track } from './match-track.ts'
import { changeEyes, openAtHome, showOwn, tieHands } from './match-watch.ts'
import {
  BUILDING_IN_HAND,
  CHEATS_ON,
  HAS_QUIT,
  IMPROVED,
  NETWORK,
  NO_PANEL,
  NO_PLACE,
  OUTLIVES,
  PAUSED,
  WON,
  isMenuOpen,
} from './situation.ts'

/** Milliseconds of a turn: at the server, and what the clock of the engine counts for it. */
const [TURN, COUNTED] = [1000 / 12, 84]
/**
 * So many turns the game runs on without news. A way of 300 ms needs five or six. The rest is for holes in the line: on
 * a long way a lost packet, and then the same one again, takes two seconds. If the picture stands meanwhile,
 * everybody is suddenly elsewhere afterwards. What it guesses in that time is mostly right. Who watches sees no
 * guesses, and is told after so many turns that nothing comes.
 */
const [MOST_AHEAD, NO_NEWS] = [40, 26]
/**
 * So many turns too early it does not run slower, but goes back. Too late it jumps only after a long gap, see `GAP`, or
 * after so many turns when a match begins: nobody has seen anything yet.
 */
const [TOO_EARLY, LATE_AT_START] = [6, 3]
/**
 * Milliseconds that the page is ahead of what the line needs, and that an order has to spare at the server. The
 * first is more, because a turn can come on the screen almost a tick late.
 */
const [MARGIN, SPARE] = [25, 5]
/**
 * The way to the server is measured by so many of the last orders. What comes in so few milliseconds is one of them. This
 * part of them may take longer than the picture is ahead.
 */
const [MEASURED, TOGETHER, SELDOM] = [20, 40, 1 / 7]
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
/**
 * After the page or the line has stood still, the game is late by more than the first of these milliseconds. Then it
 * runs up to so much faster, and a second is made good in about half of one. If it left those turns out, everybody
 * would be somewhere else at once. By the second number it gets faster: the more it is late, the more. After a freeze of
 * the page it is at least as much faster as the last number says until it is in time, because orders wait as long.
 */
const [LATE, RUSHES, RUSH, LEAST] = [200, 400, 2, 0.5]
/** So many turns behind the server somebody watches, and how much faster his game runs after a hole in the line. */
const [WATCHES_BEHIND, HURRIES] = [6, 1]
/** Milliseconds of work in a tick, and after a long gap. The turn that has begun comes on top. */
const [WORK, CATCHES_UP] = [3, 6]
/**
 * So many times as much a better guess may take after some in vain. After more in vain it gets more and more,
 * or a very slow computer never gets there, while the others give orders all the time.
 */
const [MORE, IN_VAIN] = [4, 12]
/** So many turns behind the server is a long gap. */
export const GAP = 24
/** Turns from one sum for the server to the next. */
const SUMS = 60
/** Bytes of an order, and with its turn and seat as the server sends it. */
const [ORDER, RECORD] = [15, 20]
/** Places in an order: the command, and in the one for a cast the spell, above three other bits. */
const [COMMAND, SPELL] = [12, 7]
/** The order that takes a player out of the match, which only the server gives, a spell, and a guard post. */
const [GONE, CAST, PLACE_POST] = [0x1c, 0x51, 0x62]
/** Order to a person: attack this object. */
const ATTACK = 0x1c
/** What the own Shaman calls when she casts: her word for each spell comes from here on. */
const OWN_CASTS = 0x74
/** Voices for an attack group near its goal: of one, two, three, and more people. */
const [MARCHES, LARGE_MARCH] = [0x2d, 0x30]
/** Bit of `session_flags`: computer players rest. */
const NO_SCRIPTS = 0x800000
/** `sky_flash_counter` when a tribe is beaten. */
const FLASHES = 20
/** Bit of `game_flags`: an Armageddon is on. Of `input_lock_owners`: it has locked the input. */
const [ARMAGEDDON, ITS_LOCK] = [2, 0x20]
/** `change_display_setting`: somebody pauses or goes on, and the control panel, shown with -1. */
const [PAUSES, PANEL] = [5, 8]
/** Class and model of a guard post. */
const [HELPER, GUARD_POST] = [10, 16]
/** Bit of `tribe.flags2`: it has won, alone or with its allies. */
const HAS_CELEBRATED = 1
/**
 * Cues that only its own player hears, or hears in place of another one: the Shaman dies, a Tornado takes her, a sermon,
 * the alarm of a tower, a new Brave, a new Shaman, and somebody who does not find his way. With nobody's eyes the other
 * one is heard, or none.
 */
const OWN_CUES = new Map([
  [0x0f, 0x88],
  [0x1a, 0x89],
  [0x33, 0xbd],
  [0x23, 0],
  [0x28, 0],
  [0x6b, 0],
  [0xe1, 0],
  [0xe2, 0],
])
/** The first and the last cue of his own Shaman as she casts, and how far behind them those of the others are. */
const [VOICE, LAST_VOICE, TO_OTHERS] = [0x76, 0x87, 0x16]
const forAll = (cue: number): number =>
  cue >= VOICE && cue <= LAST_VOICE ? cue + TO_OTHERS : (OWN_CUES.get(cue) ?? cue)
/** Turns whose ticks are remembered, and how many ticks a turn has. Sometimes it is one more. */
const [REMEMBERED, TICKS] = [64, 3]

/**
 * A sound that is so many turns from the picture or from the last closed turn is not to be heard. After a hole in the
 * line, or while the page is hidden, many of them would come at once. Who watches is behind the last closed turn, and
 * after a hole much more: he hears what he sees.
 */
export const TOO_FAR = 12
/** Without a tick for so many milliseconds nobody sees the picture. */
const NOBODY_LOOKS = 250
/** On a slow line the orders of the others come later than that. So many turns more than their way takes are not too far. */
const LATER_THAN_LINE = 5
const PAUSE_SOUNDS = ['pause_sounds', 'resume_sounds']
/** Which argument is the object that makes a sound, and the bytes of an object. */
const MAKER = new Map([
  ['play_sound', 0],
  ['stop_object_sound', 1],
])
const OBJECT = 179
/** Place of class and model in one, and the bit of `flags2` of what is gone. */
const [CLASS, IS_GONE] = [0x2a, 1]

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
  /** Sent over a line that is gone, or given while there was none. */
  old?: boolean
  /** It has gone out at least once. */
  sent?: boolean
}
/** What is told, and who or what tells it. */
type Sign = [what: string, teller?: Teller | undefined]
/** A game that is not certain: how far it is, and of its turns what was done in them and what came out. */
class Guess {
  turn = 0
  done = new Map<number, Order[]>()
  sums = new Map<number, number>()
  wrong = false
  /** What it tells is heard when it is on the screen, and never if it does not get there. */
  readonly tells: (() => void)[] = []
  /** Shamans who should have died in it, and the turn in which Lightning has struck one. The picture does not show it. */
  readonly held = new Set<number>()
  struck = 0
}

export interface MatchTells {
  /** Bytes for the server. Without a line they are lost, and the order vanishes. */
  send(bytes: Uint8Array): void
  /** The player has won or lost. It is certain. */
  ended?(result: 'won' | 'lost'): void
  /**
   * The same for somebody who watches: these tribes have won, or nobody because all have left. Nothing: he has gone back
   * to a turn before that.
   */
  over?(winners?: readonly number[]): void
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
  /** For somebody who watches, in place of `result`: see `over`. */
  winners: readonly number[] | undefined
  readonly out = [false, false, false, false]
  /** He has no seat, and only watches. */
  readonly watches: boolean
  /** Milliseconds of work in a tick. A test makes them few. */
  slice = WORK
  /** The way to the server and back in milliseconds, as an order needs it: so far is the picture ahead of the news. */
  trip = 100

  readonly plan: MatchPlan
  /** What the player saw, for reports. */
  readonly log: MatchLog
  /** When all of it came on his screen, for the records. */
  readonly track: Track | undefined
  /** It is played once more from such a track, see match-again.ts: nothing but that says when a turn comes. */
  private told: { goal?: number | undefined } | undefined
  /** For `goTo`, see `keepFrames`. */
  frames: Frames | undefined
  /** It is on its way to a turn, and the picture waits for that. */
  private seeks = false
  private readonly game: Game
  private readonly mod: Mod
  private readonly tells: MatchTells
  private readonly now: () => number
  private readonly seat: number
  /** The tribe that he wants to watch, and whether he sees with nobody's eyes: then it only lends its colours. */
  private wanted: number
  private isFree = false
  private wasFree = false
  private readonly undo: () => void
  /** The certain game before its first turn. */
  private readonly start: Copy
  /** Whether the player had switched the cheats on. */
  private readonly cheats: number
  /** The bit IMPROVED as the player had chosen it. */
  private readonly improved: number

  /** What the server has announced for each turn, closed or not. */
  readonly orders = new Map<number, Order[]>()
  /** So many orders are in there. */
  private known = 0
  /** Orders of the player that the server has not announced yet. */
  private given: Given[] = []
  /** The line is gone, and the next one has not told anything yet. */
  private isCut = false
  /** The one that he has just given, if it happens now. */
  private fresh: Order | undefined
  /** The turn that the server has given to the last one that it has announced. */
  private lastTurn = 0
  private readonly choice: Choice
  /** The turn of the cast that waits. */
  private castTurn = 0
  private readonly glide: Glide
  /** Guard posts that the player has taken away, and the turn for that. */
  private readonly freed: { turn: number; x: number; y: number }[] = []

  private shown = new Guess()
  private redone: Guess | undefined
  /** The last certain turn with which the one on the screen was still right. */
  private rightUntil = 0
  /** How often in a row that had to begin anew before it was done. */
  private vain = 0
  /** How far the game from the start is, if there is one. */
  private replayed: number | undefined
  private readonly copies: Record<'shown' | 'certain' | 'redone' | 'again', Copy>
  private readonly screen: Screen
  /** Which game plays a turn now. */
  private plays: keyof Match['copies'] | undefined
  private away = false
  private turnNow = 0
  /** Of each turn on the screen: its first tick, and how many it had. */
  private readonly ticks = new Map<number, { frame: number; random: number; count: number }>()
  private heard = new Heard()
  /** Sounds of things and people in the turn that is played now. They are told at its end. */
  private sounds: (() => void)[] = []
  /** What is told now belongs to an order that waits, see `early`. */
  private isEarly = false
  /** For the screen, once the shown game is back in memory. */
  private later: (() => void)[] = []
  /** Bits of `session_flags` as the shown turns have left them, and as the certain ones. */
  private paused = 0
  private isSilent = false
  private over = 0
  /** Milliseconds until the player had won or lost. */
  private took: number | undefined

  /** When turn 0 would have come from the server, by each of the last messages. */
  private readonly starts: number[] = []
  /** When the last closed turn has come. */
  private heardAt = Infinity
  /** When the last tick was over. */
  private tickedAt = -Infinity
  /** Since when all of them come far too late. */
  private lateSince = Infinity
  /** The last ways to the server and back. `least`: an order for turn 0 came in time until then, or even longer. */
  private readonly ways: { trip: number; least: number }[] = []
  private measuredAt = -Infinity
  private pace = 1
  /** The page has stood still, and the picture is not in time again. */
  private wasFrozen = false
  private time0: { real: number; shown: number } | undefined
  /** Milliseconds between the last two pictures. */
  private lastGap = 0

  constructor(game: Game, plan: MatchPlan, tells: MatchTells) {
    this.game = game
    this.plan = plan
    this.tells = tells
    this.seat = plan.seat
    this.watches = plan.seat < 0
    this.glide = new Glide(game)
    this.choice = new Choice(game, plan.seat)
    this.now = tells.now ?? (() => performance.now())
    this.cheats = game.globals.session_flags & CHEATS_ON
    this.log = new MatchLog(game, this, this.now)
    if (!this.watches) this.track = new Track(this.now)
    this.improved = game.globals.session_flags_2 & IMPROVED
    startMap(game, plan)
    this.wanted = game.globals.player_tribe
    this.mod = game.mod('match')
    const copy = () => new Copy(game)
    this.copies = { shown: copy(), certain: copy(), redone: copy(), again: copy() }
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
    if (!this.watches) return this.turn >= this.closed + MOST_AHEAD
    // Not by `origin`: the server stands still while no player is there
    return (this.now() - this.heardAt) / TURN > NO_NEWS
  }
  /** How much of the closed turns has been played, 0 to 1. While somebody catches up. */
  get progress(): number {
    return this.closed && this.certainTurn / this.closed
  }

  /**
   * The tribe whose panel, colours and messages he sees. Who watches can take another one that is not out, or none:
   * then he has no panel, and hears and reads nothing that is for one player.
   */
  get eyes(): number | undefined {
    return this.isFree ? undefined : this.wanted
  }
  set eyes(seat: number | undefined) {
    if (!this.watches || (seat !== undefined && !this.lives(seat))) return
    this.isFree = seat === undefined
    this.wanted = seat ?? this.wanted
  }
  private lives(seat: number): boolean {
    const { plan, game, out } = this
    return seat < game.state.tribe_count && !plan.empty?.includes(seat) && out[seat] === false
  }
  /**
   * Not in the middle of something that the engine does, and not behind the menu, which has hidden the panel. A tribe
   * that is out gives him to the next one.
   */
  private look(): void {
    if (!this.watches || isMenuOpen(this.game)) return
    const { player_tribe: now, session_flags } = this.game.globals
    if (!this.lives(this.wanted)) {
      const next = [1, 2, 3].map(way => (now + way) % 4).find(seat => this.lives(seat))
      this.wanted = next ?? now
    }
    const { isFree, wasFree } = this
    if (this.wanted === now && isFree === wasFree) {
      // An Armageddon that ends brings it back
      if (isFree && !(session_flags & NO_PANEL)) this.showPanel(false)
      return
    }
    this.wasFree = isFree
    changeEyes(this.game, this.screen, this.wanted)
    if (isFree !== wasFree) this.showPanel(!isFree)
    // He has seen nothing yet
    if (!this.turn && this.wanted !== now) openAtHome(this.game)
  }
  /** In an Armageddon the engine does not show it. */
  private showPanel(on: boolean): void {
    this.game.engine.call('change_display_setting', PANEL, 0, on ? -1 : 1)
  }

  /** Bytes of the server: the number of closed turns, then orders. */
  hear(message: Uint8Array): void {
    const now = this.now()
    const view = new DataView(message.buffer, message.byteOffset, message.length)
    const closed = view.getUint32(0, true)
    const before = this.known
    for (let at = 4; at + RECORD <= message.length; at += RECORD) {
      const turn = view.getUint32(at, true)
      if (turn <= this.closed) continue
      const [seat, packet] = [message[at + 4]!, message.slice(at + 5, at + RECORD)]
      this.orders.set(turn, [...(this.orders.get(turn) ?? []), { seat, packet }])
      this.known++
      if (seat !== this.seat) continue
      this.lastTurn = turn
      const isLate = turn > new DataView(packet.buffer).getUint32(0, true)
      // After a reload the old ones come again
      if (isLate && closed - this.turn <= GAP) this.log.minute.count('late')
      this.answered(packet, now, closed)
    }
    this.track?.news(closed, this.known - before, this.known)
    if (closed > this.closed) {
      const start = now - closed * TURN
      const isLate = start - Math.min(...this.starts) > STOOD_STILL
      this.lateSince = isLate ? Math.min(this.lateSince, now) : Infinity
      if (now - this.lateSince > HOLE_FILLS) this.starts.length = 0
      // Late ones do not push out those that tell the clock
      if (!isLate || !this.starts.length) this.starts.push(start)
      if (this.starts.length > CLOCKED) this.starts.shift()
      this.closed = closed
      this.heardAt = now
    }
    if (this.isCut) this.sendAgain(now)
    this.log.hears()
  }

  /**
   * A new line begins with all that the server knows. Own orders that are not in it never came there, and go out once
   * more, but no old ones: nobody wants to see them happen after a long time.
   */
  private sendAgain(now: number): void {
    this.isCut = false
    this.forget(({ old, at }) => old && (this.behind > GAP || now - at >= LOST_AFTER))
    for (const one of this.given) {
      if (!one.old) continue
      Object.assign(one, { old: false, sent: true, at: now })
      this.tells.send(one.packet)
      this.log.minute.count('again')
    }
  }

  /** These orders do not come back any more. */
  private forget(isGone: (one: Given) => boolean | undefined): void {
    this.given = this.given.filter(one => {
      if (!isGone(one)) return true
      this.log.lost(one.turn, one.packet, one.sent)
      return false
    })
  }

  /** An order has come back, behind the news of so many closed turns. Those that were given before it never will. */
  private answered(packet: Uint8Array, now: number, closed: number): void {
    const at = this.given.findIndex(one => isSame(one.packet, packet))
    if (at < 0) return
    this.follow(now - this.given[at]!.at, closed)
    const { log, given } = this
    for (const { turn, packet: lost } of given.splice(0, at + 1).slice(0, -1)) log.lost(turn, lost)
  }

  /** The page has measured the way to the server and back. */
  measured(trip: number): void {
    this.track?.trip(trip)
    this.follow(trip, this.closed)
  }
  /** An answer has come, behind the news of so many closed turns. */
  private follow(trip: number, closed: number): void {
    const now = this.now()
    const { ways } = this
    // What it answers was there before the next turn was over, or that would have been told first
    let least = now - trip - (closed + 1) * TURN
    // After a hole in the line all that has waited comes at once. Only the last one says how long the way is
    const isSame = now - this.measuredAt < TOGETHER
    if (isSame) {
      const last = ways.pop()!
      trip = Math.min(trip, last.trip)
      least = Math.max(least, last.least)
    } else this.measuredAt = now
    this.log.way(trip, isSame)
    ways.push({ trip, least })
    if (ways.length > MEASURED) ways.shift()
    const first = Math.min(...this.starts)
    const shortest = Math.min(...ways.map(one => one.trip))
    const trips = ways.map(one => {
      // To be so far ahead of the news is enough for it, however long the answer has taken on its way back
      const enough = first - one.least
      // If that is much less than the shortest way, it was by another clock: the server has begun anew
      return enough < shortest - TURN ? one.trip : Math.min(one.trip, enough)
    })
    // Now and then one takes very long. That is no reason to be far ahead all the time: what is ahead is a guess
    this.trip = trips.toSorted((a, b) => b - a)[Math.ceil((trips.length - 1) * SELDOM)]!
  }

  /** The line to the server is new. It tells again what it has announced and not closed. */
  reconnected(): void {
    for (const [turn, all] of this.orders) {
      if (turn <= this.closed) continue
      this.orders.delete(turn)
      this.known -= all.length
    }
    for (const one of this.given) one.old = true
    this.isCut = true
    this.track?.cut()
    this.log.breaks()
  }

  /**
   * The server says that the games differ after this turn: play everything again from the start, behind the
   * picture. Until that is done the match goes on as it is. If it is on its way already, that is enough.
   */
  again(turn = this.certainTurn): void {
    this.log.differs(turn)
    if (this.replayed !== undefined) return
    this.start.image.forEach(({ content }, i) => this.copies.again.image[i]!.content.set(content))
    this.replayed = 0
  }

  /**
   * The time for the clock of the page. It runs a little faster or slower, to be in time at the server. Of a long gap
   * it only takes one turn, or the first picture after it would show several at once. The rest is made good, see `RUSH`.
   */
  time(real: number): number {
    this.time0 ??= { real, shown: real }
    const gap = real - this.time0.real
    // Where all pictures take so long it is no freeze, and who watches may fall behind
    const isFreeze = !this.watches && gap > LATE && this.lastGap <= LATE
    this.lastGap = gap
    this.wasFrozen ||= isFreeze
    this.time0.shown += isFreeze ? TURN : gap * this.pace
    this.time0.real = real
    return this.time0.shown
  }

  /** Who watches a match from its file wants to go back in it. From the beginning on, because it needs all that was. */
  keepFrames(): void {
    this.frames = new Frames(this.game)
    this.frames.keep(0, this.out)
  }
  /**
   * To a turn whose orders are known, back or forward. False: no frame is nearer than where the match is, so it can play
   * on to it as always.
   */
  goTo(turn: number): boolean {
    const frame = this.frames?.before(turn)
    if (!frame || (turn >= this.turn && frame.turn <= this.certainTurn)) return false
    this.goFrom(frame, turn, turn)
    return true
  }
  /** To this turn on the screen, while so many are closed. The frame is not after either, and can be that of another page. */
  goFrom(frame: Frame, turn: number, closed: number): void {
    frame.image.forEach(({ content }, i) => this.copies.certain.image[i]!.content.set(content))
    this.certainTurn = this.rightUntil = frame.turn
    this.closed = closed
    this.out.splice(0, this.out.length, ...frame.out)
    if (this.winners) this.tells.over?.()
    this.winners = this.result = this.took = undefined
    this.redone = undefined
    this.given = []
    this.isCut = false
    const own = [...this.orders].filter(([, all]) => all.some(({ seat }) => seat === this.seat))
    this.lastTurn = own.reduce((last, [of]) => Math.max(last, of), 0)
    this.shown = new Guess()
    this.shown.turn = frame.turn
    this.shown.wrong = this.seeks = true
    this.heard = new Heard()
    this.ticks.clear()
    this.starts.length = 0
    this.heardAt = this.now()
    if (this.told) this.told = { goal: turn }
    while (this.seeks) this.work(Infinity, true)
    if (this.told) this.told = {}
  }

  /** From now on only a track says what happens, see match-again.ts. Whoever plays it gives the orders with `repeat`. */
  obey(): void {
    this.told = {}
    this.slice = 0
  }
  /** What the track says of the next tick with a turn: whether a better guess comes, and from a jump to which turn. */
  tell(isBetter: boolean, goal?: number): void {
    this.told = { goal }
    this.slice = isBetter || goal !== undefined ? Infinity : 0
  }
  /** An order that the player has given, with the turn that he wanted. */
  repeat(packet: Uint8Array): void {
    this.send(packet.slice(), new DataView(packet.buffer, packet.byteOffset).getUint32(0, true))
  }

  /** The match is over for this page. What starts next is no network game, and has the engine of the player. */
  end(): void {
    const { globals } = this.game
    globals.session_flags = (globals.session_flags & ~(NETWORK | NO_PLACE)) | this.cheats
    // Esc in the main menu would lead back into it
    globals.load_level_flags |= HAS_QUIT
    globals.session_flags_2 = (globals.session_flags_2 & ~IMPROVED) | this.improved
    this.game.asides = undefined
    this.mod.remove()
    this.undo()
    // Nobody can end a pause any more
    if (this.isSilent) this.game.events.tell('resume_sounds')
  }

  /**
   * The order that waits goes to the server, and happens now if it comes in time for the next turn. Call it
   * where the engine has read its input, more than once in a turn if there is more.
   */
  give(): void {
    this.game.stepBox()
    this.giveWaiting()
  }
  private giveWaiting(): void {
    const { game, shown } = this
    const { address, command } = game.waitingOrder
    if (!command) return
    const packet = game.engine.bytes.slice(address, address + ORDER)
    game.engine.bytes.fill(0, address, address + ORDER)
    if (this.watches) return
    const next = shown.turn + 1
    if (!ALLOWED.has(command) || this.behind > GAP) return this.log.lost(next, packet, false)
    const at = this.now()
    const inTime = this.starts.length ? Math.ceil((at - this.latest) / TURN) : 0
    // Without news nobody knows how far the server is. And no order comes before an older one
    const most = this.closed + MOST_AHEAD + 1
    this.send(packet, Math.max(next, this.closed + 1, Math.min(inTime, most), this.lastOwn))
  }
  /** The next order of the player, for this turn. */
  private send(packet: Uint8Array, turn: number): void {
    const { seat, shown } = this
    const [next, command, at] = [shown.turn + 1, packet[COMMAND]!, this.now()]
    new DataView(packet.buffer).setUint32(0, turn, true)
    this.track?.given(turn)
    // Without a line it waits for the next one, so that none overtakes an older one
    if (!this.isCut) this.tells.send(packet)
    this.log.given(turn, command, turn - next)
    const waits = turn > next
    const order = { seat, packet, turn, at, old: this.isCut, sent: !this.isCut }
    this.given.push(order)
    if (waits && command === CAST) this.announceCast(packet[SPELL]! >> 3, turn)
    if (waits || this.choice.isEarly) this.showChoice(turn, packet)
    else this.fresh = order
    this.giveOwn()
    this.fresh = undefined
  }
  /** The turn of the last own order, as far as anybody knows. */
  private get lastOwn(): number {
    const last = this.given.at(-1)
    return last ? this.turnOf(last) : this.lastTurn
  }
  /** Never closed already, and never before an older one, to which the server may have given a later turn. */
  private turnOf({ turn }: Given): number {
    return Math.max(turn, this.closed + 1, this.lastTurn)
  }

  /**
   * A cast that waits for its turn: the Shaman calls out at once, and there is a shot less on the button. Her turn
   * does not tell it again. While she casts already, nothing comes of another one.
   */
  private announceCast(spell: number, turn: number): void {
    const { game, seat } = this
    const { cast_cooldown, shaman } = game.tribe(seat)
    if (cast_cooldown || !shaman) return
    this.castTurn = turn
    if (game.waitingCast) return
    game.waitingCast = spell
    this.early(turn, () => game.events.tell('play_sound', shaman, OWN_CASTS + spell, 0))
  }

  /** An order that waits shows at once whom the player has chosen. */
  private showChoice(turn: number, packet: Uint8Array): void {
    const { choice, game, seat } = this
    const chooses = choiceOf(packet)
    if (chooses === 'stays') game.engine.call('clear_staged_orders', game.tribe(seat).address)
    else if (chooses && chooses !== 'goes on')
      this.early(turn, () => choice.early(() => this.carryOut({ seat, packet: chooses })))
  }
  /** What the picture shows before its turn. */
  private early(turn: number, shows: () => void): void {
    this.plays = 'shown'
    this.turnNow = turn
    this.isEarly = true
    shows()
    this.tellSounds()
    this.isEarly = false
    this.plays = undefined
  }

  /**
   * The orders of the next turn that the shown game has not carried out. The server may have moved one here from a turn
   * in which that is done already.
   */
  private undone(turn: number): Order[] {
    const done = [...this.shown.done].flatMap(([at, all]) =>
      at === turn ? all : without(all, this.due(at))
    )
    return without(this.due(turn), done)
  }

  /** Own orders for the next turn that the shown game has not carried out. */
  private giveOwn(): void {
    const { choice, seat, shown } = this
    const turn = shown.turn + 1
    const done = shown.done.get(turn) ?? []
    const rest = this.undone(turn).filter(one => one.seat === seat)
    if (!rest.length && !choice.isEarly) return
    shown.done.set(turn, [...done, ...rest])
    this.run('shown', turn, () => rest.forEach(one => this.carryOut(one)))
  }

  /** What goes around the engine, see `end`. */
  private listen(): () => void {
    const { events, engine } = this.game
    const { mod } = this
    if (this.watches) tieHands(mod, () => this.plays !== undefined)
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
          // With nobody's eyes there is no panel for the mana to fly to
          if (
            this.isFree ? name !== 'unlock_input' : this.watches && name === 'begin_result_camera'
          )
            return
          const given = [...call.args]
          if (this.isRecent) this.later.push(() => engine.call(name, ...given))
        },
      })
    // That somebody has left. The page says it, and not while it catches up
    mod.hook('show_status_text', { before: call => void (call.skip ||= Boolean(this.plays)) })
    // Whose name stands before "Paused": the engine takes a wrong one
    mod.hook('change_display_setting', {
      after: ({ args: [what, seat] }) => {
        const { pause_line } = this.game.globals
        if (what === PAUSES && seat !== this.seat)
          this.game.view('status_line', pause_line).tribe = seat!
      },
    })
    // They step in the turns, but stand only in the shown game
    for (const name of ['open_activity_panel', 'validate_info_panels'] as const)
      mod.hook(name, {
        before: call => void (call.skip = this.plays !== undefined && this.plays !== 'shown'),
      })
    // Without a place for it, the engine lets a message be
    mod.hook('add_message', {
      replace: (original, kind) =>
        this.isFree || (this.plays && !this.isRecent) ? -1 : original(kind),
    })
    // The spell or building of a Stone Head flies into the panel of its player
    mod.hook('start_reward_flight', { before: call => void (call.skip ||= this.isFree) })
    mod.hook('defeat_tribe', {
      after: ({ args: [tribe] }) => {
        const isShown = this.plays === 'shown'
        this.once([`beaten ${tribe}`], () => {
          if (!isShown) this.later.push(() => (this.game.globals.sky_flash_counter = FLASHES))
        })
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
      (id, byLightning) => {
        const guess = this.guess!
        guess.held.add(id)
        if (byLightning) guess.struck ||= this.turnNow
      }
    )
    // This order has only the number of its target. What is next to it is left from an older order, as
    // `write_staged_order` lets it be, and the engine tells attack groups apart by both together. The orders that
    // are being given belong to the screen of their player, so on his computer it can be something else
    mod.hook('fill_order', {
      before: ({ command, target }) => {
        if (command === ATTACK) this.game.engine.data.setUint16(target + 2, 0, true)
      },
    })
    // Only the computer of the owner has them, so a click takes one away without an order
    mod.hook('free_guard_post', {
      before: ({ post: { address, x, y } }) => {
        if (this.plays || address === this.game.globals.guard_post_preview) return
        const turn = Math.max(this.turn, this.certainTurn, this.redone?.turn ?? 0) + 1
        this.freed.push({ turn, x, y })
      },
    })
    mod.on('tick', turn => {
      this.tickedAt = this.now()
      const ticks = this.ticks.get(this.turn)
      if (ticks) ticks.count++
      this.log.tick()
      if (!turn) this.work()
    })
    const tell = events.tell
    events.tell = (name, ...given) => {
      if (this.isFree && name === 'play_sound' && !(given[1] = forAll(given[1]!))) return
      if (!this.plays) {
        // It comes from a tick. A better guess may have told of this march already. A splash belongs to the picture:
        // it is made while the water is drawn, and what he never saw makes none
        const isOld = () => isMarch(name, given) && !this.isNew(...this.signOf(name, given))
        if (!this.away && !isOld()) tell.call(events, name, ...given)
        return
      }
      if (UNHEARD.has(name)) return
      if (isOfScreen(name, given)) {
        if (this.plays === 'shown') tell.call(events, name, ...given)
        return
      }
      // The game on the screen says it, see `hearPause`
      if (PAUSE_SOUNDS.includes(name)) return
      const { turnNow: turn } = this
      const sign = this.signOf(name, given)
      const says = () => {
        if (name !== 'play_sound' || !this.isTooFar(turn)) tell.call(events, name, ...given)
      }
      const maker = given[MAKER.get(name) ?? -1]
      if (!maker) return this.once(sign, says)
      const was = engine.bytes.slice(maker, maker + OBJECT)
      this.sounds.push(() => {
        // What is gone with its turn makes no sound, also in a game on one computer
        if (name === 'play_sound' && this.isStill(maker, was)) given[2] = given[2]! | OUTLIVES
        this.once(sign, () => this.asItWas(maker, was, says))
      })
    }
    const { announceCast, hurryOrder } = this.game
    this.game.hurryOrder = () => this.give()
    this.game.announceCast = spell => this.announceCast(spell, this.turn + 2)
    return () => {
      events.tell = tell
      Object.assign(this.game, { announceCast, hurryOrder, waitingCast: 0 })
    }
  }

  private isTooFar(turn: number): boolean {
    if (this.isEarly) return false
    const now = this.now()
    // The picture stands still until the certain game is there, and jumps then
    const jumps = now - this.tickedAt < NOBODY_LOOKS && this.jumps(now)
    const far = Math.abs((jumps ? this.goal(now) : this.turn) - turn)
    const late = this.watches ? 0 : this.closed - turn
    return Math.max(far, late) > Math.max(TOO_FAR, this.trip / TURN + LATER_THAN_LINE)
  }

  private tellSounds(): void {
    for (const tell of this.sounds.splice(0)) tell()
  }
  /** Whether the same thing, or person, is still there. One that is gone has no class. */
  private isStill(object: number, was: Uint8Array): boolean {
    const { class: kind, model, flags2 } = this.game.view('object', object)
    return kind !== 0 && kind === was[CLASS] && model === was[CLASS + 1] && !(flags2 & IS_GONE)
  }
  /** What makes a sound can be gone when it is told, or its place belongs to something else. */
  private asItWas(object: number, was: Uint8Array, does: () => void): void {
    const { bytes } = this.game.engine
    const now = bytes.slice(object, object + OBJECT)
    bytes.set(was, object)
    does()
    bytes.set(now, object)
  }

  /** The sound rests as long as the game on the screen, also if the match goes back and that pause never was. */
  private hearPause(): void {
    if (this.isSilent === this.paused > 0) return
    this.isSilent = this.paused > 0
    this.game.events.tell(PAUSE_SOUNDS[Number(!this.isSilent)]!)
  }

  /** The game that plays a turn now, if it is not certain. */
  private get guess(): Guess | undefined {
    if (this.watches) return
    return this.plays === 'shown' ? this.shown : this.plays === 'redone' ? this.redone : undefined
  }
  /** The same sound of the same object is the same, even if it comes a turn later. */
  private signOf(name: string, given: number[]): Sign {
    const [first, second] = given as [number, number]
    // Another guess can count more or fewer people. Two groups can march side by side, so no place tells them apart
    if (isMarch(name, given)) return [`march ${this.teller(first)?.id}`]
    if (name === 'play_sound') return [`${name} ${second}`, this.teller(first)]
    if (name === 'stop_object_sound') return [`${name} ${first}`, this.teller(second)]
    // A place would not do: each has his own way
    if (name === 'add_footprints') return [`${name} ${this.teller(first)?.id}`]
    return [`${name} ${given.join()}`]
  }
  private teller(object: number): Teller | undefined {
    if (!object) return
    const { data } = this.game.engine
    const [id, x, y] = [0x24, 0x3d, 0x3f].map(at => data.getUint16(object + at, true))
    return { id: id!, x: x!, y: y! }
  }
  /** It is certain, new, and no part of a long gap: nobody wants to hear all of that at once. */
  private get isRecent(): boolean {
    if (this.plays !== 'certain') return false
    return this.watches ? this.turnNow <= this.turn : this.closed - this.turnNow <= GAP
  }
  /** Does this if it was not heard yet. What a better guess tells has to wait until it is on the screen. */
  private once(sign: Sign, does: () => void): void {
    const { redone, turnNow: turn } = this
    if (this.plays !== 'redone') return void (this.isNew(...sign) && does())
    redone!.tells.push(() => {
      this.turnNow = turn
      // Or the certain game has told it meanwhile
      if (turn > this.certainTurn && this.isNew(...sign)) does()
    })
  }
  private isNew(what: string, teller?: Teller): boolean {
    if (this.isEarly) return this.heard.early(what, this.turnNow, teller)
    if (this.plays === 'again' || (this.plays === 'certain' && !this.isRecent)) return false
    if (this.plays === 'certain') return this.heard.isNew(what, this.turnNow, undefined, teller)
    return this.heard.isNew(what, this.plays ? this.turnNow : this.turn, this.shown, teller)
  }

  /** In place of the turn of a game on one computer. */
  private playTurn(): void {
    const now = this.now()
    // The game has counted a turn already
    this.game.milliseconds = this.turn * COUNTED
    this.giveWaiting()
    const next = this.turn + 1
    if (this.starts.length) this.steer(now, next)
    this.work(this.slice, true)
    const stands = this.turn >= this.closed + (this.watches ? 0 : MOST_AHEAD) || this.jumps(now)
    if (stands && !this.told) return
    this.playNext()
    this.track?.next()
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
    const rest = this.undone(turn)
    shown.done.set(turn, [...done, ...rest])
    this.play('shown', turn, rest)
    shown.sums.set(turn, sumOf(this.game.engine))
    shown.turn = turn
    this.glide.turn()
    // Also of one that was lost on its way
    if (turn >= this.castTurn) this.game.waitingCast = 0
  }

  /** The turn that should be on the screen: an order for the next one just comes in time. */
  private goal(now: number): number {
    if (this.told) return this.told.goal ?? this.turn
    if (!this.starts.length) return this.seeks ? this.closed : this.turn
    const goal = Math.floor((now - this.origin) / TURN)
    if (this.watches) return Math.min(goal, this.closed)
    return Math.min(Math.max(goal, this.closed), this.closed + MOST_AHEAD)
  }
  private jumps(now: number): boolean {
    if (this.told) return this.told.goal !== undefined
    if (this.watches) return this.seeks || this.behind > GAP
    const late = this.goal(now) - this.turn
    return late > (this.turn ? GAP : LATE_AT_START) || late < -TOO_EARLY
  }
  /** When turn 0 had to be on the screen. */
  private get origin(): number {
    const first = Math.min(...this.starts)
    return this.watches ? first + WATCHES_BEHIND * TURN : first - this.trip - MARGIN
  }
  /** How far the certain game goes now: to the last closed turn, but not beyond the picture, or that would jump. */
  private last(now: number): number {
    const seen = Math.max(this.certainTurn, this.turn, this.jumps(now) ? this.goal(now) : 0)
    return this.watches ? seen : Math.min(seen, this.closed)
  }
  /** Until when an order for turn 0 came in time. */
  private get latest(): number {
    return Math.min(...this.starts) - this.trip - SPARE
  }
  private steer(now: number, turn: number): void {
    const late = now - this.origin - turn * TURN
    const { behind } = this
    // The camera runs as fast as the turns. So who watches hurries only if there are some
    const hurries = behind > WATCHES_BEHIND && behind <= GAP ? HURRIES : 0
    // While it stands still there is nothing to make good yet
    const stands = this.watches || this.waits || this.jumps(now)
    this.wasFrozen &&= late > 0
    const least = this.wasFrozen ? LEAST : 0
    const rush = stands ? 0 : Math.min(Math.max((late - LATE) / RUSHES, least), RUSH)
    const most = this.watches ? hurries : FASTER + rush
    this.pace = 1 + Math.min(Math.max(late / 1500 + rush, -SLOWER), most)
  }

  /** The orders of a turn: those announced by the server, and own ones that are on their way. */
  private due(turn: number): Order[] {
    const orders = this.orders.get(turn) ?? []
    if (turn <= this.closed || !this.given.length) return orders
    const own = this.given.filter(one => this.turnOf(one) === turn)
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
   * What is to be done behind the picture, for so many milliseconds: the closed turns, a better guess, and in
   * the time that is left the game from the start.
   * The page can call it too, for example while it is hidden. Only in a tick with a turn, `now`, the better
   * guess gets on the screen, because people glide from turn to turn.
   */
  work(time = this.closed - this.certainTurn > GAP ? CATCHES_UP : this.slice, now = false): void {
    const { copies, game } = this
    const { globals, engine } = game
    const real = this.now()
    this.look()
    this.forget(({ at }) => real - at >= LOST_AFTER)
    // For the statistics. In a game on one computer a pause stops the clock of the engine at the end
    if (this.took !== undefined) game.state.level_clock = this.took
    const [jumps, last] = [this.jumps(real), this.last(real)]
    const isRight = !jumps && this.fits(this.shown)
    this.log.minute.isWrong(!isRight)
    if (isRight && this.certainTurn === last) {
      this.redone = undefined
      this.vain = 0
      if (this.replayed === undefined) return
    }
    const began = performance.now()
    const inTime = (times = 1) => performance.now() - began < time * times
    // The one in hand stands in the cells of the shown game and among its objects
    const isBare = this.isBare()
    const holds = globals.pointer_tool === BUILDING_IN_HAND
    if (holds) this.dropPreview()
    this.screen.take()
    copies.shown.take()
    this.away = true
    let replaced = false
    const wasOn = this.hasArmageddon
    engine.guarded(() => {
      let inMemory = 'shown' as keyof Match['copies']
      const change = (to: keyof Match['copies']) => {
        if (inMemory === to) return
        if (inMemory !== 'shown') copies[inMemory].take()
        copies[to].put()
        inMemory = to
      }
      if (this.certainTurn < last) {
        change('certain')
        this.screen.put()
        do this.playCertain()
        while (this.certainTurn < last && inTime())
        this.screen.takeMessages()
      }
      const { shown } = this
      if (this.certainTurn === last && (jumps || !this.fits(shown))) {
        let { redone } = this
        if (!redone || !this.fits(redone) || redone.turn === this.certainTurn) {
          if (inMemory === 'certain') copies.certain.take()
          else copies.certain.put()
          inMemory = 'redone'
          if (redone) this.vain++
          this.redone = redone = new Guess()
          redone.turn = this.certainTurn
        } else change('redone')
        const goal = jumps ? this.goal(real) : shown.turn
        const times = this.vain > IN_VAIN ? this.vain : Math.min(1 + this.vain, MORE)
        while (redone.turn < goal && inTime(times)) {
          this.playTicks('redone', redone.turn)
          const turn = ++redone.turn
          const orders = this.due(turn)
          redone.done.set(turn, orders)
          this.play('redone', turn, orders)
          redone.sums.set(turn, sumOf(engine))
        }
        replaced = now && redone.turn >= goal
        if (replaced) this.playTicks('redone', redone.turn)
      } else this.redone = undefined
      if (this.replayed !== undefined && this.certainTurn === last) {
        change('again')
        do this.replay(this.replayed)
        while (this.replayed !== undefined && inTime())
      }
      change(replaced ? 'redone' : 'shown')
    })
    this.away = false
    this.screen.put()
    if (replaced) {
      // The own orders after it need the pause that this guess has left
      this.paused = globals.session_flags & PAUSED
      this.replace(isBare)
      this.rightUntil = last
    }
    game.milliseconds = this.turn * COUNTED
    if (holds) engine.call('update_placement_preview')
    this.lockInput(replaced && !wasOn)
    globals.status_flags = (globals.status_flags & ~PAUSED) | this.paused
    this.hearPause()
    for (const one of this.later.splice(0)) one()
  }

  /**
   * An Armageddon takes the input and the panel from the player. That stays when the match goes back, and the
   * match can go back before its beginning, or get there behind the picture. Who has lost is free again. Who
   * watches is always free, but the camera goes there with him, also if he has just `jumped` into it.
   */
  private lockInput(jumped: boolean): void {
    const { engine, globals } = this.game
    const on = this.hasArmageddon
    if (this.watches && jumped) engine.call('restore_armageddon_view')
    const locks = on && !this.over && !this.watches
    if (locks === ((globals.input_lock_owners & ITS_LOCK) !== 0)) return
    if (locks) return void engine.call('restore_armageddon_view')
    if (!on) this.showPanel(!this.isFree)
    engine.call('unlock_input', ITS_LOCK)
  }

  private get hasArmageddon(): boolean {
    return (this.game.state.game_flags & ARMAGEDDON) !== 0
  }

  private dropPreview(): void {
    this.game.engine.call('clear_placement_preview')
    this.game.engine.call('clear_guard_post_preview')
  }

  /** The better guess is in memory, and takes the place of the shown game. */
  private replace(isBare: boolean): void {
    const old = this.copies.shown.image[0]!.content
    const { turn, held } = this.shown
    const before = { turn, held, asides: new Map(this.game.asides) }
    this.shown = this.redone!
    this.redone = undefined
    this.vain = 0
    // Splashes that come along are made anew, but have been heard
    this.away = true
    this.screen.bringAlong(old)
    this.away = false
    if (this.watches) showOwn(this.game)
    // Who goes back wants to see all where they were
    if (this.seeks) this.glide.end()
    else this.glide.correct(old, turn - this.rightUntil)
    this.seeks = false
    this.log.corrected(old, before)
    this.track?.better(this.turn)
    this.plays = 'shown'
    for (const tell of this.shown.tells.splice(0)) tell()
    this.plays = undefined
    this.choice.replaced(old, this.lastOwn > this.turn)
    this.giveOwn()
    this.fillHand(isBare)
  }
  /** Somebody is selected and the hand is empty, as the engine leaves it after some ways through the world view. */
  private isBare(): boolean {
    const { engine, globals, player } = this.game
    return !globals.pointer_tool && engine.call('count_selected_people', player.address) > 0
  }
  /**
   * Those whom he has let go are selected again when that order was lost. The engine then fills his hand by itself.
   * `wasBare`: the hand was empty beside them before, so it stays empty.
   */
  private fillHand(wasBare: boolean): void {
    const { engine, globals, player } = this.game
    if (!globals.pointer_tool && !wasBare) engine.call('set_pointer_tool', 0, player.address)
  }

  /** The next closed turn, in the game that is certain. */
  private playCertain(): void {
    const { shown, redone } = this
    this.playTicks('certain', this.certainTurn)
    const turn = ++this.certainTurn
    this.play('certain', turn, this.due(turn))
    // Half of the time while he catches up, and nobody has seen those turns
    const sum = this.watches && turn > shown.turn && turn % SUMS ? 0 : sumOf(this.game.engine)
    for (const guess of [shown, redone]) {
      if (!guess || guess.turn < turn) continue
      const isSameTurn = guess.sums.get(turn) === sum && guess.struck !== turn
      if (!isSameTurn || !isSameList(guess.done.get(turn), this.due(turn))) guess.wrong = true
      // What a wrong one has done stays, see `undone`
      else guess.done.delete(turn)
      guess.sums.delete(turn)
    }
    if (!shown.wrong && shown.turn >= turn) this.rightUntil = turn
    this.settle(turn)
    this.frames?.keep(turn, this.out)
    if (turn % SUMS) return
    this.heard.clean(turn)
    // A game that is about to be replaced says nothing
    if (this.closed - turn >= SUMS || this.out[this.seat] || this.replayed !== undefined) return
    this.tells.send(new Uint8Array(Uint32Array.of(turn, sum).buffer))
    this.log.summed(turn, sum)
  }

  /** The next turn of the game from the start. When it is there, it is the certain one. */
  private replay(turn: number): void {
    const { copies, certainTurn } = this
    if (turn < certainTurn) {
      this.playTicks('again', turn)
      this.play('again', ++turn, this.due(turn))
    }
    this.replayed = turn
    if (turn < certainTurn) return
    copies.again.take()
    ;[copies.certain, copies.again] = [copies.again, copies.certain]
    this.replayed = undefined
    // What was guessed until now comes from the other one
    this.shown.wrong = true
    if (this.redone) this.redone.wrong = true
  }

  /** Who has won, and who is out. Nothing but a certain turn decides that. */
  private settle(turn: number): void {
    const { game, result } = this
    this.over = game.globals.session_flags & RESULT
    if (this.watches) this.settleAll(turn)
    else if (this.over && !result) {
      const won = (this.result = this.over & WON ? 'won' : 'lost')
      this.took = turn * COUNTED - game.state.level_clock
      this.later.push(() => this.tells.ended?.(won))
    }
    for (let seat = 0; seat < game.state.tribe_count; seat++) {
      const { active, defeat_timer } = game.tribe(seat)
      // The engine leaves his own tribe to a player who has gone
      const left = this.due(turn).some(one => one.seat === seat && one.packet[COMMAND] === GONE)
      if (this.out[seat] || (active && !defeat_timer && !left)) continue
      this.out[seat] = true
      this.later.push(() => this.tells.out?.(seat))
    }
  }

  /** Who has won, for somebody who watches. The engine only says it to a player. */
  private settleAll(turn: number): void {
    const { game } = this
    if (this.winners) return
    const all = [0, 1, 2, 3]
    const winners = all.filter(seat => game.tribe(seat).flags2 & HAS_CELEBRATED)
    if (!winners.length && all.some(seat => this.lives(seat))) return
    this.winners = winners
    this.took = turn * COUNTED - game.state.level_clock
    this.later.push(() => this.tells.over?.(winners))
  }

  /** One turn of the game that is in memory. */
  private play(which: keyof Match['copies'], turn: number, orders: Order[]): void {
    const { game } = this
    const { globals, engine, state } = game
    const began = performance.now()
    this.run(which, turn, () => {
      for (const order of orders) this.carryOut(order)
      for (const post of this.freed) if (post.turn === turn) this.free(post)
      globals.turn_played = 1
      game.milliseconds = turn * COUNTED
      state.order_turn = turn + 1
      if (!(globals.session_flags & NO_SCRIPTS)) engine.call('process_tribes')
      engine.call('step_countdown')
      // Shift+Escape has ended an Armageddon, but only on this computer
      if (state.armageddon) engine.data.setUint8(state.armageddon + 0x8a, 0)
      // The same number in each guess, whatever was drawn before. The engine gives each object its own from it
      if (!(globals.session_flags & PAUSED))
        state.random = ((this.plan.seed ?? 0) + Math.imul(turn, 0x9e3779b1)) >>> 0
      engine.call('main_loop_inner')
    })
    this.log.minute.cost(performance.now() - began)
  }

  /** Something that belongs to a turn. */
  private run(which: keyof Match['copies'], turn: number, work: () => void): void {
    const { game } = this
    const { globals } = game
    const isBare = this.isBare()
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
    this.tellSounds()
    if (which === 'shown') {
      if (this.choice.after(this.lastOwn > turn)) this.fillHand(isBare)
      this.paused = globals.session_flags & PAUSED
    }
    // A guess may see a victory that never comes, and it is never that of somebody who watches
    if (which === 'shown' || which === 'redone' || this.watches)
      globals.session_flags = (globals.session_flags & ~RESULT) | this.over
    this.plays = undefined
    if (which === 'shown') this.hearPause()
  }

  private carryOut(order: Order): void {
    const { seat, packet } = order
    const { game, screen } = this
    const { engine } = game
    const tribe = game.tribe(seat)
    if (this.plays === 'shown' && seat === this.seat && packet[COMMAND] === CAST)
      game.waitingCast = 0
    if (!tribe.active || !mayGive(game, seat, packet)) return
    if (packet[COMMAND] === GONE) endReturn(game, seat)
    // Who watches has given none of them, also when he sees the match as this player does. But with his eyes a spell
    // has the voice of the Shaman, and the others get a message
    const { player_tribe } = game.globals
    if (this.watches && (this.isFree || packet[COMMAND] !== CAST))
      game.globals.player_tribe = seat ^ 1
    // What it does to the interface was there when the player gave it, see `showChoice`, and he has gone on since
    const isOld = seat === this.seat && order !== this.fresh && !this.isEarly
    const keeps = this.plays === 'shown' && isOld && choiceOf(packet) !== undefined
    // The engine takes the building or guard post in his hand from the ground as it changes the tool
    const holds = keeps && game.globals.pointer_tool === BUILDING_IN_HAND
    if (holds) this.dropPreview()
    if (keeps) screen.take()
    const at = engine.address('temp_tribe_command_buffer') + seat * ORDER
    // An order of the player may wait there
    const waits = engine.bytes.slice(at, at + ORDER)
    engine.bytes.set(packet, at)
    engine.data.setUint32(at, 0, true)
    try {
      engine.guarded(() => engine.call('process_tribe_cmd', tribe.address, at))
    } catch (error) {
      // It ends at the same point for all, and the match goes on
      game.complain(error, `order ${packet[COMMAND]}`)
    }
    game.globals.player_tribe = player_tribe
    engine.bytes.set(waits, at)
    if (keeps) screen.put()
    if (holds) engine.call('update_placement_preview')
    countChosen(game, seat)
    if (seat !== this.seat || packet[COMMAND] !== PLACE_POST) return
    // It counts later than the player saw it, and he may have taken the guard post away in between
    const seen = new DataView(packet.buffer, packet.byteOffset).getUint32(0, true)
    for (const post of this.freed) if (post.turn > seen && post.turn < this.turnNow) this.free(post)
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

  /** What the ticks after this turn have changed of people and things in the shown game. */
  private playTicks(which: keyof Match['copies'], turn: number): void {
    const { globals, engine } = this.game
    const ticks = this.ticks.get(turn)
    // Always as often, also if the turn was never on the screen. Or the lists of two players go different ways
    for (let i = 0; i < TICKS; i++) this.tellMarches(which, turn)
    if (!ticks) return
    globals.frame_counter = ticks.frame
    const draw = drawing(this.game, this.copies.shown.image[0]!.content)
    for (let i = 0; i < ticks.count; i++) {
      if (i) globals.frame_counter++
      draw()
      engine.call('step_animations')
    }
    const next = this.ticks.get(turn + 1)
    if (!next) return
    globals.frame_counter = next.frame
    globals.cosmetic_random = next.random
  }

  /**
   * An attack group comes near its goal, and a voice says how large it is. That takes the group off the list, so
   * each game has to do it.
   */
  private tellMarches(which: keyof Match['copies'], turn: number): void {
    this.plays = which
    this.turnNow = turn
    this.game.engine.call('announce_combat_marches')
    this.tellSounds()
    this.plays = undefined
  }
}

/** Nobody listens to the first, and it comes for thousands of cells. A match is not saved. */
const UNHEARD = new Set(['rebuild_globe_tile', 'autosave'])

/**
 * Sounds that the screen of a player decides about, and no turn does: he takes people into his hand, somebody does not
 * find his way just after a click, and what a random number of the screen lets wild people and Preachers say. Another
 * guess, and the certain game, would decide about them again. So they come from the turns that he sees.
 */
const OF_SCREEN = new Set([0x62, 0xe1, 0xe2, 3, 4, 0x16, 0xbe, 0xbf, 0x33, 0xbd])
/** The noise of battle is counted anew in each turn. */
const isOfScreen = (name: string, [, cue]: number[]) =>
  name === 'update_fight_sounds' || (name === 'play_sound' && OF_SCREEN.has(cue!))

/** The voice for an attack group near its goal. A tribe that has won cheers with the last of them, at no place. */
const isMarch = (name: string, [object, cue]: number[]) =>
  name === 'play_sound' && object !== 0 && cue! >= MARCHES && cue! <= LARGE_MARCH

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
