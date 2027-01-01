/** Something that is due. */
export interface Tick {
  /** A turn of the engine belongs to this tick. */
  turn: boolean
}

/**
 * The shown time has reached the last turn: take its places over now. Until then the picture
 * goes on with what it has of the turn before.
 */
export const SHOW_TURN = 'show turn'

/** Milliseconds. The original divides 1000 by `turns_per_second`, normally 12, and cuts off. */
export const TURN = 83
/** Time that a slow or hidden page has missed beyond this is forgotten. */
export const LONGEST = 250

/**
 * The clock of the game, in milliseconds. Everything is shown one tick late, so the end of
 * each movement is known and nothing has to be guessed.
 *
 * A turn runs in the first tick after its time, so sometimes at once and sometimes almost a
 * tick later. The shown time does not notice: SHOW_TURN comes exactly a turn after the last.
 *
 * With improved gameplay a click does not wait for its tick: that one comes early, by less than
 * its length. Which ticks there are, and which have a turn, stays the same, and so does the shown
 * time. It only has a longer way to the new tick.
 */
export class Clock {
  /** Length of a turn. */
  private readonly turn: number
  /** So much later than everything else the turns are shown, to leave time to work them out. Less than a turn and a tick. */
  private readonly late: number
  private forgotten: number | undefined
  private shown = 0
  private tickBefore = 0
  private lastTick = 0
  private lastTurn = 0
  private shownTurn = 0
  /**
   * The last tick came early: so much of the way to the one before it was not shown yet in the
   * last picture, 0 to 1. Otherwise 0.
   */
  left = 0

  constructor(turn = TURN, late = 0) {
    this.turn = turn
    this.late = late
  }

  /**
   * Way from the tick before to the last one, 0 to 1. After an early one it begins below 0, at `-left`,
   * still on the way to the tick before.
   */
  get tickPart(): number {
    return this.partAt(this.shown)
  }
  private partAt(shown: number): number {
    return part(shown - this.tickBefore, this.lastTick - this.tickBefore, -this.left)
  }

  /** Way from the turn before the shown one to the shown one, 0 to 1. */
  get turnPart(): number {
    return part(this.shown - this.late - this.shownTurn, this.turn)
  }

  /**
   * What is due, in order. Carry out each before asking for the next. `tickLength` is asked
   * after each tick, because the engine changes it. `hurries`: the next tick comes now, unless one
   * is ahead already.
   */
  *advance(
    now: number,
    tickLength: () => number,
    hurries = () => false
  ): Generator<Tick | typeof SHOW_TURN> {
    let length = tickLength()
    if (this.forgotten === undefined) {
      this.forgotten = now
      // The first tick has a turn, and the time of the others counts from there (004a5590)
      this.lastTurn = this.shownTurn = length - this.turn
    }
    this.forgotten = Math.max(this.forgotten, now - this.lastTick - LONGEST)
    const time = now - this.forgotten
    while (this.lastTick + length <= time) {
      this.left = 0
      yield* this.tick(length)
      length = tickLength()
    }
    const before = this.shown
    // A longer tick must not let the shown time jump back
    this.shown = Math.max(this.shown, time - length)
    const isReached = this.shown - this.late >= this.lastTurn
    if (this.shownTurn !== this.lastTurn && isReached) yield* this.showTurn()
    if (this.lastTick > time || !hurries()) return
    // The memory still holds a turn that is not shown yet, and gets the next one too soon
    if (this.shownTurn !== this.lastTurn && this.hasTurn(length)) return
    this.left = 1 - this.partAt(before)
    yield* this.tick(length)
  }

  private hasTurn(length: number): boolean {
    return this.lastTick + length >= this.lastTurn + this.turn
  }

  private *tick(length: number): Generator<Tick | typeof SHOW_TURN> {
    const turn = this.hasTurn(length)
    this.tickBefore = this.lastTick
    this.lastTick += length
    if (turn) {
      // A slow page has skipped it, and the next turn overwrites the memory
      if (this.shownTurn !== this.lastTurn) yield* this.showTurn()
      this.lastTurn += this.turn
    }
    yield { turn }
  }

  private *showTurn(): Generator<typeof SHOW_TURN> {
    this.shownTurn = this.lastTurn
    yield SHOW_TURN
  }
}

const part = (done: number, whole: number, least = 0) =>
  whole ? Math.min(Math.max(done / whole, least), 1) : 1
