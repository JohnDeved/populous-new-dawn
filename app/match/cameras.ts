/**
 * Where the players look, for those who watch. The page of a player tells it while somebody watches, in small
 * messages, and the page of who watches shows it again at the same moment of the match, together with what the
 * player has done then. It is no part of the match: a lost or late message changes only what is seen.
 *
 * A message is 76 bytes in 16-bit numbers: the time of the first sample as two of them, lower half first, and
 * `MANY` samples of `FIELDS` numbers. Times count in steps of half a turn, and the samples of a message lie one step
 * apart. So it covers 3 turns, a quarter of a second. Who watches is about twice as far behind the player.
 */
import type { Look } from '../parts.ts'

/** Steps in a turn, samples in a message, and the numbers of one. Before them stands the time. */
const [STEPS, MANY, FIELDS, TIME] = [2, 6, 6, 2]
const SIZE = 2 * (TIME + MANY * FIELDS)
/** The parts of all numbers. The world and the compass go once around with 16 bits, and no other one gets so far. */
const [AROUND, ANGLE, ZOOM, TILT, LEVEL] = [0x10000, 32, 10_000, 128, 0x8000]
/** More than this in a step is a jump to another place, and nobody sees the way there. In units of the map. */
const JUMP = 9000
/** So many steps are remembered. That is more than somebody who watches can be behind while his picture moves. */
const KEPT = 120
/** What came too late is shown so many times as fast, until the picture is in time again. After more steps it jumps. */
const [HURRIES, LONG] = [3, 24]
/**
 * Somebody who moves is not shown until a message is so many steps ahead: then the next one comes in time. At the
 * beginning of a match those who watch are not behind yet, and there each page has its own flight to the land.
 */
const AHEAD = MANY + 1

type Numbers = ArrayLike<number>
interface Sample {
  at: number
  numbers: Numbers
}

const numbersOf = ({ x, y, angle, zoom, tilt, view }: Look): Numbers => [
  x,
  y,
  angle * ANGLE,
  zoom * ZOOM + LEVEL,
  tilt * TILT + LEVEL,
  view,
]
const lookOf = ([x, y, angle, zoom, tilt, view]: readonly number[]): Look => ({
  x: around(x!),
  y: around(y!),
  angle: around(angle!) / ANGLE,
  zoom: (zoom! - LEVEL) / ZOOM,
  tilt: (tilt! - LEVEL) / TILT,
  view: view!,
})
const around = (number: number) => number - AROUND * Math.floor(number / AROUND)
/** The short way. */
const way = (from: number, to: number) => to - from - AROUND * Math.round((to - from) / AROUND)
const isEqual = (a: Numbers, b: Numbers) => Array.from(a).every((one, i) => one === b[i])
const isJump = (a: Numbers, b: Numbers) => Math.hypot(way(a[0]!, b[0]!), way(a[1]!, b[1]!)) > JUMP
/** Each number at this part of the way from one to the other. The view changes at once. */
const between = (
  a: Numbers,
  b: Numbers,
  share: (from: number, by: number, field: number) => number
) =>
  Array.from(a, (from, field) =>
    field === FIELDS - 1 ? from : share(from, way(from, b[field]!), field)
  )

/** For the page of a player. */
export class CameraTeller {
  private last: Sample | undefined
  /** The message that is being made, how many samples it has, and what was sent last. */
  private readonly message = new Uint16Array(TIME + MANY * FIELDS)
  private many = 0
  private told: Uint16Array | undefined

  /** Somebody may have come who does not know it. The next message goes out although nothing has moved. */
  again(): void {
    this.told = undefined
  }

  /** In each picture. `turn`: the time of the match on the screen, with its fraction. */
  look(turn: number, look: Look, send: (bytes: Uint8Array) => void): void {
    const { last, message } = this
    const now = (this.last = { at: turn * STEPS, numbers: numbersOf(look) })
    if (!last || now.at < last.at || now.at - last.at > MANY) return void (this.many = 0)
    for (let at = Math.floor(last.at) + 1; at <= now.at; at++) {
      const part = (at - last.at) / (now.at - last.at)
      const sample = isJump(last.numbers, now.numbers)
        ? (part < 1 ? last : now).numbers
        : between(last.numbers, now.numbers, (from, by) => from + by * part)
      if (!this.many) message.set([at, at >>> 16])
      message.set(Array.from(sample, Math.round), TIME + FIELDS * this.many++)
      if (this.many < MANY) continue
      this.many = 0
      const { told } = this
      if (told && message.every((number, i) => i < TIME || number === told[(i - TIME) % FIELDS]))
        continue
      this.told = message.slice(-FIELDS)
      send(new Uint8Array(message.slice().buffer))
    }
  }
}

/** For the page of somebody who watches. */
export class Cameras {
  /** By seat, the oldest first. */
  private readonly samples: Sample[][] = [[], [], [], []]
  /** Seats that can be shown. */
  private readonly ready = new Set<number>()
  /** Whose camera is shown, the step that is shown of it, and the one that was asked for. */
  private seat = -1
  private shown = 0
  private asked = 0

  hear(seat: number, bytes: Uint8Array): void {
    const all = this.samples[seat]
    if (!all || bytes.length !== SIZE) return
    const numbers = new Uint16Array(bytes.slice().buffer)
    const first = numbers[0]! + numbers[1]! * AROUND
    // His page can have gone back, or was loaded again
    while (all.length && all.at(-1)!.at >= first) all.pop()
    const last = all.at(-1)
    // Meanwhile he has moved nothing
    if (last && first - last.at > 1) {
      all.push({ at: first - 1, numbers: last.numbers })
      if (seat === this.seat && this.shown >= last.at) this.shown = first - 1
    }
    for (let i = 0; i < MANY; i++)
      all.push({ at: first + i, numbers: numbers.subarray(TIME + FIELDS * i).slice(0, FIELDS) })
    const newest = all.at(-1)!
    const stands = all.slice(-MANY).every(({ numbers: one }) => isEqual(one, newest.numbers))
    if (stands || newest.at >= this.asked + AHEAD) this.ready.add(seat)
    const old = newest.at - KEPT
    while (all[1]!.at < old) all.shift()
  }

  /** Where this player has looked at this time of the match, as in `CameraTeller.look`. Nothing: nobody knows. */
  of(seat: number, turn: number): Look | undefined {
    const now = turn * STEPS
    // After a correction or a new beginning it can be less
    const since = Math.max(now - this.asked, 0)
    this.asked = now
    if (!this.ready.has(seat)) return undefined
    const all = this.samples[seat]!
    const goal = Math.min(now, all.at(-1)!.at)
    const most = this.shown + HURRIES * since
    const isLate = seat === this.seat && goal > most && goal < this.shown + LONG
    this.seat = seat
    this.shown = isLate ? most : goal
    return this.at(all, this.shown)
  }

  private at(all: readonly Sample[], step: number): Look | undefined {
    const i = all.findLastIndex(({ at }) => at <= step)
    if (i < 0) return undefined
    const [before, a, b, after] = [all[i - 1], all[i]!, all[i + 1], all[i + 2]]
    if (!b || isJump(a.numbers, b.numbers)) return lookOf(Array.from(a.numbers))
    const t = (step - a.at) / (b.at - a.at)
    // A smooth curve through all of them that never turns back between two
    return lookOf(
      between(a.numbers, b.numbers, (from, by, field) => {
        const [comes, goes] = [
          before ? slope(way(before.numbers[field]!, from), by) : by,
          after ? slope(by, way(b.numbers[field]!, after.numbers[field]!)) : by,
        ]
        return from + t * (comes + t * (3 * by - 2 * comes - goes + t * (comes + goes - 2 * by)))
      })
    )
  }
}
/** Between two ways of one step each. */
const slope = (a: number, b: number) => (a * b > 0 ? (2 * a * b) / (a + b) : 0)
