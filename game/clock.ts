/** Something that is due. */
export interface Tick {
  /** A turn of the rules belongs to this tick. */
  turn: boolean
  /** Length of the tick in seconds. */
  seconds: number
}

/**
 * The shown time has reached the last turn: take its places over now. Until then the picture
 * goes on with what it has of the turn before.
 */
export const SHOW_TURN = 'show turn'

/** Milliseconds. The original divides 1000 by 12 and cuts off. */
export const TURN = 83
/** Time that a slow or hidden page has missed beyond this is forgotten. */
export const LONGEST = 250

/**
 * The clock of the game, in milliseconds. Everything is shown one tick late, so the end of
 * each movement is known and nothing has to be guessed.
 *
 * A turn runs in the first tick after its time, so sometimes at once and sometimes almost a
 * tick later. The shown time does not notice: SHOW_TURN comes exactly 83 ms after the last.
 */
export class Clock {
  private forgotten: number | undefined
  private shown = 0
  private tickBefore = 0
  private lastTick = 0
  // The first tick has a turn, as in the original (004a5590)
  private lastTurn = -TURN
  private shownTurn = -TURN

  /** Way from the tick before to the last one, 0 to 1. */
  get tickPart(): number {
    return part(this.shown - this.tickBefore, this.lastTick - this.tickBefore)
  }

  /** Way from the turn before the shown one to the shown one, 0 to 1. */
  get turnPart(): number {
    return part(this.shown - this.shownTurn, TURN)
  }

  /**
   * What is due, in order. Carry out each before asking for the next. `tickLength` is asked
   * after each tick, because the rules change it.
   */
  *advance(now: number, tickLength: () => number): Generator<Tick | typeof SHOW_TURN> {
    this.forgotten ??= now
    this.forgotten = Math.max(this.forgotten, now - this.lastTick - LONGEST)
    const time = now - this.forgotten
    let length = tickLength()
    while (this.lastTick + length <= time) {
      this.tickBefore = this.lastTick
      this.lastTick += length
      const turn = this.lastTick >= this.lastTurn + TURN
      if (turn) {
        // A slow page has skipped it, and the next turn overwrites the memory
        if (this.shownTurn !== this.lastTurn) yield* this.showTurn()
        this.lastTurn += TURN
      }
      yield { turn, seconds: length / 1000 }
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
