/**
 * How each minute of a match looked to one player, in a few numbers, for the records of the server. The orders of a
 * match say what happened. This says why it looked wrong to somebody: his line, his computer, and how often and how
 * far people had to go elsewhere. It costs nothing that one could measure.
 */

/** All times are milliseconds. */
export interface Minute {
  /** The turn in which it began, and how many were on the screen. */
  turn: number
  turns: number
  /** The way to the server and back: in the middle, 95 of 100 are not above, and the longest. */
  trip: number[]
  /** For each second the longest time in which nothing came from the server. Turns come every 83. */
  quiet: number[]
  /** Turns that the screen was ahead of the server: usually, and at most. */
  ahead: number[]
  /** Better guesses that took the place of the picture. In all of them: people who had to be elsewhere, those who jumped there, and those who were there in only one of the two. */
  corrected: number
  moved: number
  jumped: number
  changed: number
  /** The largest ones: turn, people who moved, how far the farthest had to go (512 is a cell), his seat and his model. */
  worst: number[][]
  /** How long the screen showed something that the page knew to be wrong: together, and at most. */
  wrong: number[]
  /** Turns that the picture has left out or shown again, and ticks in which it stood because nothing came. */
  skipped: number
  stood: number
  /**
   * What a player calls a jump: how often the picture stood for more than a quarter of a second, the longest time, and
   * the most turns that it went at once. Not while the page comes back from a sleep or a reload.
   */
  still: number[]
  /** Time without ticks: nobody saw the page, or the computer did something else. */
  away: number
  /** Own orders: those that had to wait, those that the server moved to a later turn, and those that never counted. */
  waited: number
  late: number
  lost: number
  /** How often the line was gone, and own orders that went out once more over the next one. */
  broke: number
  again: number
  /** What a turn takes here. One on the screen needs about three. */
  cost: number
}
/** What the page adds: pictures in the slowest second and the longest time between two, and about the computer. */
export interface PageMinute extends Minute {
  fps?: number[]
  about?: string
}

/** Seconds, and corrections that are named. */
const [SECONDS, NAMED] = [120, 3]
/** Without a tick for so long the page has stood still, and with no new turn for so long the picture has. */
const [STANDS, STILL] = [400, 250]

const among = (all: readonly number[], part: number) =>
  Math.round(all.toSorted((a, b) => a - b)[Math.floor((all.length - 1) * part)] ?? 0)

export class MinuteLog {
  private readonly now: () => number
  private one!: Minute
  private began = 0
  private trips: number[] = []
  private aheads: number[] = []
  private took = 0
  private played = 0
  /** When something came last, when the last tick was, and since when the picture is wrong. */
  private came: number | undefined
  private ticked: number | undefined
  private wrongSince: number | undefined
  /** The turn on the screen and since when. None: the page has to hear how far the match is, and to catch up. */
  private shown: { turn: number; at: number } | undefined
  private hasNews = false

  constructor(now: () => number) {
    this.now = now
    this.begin()
  }
  private begin(): void {
    this.began = this.now()
    this.trips = []
    this.aheads = []
    this.took = this.played = 0
    this.one = {
      turn: -1,
      turns: 0,
      trip: [],
      quiet: [],
      ahead: [],
      corrected: 0,
      moved: 0,
      jumped: 0,
      changed: 0,
      worst: [],
      wrong: [0, 0],
      skipped: 0,
      stood: 0,
      still: [0, 0, 0],
      away: 0,
      waited: 0,
      late: 0,
      lost: 0,
      broke: 0,
      again: 0,
      cost: 0,
    }
  }

  /** The way to the server and back. `isBetter`: the last one was none. */
  way(trip: number, isBetter: boolean): void {
    if (isBetter) this.trips.pop()
    this.trips.push(trip)
  }
  heard(): void {
    const { came, one } = this
    const now = (this.came = this.now())
    this.hasNews = true
    const second = Math.floor((now - this.began) / 1000)
    if (came === undefined || second >= SECONDS) return
    while (one.quiet.length <= second) one.quiet.push(0)
    one.quiet[second] = Math.max(one.quiet[second]!, Math.round(now - came))
  }
  tick(turn: number, closed: number, waits: boolean): void {
    const { one, ticked } = this
    const now = (this.ticked = this.now())
    if (ticked !== undefined && now - ticked > STANDS) {
      one.away += Math.round(now - ticked)
      // Nobody has seen it meanwhile
      this.wrongSince = this.shown = undefined
      this.hasNews = false
    }
    this.goesOn(turn, closed, now)
    if (waits) one.stood++
    if (!turn) return
    if (one.turn < 0) one.turn = turn
    one.turns = Math.max(one.turns, turn - one.turn)
    this.aheads.push(turn - closed)
  }
  private goesOn(turn: number, closed: number, now: number): void {
    const { shown } = this
    if (shown?.turn === turn || (!shown && (turn < closed || !this.hasNews))) return
    this.shown = { turn, at: now }
    if (!shown) return
    this.stood(now - shown.at)
    const { still } = this.one
    still[2] = Math.max(still[2]!, Math.abs(turn - shown.turn))
  }
  private stood(time: number): void {
    const { still } = this.one
    if (time > STILL) still[0]!++
    still[1] = Math.max(still[1]!, Math.round(time))
  }
  /** Whether the page knows something better than what is on the screen. It asks in each tick. */
  isWrong(on: boolean): void {
    const now = this.now()
    // After a sleep `work` can ask before `tick` has seen it
    if (this.ticked !== undefined && now - this.ticked > STANDS) this.wrongSince = undefined
    if (on) return void (this.wrongSince ??= now)
    if (this.wrongSince === undefined) return
    this.addWrong(now - this.wrongSince)
    this.wrongSince = undefined
  }
  private addWrong(time: number): void {
    const { wrong } = this.one
    wrong[0]! += Math.round(time)
    wrong[1] = Math.max(wrong[1]!, Math.round(time))
  }
  corrected(
    turn: number,
    people: Pick<Minute, 'moved' | 'jumped' | 'changed'>,
    most: number[]
  ): void {
    const { one } = this
    one.corrected++
    one.moved += people.moved
    one.jumped += people.jumped
    one.changed += people.changed
    if (!people.moved) return
    one.worst.push([turn, people.moved, ...most])
    one.worst.sort(([, , a], [, , b]) => b! - a!)
    one.worst.length = Math.min(one.worst.length, NAMED)
  }
  count(what: 'skipped' | 'waited' | 'late' | 'lost' | 'broke' | 'again', times = 1): void {
    this.one[what] += times
  }
  cost(time: number): void {
    this.took += time
    this.played++
  }

  /** The minute until now, and the next one begins. Nothing if no turn was on the screen. */
  take(): Minute | undefined {
    const { one, trips, aheads, took, played } = this
    const now = this.now()
    if (this.wrongSince !== undefined) {
      this.addWrong(now - this.wrongSince)
      this.wrongSince = now
    }
    // It still stands, and that can be why he leaves
    const { shown, ticked } = this
    if (shown && now - shown.at > STILL && now - ticked! < STANDS) {
      this.stood(now - shown.at)
      shown.at = now
    }
    this.begin()
    if (one.turn < 0) return undefined
    one.trip = trips.length ? [0.5, 0.95, 1].map(part => among(trips, part)) : []
    one.ahead = [0.5, 1].map(part => among(aheads, part))
    one.cost = played ? Math.round((100 * took) / played) / 100 : 0
    return one
  }
}

const isNumber = (value: unknown) => typeof value === 'number'
const isList = (value: unknown, length = 0) =>
  Array.isArray(value) && value.every(isNumber) && (!length || value.length === length)
/** The records have what a page has sent, and that can be anything. */
export function isMinute(said: unknown): said is PageMinute {
  const {
    trip,
    quiet,
    ahead,
    wrong,
    worst,
    still,
    fps,
    about: _,
    ...others
  } = said as Partial<PageMinute>
  return (
    isNumber(others.turn) &&
    Object.values(others).every(isNumber) &&
    [trip, quiet, ahead].every(one => isList(one)) &&
    isList(wrong, 2) &&
    Array.isArray(worst) &&
    worst.every(one => isList(one)) &&
    (still === undefined || isList(still, 3)) &&
    (fps === undefined || isList(fps, 2))
  )
}

const some = (count: number, words: string) => (count ? [`${count} ${words}`] : [])

/** One minute in a line. For server/matches.ts and tests/match-seat.ts. */
export function tellMinute(one: PageMinute): string {
  const seconds = Math.floor(one.turn / 12)
  const { trip, quiet, ahead, wrong, fps } = one
  const holes = quiet.filter(time => time > 250)
  // Older ones have none
  const [times, longest, step] = (one.still as number[] | undefined) ?? [0, 0, 0]
  const words = [
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`.padStart(6),
    `ping ${trip.join('/') || '-'}`,
    `ahead ${ahead.join('/')}`,
    `${one.corrected} corrections: ${one.moved} people moved, ${one.jumped} jumped, ${one.changed} came or went`,
    `wrong for ${(wrong[0]! / 1000).toFixed(1)} s, at most ${wrong[1]} ms`,
    `a turn takes ${one.cost} ms`,
    ...(fps ? [`${fps[0]} fps, one picture ${fps[1]} ms`] : []),
    ...(holes.length ? [`${holes.length} holes in the line, up to ${Math.max(...holes)} ms`] : []),
    ...some(times!, `times the picture stood, up to ${longest} ms`),
    ...(step! > 2 ? [`it went ${step} turns at once`] : []),
    ...some(one.broke, 'times without a line'),
    ...some(one.again, 'orders sent again'),
    ...some(one.skipped, 'turns skipped'),
    ...some(one.stood, 'ticks stood'),
    ...some(one.away, 'ms away'),
    ...some(one.waited, 'orders waited'),
    ...some(one.late, 'late'),
    ...some(one.lost, 'lost'),
  ]
  const worst = one.worst.map(
    ([turn, people, far, seat, model]) =>
      `turn ${turn}: ${people}, ${far} far (seat ${seat}, model ${model})`
  )
  return [words.join(' | '), ...(worst.length ? [`        worst ${worst.join('; ')}`] : [])].join(
    '\n'
  )
}
