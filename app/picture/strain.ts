/**
 * Notices when the graphics card has too much to do, for the world resolution "Auto". Late pictures say so. Where the
 * browser also tells how long the card takes, that says whether it is the card at all, and whether it has time for more.
 */
import type { CardClock } from '../parts.ts'
import { PIXELS } from './looks.ts'

/** So many times as long as usual is late. A slow card needs 4 refreshes for a picture in place of 3, or 3 in place of 2. */
const LATE = 1.25
/** Late pictures in one `SECOND` that are too many, and so many that the card is not at rest either. */
const [MANY, SOME] = [4, 2]
const SECOND = 1000
/** They are at least so long apart, or it was a single stop: something was loaded, or a new sound began. */
const APART = 250
/** The first moments of a mission do not count: much is made then for the first time. */
const BEGINS = 2000
/**
 * So long all has to be calm before more pixels come back: at first, at most after that was too early, and if the card seems
 * to have no time for them. It can still be wrong: a card with little to do slows down. If nobody knows, so many times as
 * long as the first.
 */
const [CALM, MOST_CALM, SELDOM, UNSURE] = [5000, 60_000, 300_000, 12]
/** If it is too much again so soon after they came back, the next try waits twice as long. */
const SOON = 10_000
/** A longer gap is no late picture. The page was not seen, or something else took the time. */
const GONE = 500
/**
 * After the first step fewer pixels are seen, so the next ones are only for this: milliseconds of a picture when there are 60
 * in a second.
 */
const ENOUGH = 1000 / 60
/**
 * Parts of the time of a picture. The card needs more than the first if it is the one that is late. With more than the second
 * it cannot hold the rate, also if no picture comes late yet. With less than the third there is time for the step back.
 */
const [BUSY, OVER, FREE] = [0.7, 1.1, 0.85]
/** So much of its time the card needs for any number of pixels. */
const FIXED = 0.3
/** Nobody knows. */
const UNKNOWN = { least: 0, most: 0 }

type Needs = Pick<CardClock, 'least' | 'most'>

/** Milliseconds. Times are the start of a picture. */
export class Strain {
  /** So many steps fewer pixels than usual, see `sharpnessFor`. */
  steps = 0
  private last = 0
  private begun = 0
  /** Pictures that are late for this step, and for the one before. */
  private late: number[] = []
  private uneven: number[] = []
  /** The last time that it was not calm, when pixels came back, and how long the next calm has to be. */
  private busy = 0
  private back = -Infinity
  private calm = CALM
  private readonly pixelsAt: (steps: number) => number

  /** `pixelsAt`: so many the world has in this window after so many steps. */
  constructor(pixelsAt = (steps: number): number => PIXELS[steps]!) {
    this.pixelsAt = pixelsAt
  }

  /** No mission is played. The next one begins with as many pixels. */
  rest(now: number): void {
    this.last = this.begun = this.busy = now
    this.late.length = this.uneven.length = 0
    this.back = -Infinity
    this.calm = CALM
  }

  /**
   * At each picture. `usual`: from one to the next, 0 if not known. `work`: of the processor for the one before. `card`:
   * what the card needs at the least and at the most, 0 if not known.
   */
  look(now: number, usual: number, work: number, card: Needs = UNKNOWN): void {
    const { late, uneven, last, steps } = this
    const gap = now - last
    this.last = now
    if (!usual || gap > GONE) {
      late.length = uneven.length = 0
      return
    }
    /** Milliseconds that a picture may take at a step. */
    const due = (step: number) => (step ? Math.max(usual, ENOUGH) : usual)
    // Fewer pixels do not help the processor
    const counts = work < 0.8 * usual && now - this.begun > BEGINS
    for (const [all, step] of [
      [late, steps],
      [uneven, Math.max(steps - 1, 0)],
    ] as const) {
      while (all.length && all[0]! < now - SECOND) all.shift()
      if (counts && gap > LATE * due(step)) all.push(now)
    }
    if (uneven.length >= SOME) this.busy = now
    const isMany = late.length >= MANY && late.at(-1)! - late[0]! >= APART
    if (steps ? counts && this.isOver(isMany, card.least / due(steps)) : isMany) {
      this.steps++
      this.calm = now - this.back < SOON ? Math.min(2 * this.calm, MOST_CALM) : CALM
      late.length = uneven.length = 0
      this.busy = now
    } else if (steps) {
      if (now - this.busy < this.calmFor(card, FREE * due(steps - 1))) return
      this.steps--
      this.back = this.busy = now
    }
  }

  /** So long it has to be calm before the step back, if the card then has so many milliseconds. */
  private calmFor(card: Needs, free: number): number {
    const { steps, pixelsAt, calm } = this
    // That one was always only tried
    if (steps === 1) return calm
    const more = FIXED + ((1 - FIXED) * pixelsAt(steps - 1)) / pixelsAt(steps)
    if (card.most * more <= free) return calm
    return card.least * more <= free ? Math.min(UNSURE * calm, SELDOM) : SELDOM
  }

  /** From the first step on a card has to be known to be too slow. `part`: of the time of a picture that it needs. */
  private isOver(isLate: boolean, part: number): boolean {
    return this.steps < PIXELS.length - 1 && (part > OVER || (isLate && part > BUSY))
  }
}
