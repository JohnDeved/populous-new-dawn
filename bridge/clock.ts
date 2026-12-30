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
 */
export class Clock {
  /** Length of a turn. */
  private readonly turn: number
  private forgotten: number | undefined
  private shown = 0
  private tickBefore = 0
  private lastTick = 0
  private lastTurn = 0
  private shownTurn = 0

  constructor(turn = TURN) {
    this.turn = turn
  }

  /** Way from the tick before to the last one, 0 to 1. */
  get tickPart(): number {
    return part(this.shown - this.tickBefore, this.lastTick - this.tickBefore)
  }

  /** Way from the turn before the shown one to the shown one, 0 to 1. */
  get turnPart(): number {
    return part(this.shown - this.shownTurn, this.turn)
  }

  /**
   * What is due, in order. Carry out each before asking for the next. `tickLength` is asked
   * after each tick, because the engine changes it.
   */
  *advance(now: number, tickLength: () => number): Generator<Tick | typeof SHOW_TURN> {
    let length = tickLength()
    if (this.forgotten === undefined) {
      this.forgotten = now
      // The first tick has a turn, and the time of the others counts from there (004a5590)
      this.lastTurn = this.shownTurn = length - this.turn
    }
    this.forgotten = Math.max(this.forgotten, now - this.lastTick - LONGEST)
    const time = now - this.forgotten
    while (this.lastTick + length <= time) {
      this.tickBefore = this.lastTick
      this.lastTick += length
      const turn = this.lastTick >= this.lastTurn + this.turn
      if (turn) {
        // A slow page has skipped it, and the next turn overwrites the memory
        if (this.shownTurn !== this.lastTurn) yield* this.showTurn()
        this.lastTurn += this.turn
      }
      yield { turn }
      length = tickLength()
    }
    // A longer tick must not let the shown time jump back
    this.shown = Math.max(this.shown, time - length)
    if (this.shownTurn !== this.lastTurn && this.shown >= this.lastTurn) yield* this.showTurn()
  }

  private *showTurn(): Generator<typeof SHOW_TURN> {
    this.shownTurn = this.lastTurn
    yield SHOW_TURN
  }
}

const part = (done: number, whole: number) => (whole ? Math.min(Math.max(done / whole, 0), 1) : 1)
