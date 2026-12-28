/**
 * Notices when the graphics card has too much to do, for the world resolution "Auto". A browser does not tell how
 * long the card takes, so only pictures that come late are left to go by.
 */

/** So many times as long as usual is late. A slow card needs 4 refreshes for a picture in place of 3, or 3 in place of 2. */
const LATE = 1.25
/** Late pictures in one `SECOND` that are too many, and so many that the card is not at rest either. */
const [MANY, SOME] = [4, 2]
const SECOND = 1000
/** They are at least so long apart, or it was a single stop: something was loaded, or a new sound began. */
const APART = 250
/** The first moments of a mission do not count: much is made then for the first time. */
const BEGINS = 2000
/** So long all has to be calm before all pixels come back: at first, and at most after that was too early. */
const [CALM, MOST_CALM] = [5000, 60_000]
/** If it is too much again so soon after they came back, the next try waits twice as long. */
const SOON = 10_000
/** A longer gap is no late picture. The page was not seen, or something else took the time. */
const GONE = 500
/** Milliseconds. Times are the start of a picture. */
export class Strain {
  /** The card has too much to do. */
  isHigh = false
  private last = 0
  private begun = 0
  private late: number[] = []
  /** The last time that it was not calm, when all pixels came back, and how long the next calm has to be. */
  private busy = 0
  private back = -Infinity
  private calm = CALM

  /** No mission is played. */
  rest(now: number): void {
    this.isHigh = false
    this.last = this.begun = now
    this.late.length = 0
    this.back = -Infinity
    this.calm = CALM
  }

  /** At each picture. `usual`: from one to the next, 0 if not known. `work`: of the processor for the one before. */
  look(now: number, usual: number, work: number): void {
    const { late, last } = this
    const gap = now - last
    this.last = now
    if (!usual || gap > GONE) {
      late.length = 0
      return
    }
    while (late.length && late[0]! < now - SECOND) late.shift()
    // Fewer pixels do not help the processor
    if (gap > LATE * usual && work < 0.8 * usual && now - this.begun > BEGINS) late.push(now)
    if (late.length >= SOME) this.busy = now
    if (this.isHigh) {
      if (now - this.busy < this.calm) return
      this.isHigh = false
      this.back = now
      return
    }
    if (late.length < MANY || late.at(-1)! - late[0]! < APART) return
    this.isHigh = true
    this.calm = now - this.back < SOON ? Math.min(2 * this.calm, MOST_CALM) : CALM
    late.length = 0
    this.busy = now
  }
}
