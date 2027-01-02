/**
 * A match that was played, in place of the match server: the page shows it as to somebody who watches. So far only for
 * us, see app/developer/replay.ts.
 */
import type { MatchFile } from '../../bridge/match-file.ts'
import { ALLOWED } from '../../bridge/match-orders.ts'
import type { Match } from '../../bridge/match.ts'
import type { Room } from '../parts.ts'
import { type Line, type LineTells, type openLine, SEATS, type Told } from './line.ts'

/** Milliseconds of a turn, between two looks at the clock, and that the page may stand still between them. */
const [TURN, LOOK, LONGEST] = [1000 / 12, 30, 200]
/** After the last turn the picture still goes on for so many, because who watches is a little behind. */
const AFTER = 12
/** Bytes of an order, and with its turn and seat. Place of its command, and the one that takes a player out. */
const [ORDER, RECORD, COMMAND, GONE] = [15, 20, 12, 0x1c]
/** The room and the next one. They only have to look like codes. */
export const ROOM = 'replayreplay'

/** The room that shows it. */
type Shown = Pick<Room, 'state' | 'winners'> & { match?: Pick<Match, 'goTo'> | undefined }

/** Minutes and seconds. */
const clock = (turn: number) => {
  const seconds = Math.floor(turn / 12)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** As the server takes them. Somebody else can have made the file. */
export const allowed = (orders: number[][]): number[][] =>
  orders.filter(
    ({ length, 1: seat, [2 + COMMAND]: command }) =>
      length === 2 + ORDER &&
      [0, 1, 2, 3].includes(seat!) &&
      (ALLOWED.has(command!) || command === GONE)
  )

export class Replay {
  readonly file: MatchFile
  private from: number
  private readonly sums: ReadonlyMap<number, number>
  private room: (() => Shown) | undefined
  private tells: LineTells | undefined
  /** All orders up to this turn are told. After a way back they come no second time. */
  private toldTo = 0
  isPaused = false
  private chosen = 1
  /** Time as the match has it: it stands in a pause, in a hidden page and at the end, and can run faster. */
  private time = { real: performance.now(), shown: 0 }
  /** When turn 0 was, in that time. Before the match is there: none. */
  private began: number | undefined
  closed = 0
  /** The turns whose sums were those of the players, and the first one with another. */
  private readonly same = new Set<number>()
  private wrong: number | undefined
  private readonly out = [false, false, false, false]

  /** `from`: the turn to begin with. */
  constructor(file: MatchFile, from = 0) {
    this.file = { ...file, orders: allowed(file.orders) }
    this.sums = new Map(file.sums ?? file.seen?.sums)
    this.from = Math.min(Math.max(from || 0, 0), file.turns)
  }

  /**
   * How fast the page runs. In a pause too, because its menus have to work: the match has `now`, and stands. Nobody
   * wants to miss the end, so from a victory on it is as always.
   */
  get speed(): number {
    return this.isPlaying && !this.stands && !this.room?.().winners ? this.chosen : 1
  }
  private get isPlaying(): boolean {
    return this.room?.().state === 'plays'
  }
  /** After its last turn only a match that somebody has won goes on, to the page with the winner. */
  private get stands(): boolean {
    return this.isPaused || (this.isOver && !this.room?.().winners)
  }
  private get isOver(): boolean {
    return this.began !== undefined && this.turnAt(this.time.shown) >= this.file.turns + AFTER
  }
  private turnAt(time: number) {
    return Math.floor((time - this.began!) / TURN)
  }
  /** The time of the room and of the match. */
  readonly now = (): number => {
    const real = performance.now()
    // A hidden page is asked seldom, and nobody has seen what was in between
    const past = document.hidden ? 0 : Math.min(real - this.time.real, LONGEST)
    this.time.real = real
    this.time.shown += past * (this.isPlaying && this.stands ? 0 : this.speed)
    return this.time.shown
  }

  /** In place of the line to the server. */
  line(room: () => Shown): typeof openLine {
    this.room = room
    return (_, tells): Line => {
      this.began = this.wrong = undefined
      this.closed = this.toldTo = 0
      this.same.clear()
      this.tells = tells
      this.isPaused = false
      this.out.fill(false)
      const looks = setInterval(() => this.look(tells), LOOK)
      setTimeout(() => tells.told(this.told()), 0)
      return {
        open: true,
        say() {},
        // Who watches sends only the sums of his game
        send: bytes => this.compare(bytes),
        close: () => clearInterval(looks),
      }
    }
  }
  private look(tells: LineTells) {
    const now = this.now()
    if (!this.isPlaying) return
    if (this.began === undefined) {
      this.began = now - this.from * TURN
      // "Play again" shows all of it
      this.from = 0
    }
    const closed = Math.min(this.turnAt(now), this.file.turns)
    if (closed <= this.closed) return
    const orders = this.file.orders.filter(([turn]) => turn! > this.toldTo && turn! <= closed)
    this.toldTo = Math.max(this.toldTo, closed)
    const hasGone = this.leave(this.closed, closed)
    this.closed = closed
    const message = new Uint8Array(4 + RECORD * orders.length)
    const view = new DataView(message.buffer)
    view.setUint32(0, closed, true)
    for (const [i, [turn, ...order]] of orders.entries()) {
      view.setUint32(4 + RECORD * i, turn!, true)
      message.set(order, 8 + RECORD * i)
    }
    tells.bytes(message)
    if (hasGone) tells.told(this.told())
  }
  /** Who has left after the first turn, until the other one. */
  private leave(from: number, to: number): boolean {
    const gone = this.file.orders.filter(
      order => order[2 + COMMAND] === GONE && order[0]! > from && order[0]! <= to
    )
    for (const [, seat] of gone) this.out[seat!] = true
    return gone.length > 0
  }
  /** The room as the server would tell it. */
  private told(): Told {
    const { map, seed, teams = [], names = [], empty = [] } = this.file.plan
    return {
      seats: this.out.map((out, seat) => {
        const name = names[seat]
        if (!name || empty.includes(seat)) return null
        const team = teams[seat]! > 1 ? SEATS + teams[seat]! : seat
        return { name, team, out, number: seat, ready: true, here: true }
      }),
      you: SEATS,
      host: 0,
      playing: true,
      options: { map, seed, next: ROOM },
      choice: 1,
      watching: [],
    }
  }
  private compare(bytes: Uint8Array) {
    if (bytes.length !== 8) return
    const [turn, sum] = new Uint32Array(bytes.slice().buffer) as unknown as [number, number]
    if (!this.sums.has(turn)) return
    if (this.sums.get(turn) === sum) this.same.add(turn)
    else this.wrong ??= turn
  }

  pause(): void {
    this.now()
    this.isPaused = !this.isPaused
  }
  /** So many times as fast. */
  run(speed: number): void {
    this.now()
    this.chosen = speed
  }
  /** What the box says. `turn`: where the hand of the watcher is. */
  words(turn = this.closed): string {
    const { file, chosen, isOver, wrong, same } = this
    const isOld = file.version !== import.meta.env?.VITE_MATCH
    return [
      `${clock(turn)} of ${clock(file.turns)}, ${chosen}x${isOver ? ', over' : ''}`,
      wrong === undefined
        ? `The same game as the players had, at ${same.size} checks`
        : `ANOTHER GAME than the players had, since ${clock(wrong)}`,
      ...(isOld ? ['They had another version of the game'] : []),
    ].join('\n')
  }

  /**
   * At once, or soon if nobody has seen the turns on the way there. Only after the end of the match the page has to load
   * again. `slides`: the hand is still on its way, so nothing but what comes at once.
   */
  go(turn: number, slides = false): void {
    const room = this.room?.()
    if (room?.state === 'plays' && this.toldTo >= turn && room.match?.goTo(turn)) {
      this.began = this.now() - turn * TURN
      this.closed = turn
      this.out.fill(false)
      this.leave(0, turn)
      return this.tells?.told(this.told())
    }
    if (slides) return
    if (turn >= this.closed) return void (this.began = this.now() - turn * TURN)
    const address = new URL(location.href)
    address.searchParams.delete('match')
    address.searchParams.set('from', String(turn))
    location.replace(address)
  }
}
