/**
 * A match that was played, in place of the match server: the page shows it as to somebody who watches. So far only for
 * us, see app/developer/replay.ts.
 */
import type { MatchFile } from '../../bridge/match-file.ts'
import { type Line, type LineTells, type openLine, SEATS, type Told } from './line.ts'

/** Milliseconds of a turn, and between two looks at the clock. */
const [TURN, LOOK] = [1000 / 12, 30]
/** After the last turn the picture still goes on for so many, because who watches is a little behind. */
const AFTER = 12
/** Bytes of an order with its turn and seat. Place of its command, and the one that takes a player out. */
const [RECORD, COMMAND, GONE] = [20, 12, 0x1c]
/** The room and the next one. They only have to look like codes. */
export const ROOM = 'replayreplay'

/** Minutes and seconds. */
const clock = (turn: number) => {
  const seconds = Math.floor(turn / 12)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export class Replay {
  readonly file: MatchFile
  private readonly from: number
  private readonly sums: ReadonlyMap<number, number>
  private isPaused = false
  private chosen = 1
  /** Time as the match has it: it stands in a pause and in a hidden page, and runs faster if that is wanted. */
  private time = { real: performance.now(), shown: 0 }
  /** When turn 0 was, in that time. Before the match is there: none. */
  private began: number | undefined
  closed = 0
  /** So many sums were those of the players, and the first turn with another one. */
  private same = 0
  private wrong: number | undefined
  private readonly out = [false, false, false, false]

  /** `from`: the turn to begin with. */
  constructor(file: MatchFile, from = 0) {
    this.file = file
    this.sums = new Map(file.sums ?? file.seen?.sums)
    this.from = Math.min(Math.max(from, 0), file.turns)
  }

  get speed(): number {
    return this.isPaused || this.isOver || document.hidden ? 0 : this.chosen
  }
  private get isOver(): boolean {
    return this.began !== undefined && this.turnAt(this.time.shown) >= this.file.turns + AFTER
  }
  private turnAt(time: number) {
    return Math.floor((time - this.began!) / TURN)
  }
  readonly now = (): number => {
    const real = performance.now()
    this.time.shown += (real - this.time.real) * this.speed
    this.time.real = real
    return this.time.shown
  }

  /** In place of the line to the server. `plays`: the match is there. */
  line(plays: () => boolean): typeof openLine {
    return (_, tells): Line => {
      this.began = undefined
      this.closed = 0
      this.out.fill(false)
      const looks = setInterval(() => this.look(tells, plays()), LOOK)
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
  private look(tells: LineTells, plays: boolean) {
    const now = this.now()
    if (!plays) return
    this.began ??= now - this.from * TURN
    const closed = Math.min(this.turnAt(now), this.file.turns)
    if (closed <= this.closed) return
    const orders = this.file.orders.filter(([turn]) => turn! > this.closed && turn! <= closed)
    this.closed = closed
    const message = new Uint8Array(4 + RECORD * orders.length)
    const view = new DataView(message.buffer)
    view.setUint32(0, closed, true)
    for (const [i, [turn, ...order]] of orders.entries()) {
      view.setUint32(4 + RECORD * i, turn!, true)
      message.set(order, 8 + RECORD * i)
      const [seat, ...packet] = order
      if (packet[COMMAND] === GONE) this.out[seat!] = true
    }
    tells.bytes(message)
    if (orders.some(order => order[2 + COMMAND] === GONE)) tells.told(this.told())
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
    if (this.sums.get(turn) === sum) this.same++
    else this.wrong ??= turn
  }

  pause(): boolean {
    this.now()
    return (this.isPaused = !this.isPaused)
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
        ? `The same game as the players had, at ${same} checks`
        : `ANOTHER GAME than the players had, since ${clock(wrong)}`,
      ...(isOld ? ['They had another version of the game'] : []),
    ].join('\n')
  }

  /** Forward at once. Back only from the start, so the page loads again. */
  go(turn: number): void {
    if (turn >= this.closed) return void (this.began = this.now() - turn * TURN)
    const address = new URL(location.href)
    address.searchParams.delete('match')
    address.searchParams.set('from', String(turn))
    location.replace(address)
  }
}
