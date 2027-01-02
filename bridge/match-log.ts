/**
 * What one player saw of a match and what he did, for reports. The orders say what really happened, see
 * match-file.ts. This says why it looked different to him: his line, what jumped when the match went back, and
 * what came of his clicks. It changes nothing. Of each kind it keeps so many that a match of any length fits.
 */
import type { Aside, Game } from './game.ts'
import type { Match } from './match.ts'
import { looksDead } from './match-deaths.ts'
import { MinuteLog } from './match-minute.ts'

/** Milliseconds since the page has the match, and the turn on the screen. */
interface Moment {
  at: number
  turn: number
}
/** Something that kept him from playing. */
export interface Trouble extends Moment {
  /**
   * `line`: the line to the server is gone. `waits`: nothing comes from it, and the picture stands still. `behind`:
   * the picture stands still until the match has caught up. `hidden` and `stood`: the page has no ticks, because
   * nobody sees it, or the computer does something else.
   */
  what: 'line' | 'waits' | 'behind' | 'hidden' | 'stood'
  /** How long. Without it: until the file was made. */
  ms?: number
}
/** A picture that the player has seen: its turn, who was drawn beside his place, and whose death was held back. */
export interface Drawn {
  turn: number
  asides: ReadonlyMap<number, Aside>
  held: ReadonlySet<number>
}
/**
 * A person or Shaman who had to be somewhere else than he was drawn. `far` counts as places on the map do, 512 to a
 * cell. He glides there, see match-glide.ts, or it was too far for that and he `jumps`.
 */
interface Way {
  seat: number
  far: number
  jumps?: boolean
}
/**
 * A better guess has taken the place of the picture, and somebody was elsewhere in it, or had another life. A Shaman
 * whose death was held back is dead in it, and that is no mistake.
 */
export interface Correction {
  /** The turn on the screen, and how far that was ahead of the server. */
  turn: number
  ahead: number
  /** People who were elsewhere, those of them who jump, and those who were in only one of the two pictures. */
  moved: number
  jumped: number
  changed: number
  /** Who had to go the farthest. No Wildman: a better guess has them born in another place. */
  most?: Way & { id: number; model: number }
  /** Those Shamans that were different: where, and her life before and after. 0: dead, or not there. */
  shamans?: (Way & { life: [before: number, after: number] })[]
}
/** A key, a button of the mouse, a finger or the wheel. */
export interface Press extends Moment {
  /** `left`, `middle`, `right`, `touch`, `wheel`, or the place of the key, such as `KeyP`. */
  what: string
  /** In pixels of the window: where it went down, and where it came up. */
  place?: [x: number, y: number]
  to?: [x: number, y: number]
  /** How long it was down, 0 for a key, and how far the wheel has turned. */
  ms?: number
  way?: number
  /** It was for a button or window of the page or for the menu, not for the match. */
  onPage?: boolean
  /** `pointer_tool` and how many were selected before it, and that the game took no input. */
  hand?: number
  selected?: number
  locked?: boolean
  /** The game has got it. On the world: with the place on the map, and the person there. */
  heard?: boolean
  onWorld?: boolean
  ground?: [x: number, y: number]
  person?: number
  /** The orders that came of it: the turn in which he saw each, its command, and so many turns it had to wait. */
  orders?: [turn: number, command: number, waited?: number][]
}
export interface Seen {
  /** How old the match was when his page came to it. More than 0 if it was loaded again, or he came later. */
  from: number
  /** The way to the server and back in milliseconds: the one in the middle for each second of the match. */
  ways: (number | null)[]
  troubles: Trouble[]
  /** The largest ones, and how many there were. */
  corrections: Correction[]
  corrected: number
  /** His orders that never counted: when he saw them, and whether they were sent at all. */
  lost: { turn: number; sent: boolean; packet: number[] }[]
  /** The sums that the page has sent, and the turns of which the server has said that the games differ. */
  sums: [turn: number, sum: number][]
  differs: number[]
  /** The last ones. */
  presses: Press[]
}

/** Entries of a list, and of the presses: a busy player makes three in a second. A match has four hours. */
const [MOST, PRESSES] = [4000, 1500]
/** So many turns are a gap, and what is different after it is no correction. See `GAP` in match.ts. */
const GAP = 24
/** So far nobody walks in a turn. */
const STEP = 112
/** So many ticks after a press the game has it, or it was for the page. */
const WAITS = 6
/** Milliseconds without a tick, after the end of a press for its orders, and between two events of a wheel. */
const [STANDS, BELONGS, TURNS_ON] = [400, 500, 300]

/** In the state: the tribes with the Shaman, and the objects with class and model, `state`, tribe, place and life. */
const STATE = 0x89d178
const [TRIBES, TRIBE, SHAMAN] = [80, 3173, 0x89d]
const [OBJECTS, OBJECT, PEOPLE_END] = [0x432b0, 179, 1840]
const [KIND, DOES, OWNER, PLACE, LIFE] = [0x2a, 0x2c, 0x2f, 0x3d, 0x6e]
const PERSON = 1
/** Class and model of a Wildman. */
const WILDMAN = 0x101
/** The order for a cast. */
const CAST = 0x51

export class MatchLog {
  readonly seen: Seen = {
    from: 0,
    ways: [],
    troubles: [],
    corrections: [],
    corrected: 0,
    lost: [],
    sums: [],
    differs: [],
    presses: [],
  }
  /** The same in few numbers, for the records of the server. */
  readonly minute: MinuteLog
  private readonly game: Game
  private readonly match: Match
  private readonly now: () => number
  private readonly began: number
  /** Those that have not ended. */
  private readonly open = new Map<Trouble['what'], Trouble>()
  /** The last tick, and whether the page was hidden since. */
  private last: Moment = { at: 0, turn: 0 }
  private wasHidden = false
  /** When something has come from the server. */
  private came: Moment | undefined
  /** All ways of a second. */
  private trips: { second: number; all: number[] } | undefined
  /** Those that are down, and those that the game has not got yet, with the ticks since then. */
  private readonly down = new Map<string, Press>()
  private readonly waiting = new Map<Press, number>()
  /** The last one with a place, the last key, the click that the game has got last, and what orders come of now. */
  private pointer: Press | undefined
  private key: Press | undefined
  private click: Press | undefined
  private press: Press | undefined

  constructor(game: Game, match: Match, now: () => number) {
    this.game = game
    this.match = match
    this.now = now
    this.began = now()
    this.minute = new MinuteLog(now)
  }
  private get at(): number {
    return Math.round(this.now() - this.began)
  }

  /** The page has measured the way to the server and back. `isBetter`: the last one was none, see `measured`. */
  way(trip: number, isBetter: boolean): void {
    this.minute.way(trip, isBetter)
    const second = Math.floor(this.match.closed / 12)
    if (this.trips?.second !== second) this.trips = { second, all: [] }
    const { all } = this.trips
    if (isBetter) all.pop()
    all.push(Math.round(trip))
    this.seen.ways[second] = all.toSorted((a, b) => a - b)[(all.length - 1) >> 1]!
  }

  /** Something has come from the server. */
  hears(): void {
    const { closed, turn } = this.match
    this.minute.heard()
    // The first message has all that was before
    if (!this.came && closed > GAP) this.seen.from = closed
    this.is('line', false)
    this.came = { at: this.at, turn }
  }
  /** The page finds out that the line is gone. That can take seconds. */
  breaks(): void {
    this.minute.count('broke')
    this.is('line', true, this.came)
  }
  /** It is so from now on, or no longer. */
  private is(what: Trouble['what'], on: boolean, since = this.last): void {
    const one = this.open.get(what)
    if (on === Boolean(one)) return
    if (one) {
      one.ms = this.at - one.at
      this.open.delete(what)
    } else this.open.set(what, this.trouble({ what, ...since }))
  }
  private trouble(one: Trouble): Trouble {
    keep(this.seen.troubles, one)
    return one
  }
  hidden(): void {
    this.wasHidden = true
  }
  tick(): void {
    const { at, last, match } = this
    const { turn } = match
    this.minute.tick(turn, match.closed, match.waits)
    if (at - last.at > STANDS)
      this.trouble({ ...last, what: this.wasHidden ? 'hidden' : 'stood', ms: at - last.at })
    this.wasHidden = false
    this.last = { at, turn }
    this.is('waits', match.waits)
    this.is('behind', match.behind > GAP)
    for (const [press, ticks] of this.waiting)
      if (ticks < WAITS) this.waiting.set(press, ticks + 1)
      else this.waiting.delete(press)
  }

  /** `old` is the state of the picture `before`. Now the one in memory is on the screen. */
  corrected(old: Uint8Array, before: Drawn): void {
    const { game } = this
    const { turn, closed, plan } = this.match
    const turns = Math.abs(turn - before.turn)
    if (turns > GAP) return
    this.minute.count('skipped', turns)
    const { data } = game.engine
    const was = new DataView(old.buffer, old.byteOffset)
    const is = new DataView(data.buffer, STATE)
    const step = STEP * (1 + turns)
    const idOf = (at: number) => (at - OBJECTS) / OBJECT
    /** From where he was drawn, and 0 if he only walks, or still glides because of the last guess. */
    const far = (from: number, to = from) => {
      const x = was.getUint16(from + PLACE, true) - is.getUint16(to + PLACE, true)
      const y = was.getUint16(from + PLACE + 2, true) - is.getUint16(to + PLACE + 2, true)
      if ((!x && !y) || lengthOf(x, y) <= step) return 0
      const aside = before.asides.get(idOf(from))
      const way = aside ? lengthOf(x + aside.x, y + aside.y) : lengthOf(x, y)
      return way > step ? Math.round(way) : 0
    }
    const jumps = (at: number) => !game.asides?.has(idOf(at))
    const lifeOf = (state: DataView, at: number) =>
      !at || looksDead(state.getUint8(at + DOES), state.getUint8(at + DOES + 1))
        ? 0
        : Math.max(state.getInt16(at + LIFE, true), 1)
    let [moved, jumped, changed, most, who] = [0, 0, 0, 0, 0]
    for (let id = 1; id < PEOPLE_END; id++) {
      const at = OBJECTS + id * OBJECT
      const kind = was.getUint16(at + KIND, true)
      const now = is.getUint16(at + KIND, true)
      const isSame = kind === now && was.getUint8(at + OWNER) === is.getUint8(at + OWNER)
      if (before.held.has(id) && !(isSame && lifeOf(is, at))) continue
      if ((kind & 255) !== PERSON || !isSame) {
        if ((kind & 255) === PERSON || (now & 255) === PERSON) changed++
        continue
      }
      const way = far(at)
      if (!way) continue
      moved++
      if (jumps(at)) jumped++
      if (way > most && now !== WILDMAN) [most, who] = [way, at]
    }
    const shamans: Correction['shamans'] = []
    for (let seat = 0; seat < 4; seat++) {
      if (plan.empty?.includes(seat)) continue
      const [first, second] = [was, is].map(state => {
        const at = state.getUint32(TRIBES + seat * TRIBE + SHAMAN, true) - STATE
        // 0, or anything after an error
        return at > OBJECTS && at < OBJECTS + PEOPLE_END * OBJECT ? at : 0
      }) as [number, number]
      const life: [number, number] = [lifeOf(was, first), lifeOf(is, second)]
      if (!life[1] && before.held.has(idOf(first))) continue
      const way = first && second && far(first, second)
      if (!way && life[0] === life[1]) continue
      shamans.push({ seat, far: way, life, ...(way && jumps(second) && { jumps: true }) })
    }
    const [seat, model] = [is.getUint8(who + OWNER), is.getUint8(who + KIND + 1)]
    this.minute.corrected(turn, { moved, jumped, changed }, [most, seat, model])
    if (!moved && !changed && !shamans.length) return
    this.seen.corrected++
    const all = this.seen.corrections
    all.push({
      turn,
      ahead: turn - closed,
      moved,
      jumped,
      changed,
      ...(who && {
        most: { seat, far: most, id: idOf(who), model, ...(jumps(who) && { jumps: true }) },
      }),
      ...(shamans.length && { shamans }),
    })
    if (all.length < MOST) return
    // The large ones stay
    const large = all.splice(0).toSorted((a, b) => sizeOf(b) - sizeOf(a))
    all.push(...large.slice(0, MOST / 2).toSorted((a, b) => a.turn - b.turn))
  }

  /**
   * An order of the player goes out for this turn, and has to wait so many for it. Only a click makes a cast, but
   * that can wait for a hit, see `carryOut` in at-once.ts. By then he may have pressed something else.
   */
  given(turn: number, command: number, waits = 0): void {
    if (waits) this.minute.count('waited')
    const press = this.belongs(command === CAST ? this.click : this.press)
    if (press) (press.orders ??= []).push(waits ? [turn, command, waits] : [turn, command])
  }
  lost(turn: number, packet: Uint8Array, sent = true): void {
    this.minute.count('lost')
    keep(this.seen.lost, { turn, sent, packet: [...packet] })
  }
  summed(turn: number, sum: number): void {
    keep(this.seen.sums, [turn, sum])
  }
  differs(turn: number): void {
    keep(this.seen.differs, turn)
  }

  /** Something goes down, or the wheel turns. */
  pressed(what: string, more: Partial<Press>): void {
    const { at } = this
    const last = this.seen.presses.at(-1)
    if (what === 'wheel' && last?.what === what && at - last.at - last.ms! < TURNS_ON) {
      last.ms = at - last.at
      last.way! += more.way!
      return
    }
    const one: Press = { turn: this.match.turn, at, what, ...more }
    keep(this.seen.presses, one, PRESSES)
    if (what === 'wheel') return
    this.press = one
    if (!one.place) return void (this.key = one)
    this.down.set(what, (this.pointer = one))
    if (!one.onPage) this.waiting.set(one, 0)
  }
  /** It comes up again. */
  released(what: string, to: [x: number, y: number]): void {
    const press = this.down.get(what)
    if (!press) return
    this.down.delete(what)
    this.press = this.pointer = press
    press.to = to
    press.ms = this.at - press.at
    // The tap of a finger is a click only now
    if (!press.onPage && !press.heard) this.waiting.set(press, 0)
  }
  /**
   * The game gets a click: `what` goes down, or the last one comes up. More than one can wait for it after a
   * moment in which the page stood still, and it gets them in their order.
   */
  clicked(what: string | undefined, more: Partial<Press>): void {
    if (what) {
      const next = [...this.waiting.keys()].find(one => one.what === what || one.what === 'touch')
      if (next) this.waiting.delete(next)
      this.click = next ?? this.pointer
    }
    this.press = this.click
    this.heard(more)
  }
  /** The game gets the last key, maybe after others have come. */
  keyed(): void {
    this.press = this.key
    this.heard()
  }
  private heard(more: Partial<Press> = {}): void {
    const press = this.belongs()
    if (press) Object.assign(press, more, { heard: true })
  }
  /** The press that something comes of now. */
  private belongs(press = this.press): Press | undefined {
    if (!press || press.onPage) return undefined
    return press.ms === undefined || this.at - press.at - press.ms < BELONGS ? press : undefined
  }
}

/** The short way around the world. */
const lengthOf = (x: number, y: number) => Math.hypot((x << 16) >> 16, (y << 16) >> 16)

/** The oldest one goes. */
function keep<One>(all: One[], one: One, most = MOST): void {
  if (all.length >= most) all.shift()
  all.push(one)
}

/** How much the player has seen of it. A Shaman who dies or lives again counts most. */
export const sizeOf = ({ most, shamans = [] }: Correction): number =>
  Math.max(
    most?.far ?? 0,
    // Nothing on the map is so far away
    ...shamans.map(({ far, life: [before, after] }) => (!before === !after ? far : 0x10000))
  )
