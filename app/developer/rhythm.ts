import type { Meter, Summary } from './meter.ts'

/** So many empty pictures tell the rhythm, and most of them must agree. Then it gives up. */
const [EMPTY, AGREE, MOST] = [16, 12, 64]
/** Milliseconds. If pictures come faster than this, the browser does not wait for a screen. */
const FASTEST = 1.5
/** Times that differ less are the same rhythm. */
const SAME = 1.15

export const alike = (a: number, b: number) => a < b * SAME && b < a * SAME

/**
 * Finds out how often the screen changes. The game cannot tell while it draws, because a slow one
 * keeps an even rhythm of its own. So it leaves out some pictures, for about a quarter of a second.
 */
export class Rhythm {
  private readonly meter: Meter
  private readonly gaps = new Float64Array(EMPTY)
  private left = 0
  private last = 0
  /** The last answer in milliseconds, and the rhythms of the game that made it ask since then. */
  private answer = 0
  private readonly heard: number[] = []

  constructor(meter: Meter) {
    this.meter = meter
  }

  ask(): void {
    this.left = MOST
    this.meter.screen = 0
  }

  /** A picture begins. True if it has to stay empty. */
  begin(now: number): boolean {
    if (!this.left) return false
    this.left--
    this.gaps[this.left % EMPTY] = now - this.last
    this.last = now
    // The first gap is the one before it asked
    const found = MOST - this.left > EMPTY ? rhythmOf(this.gaps) : 0
    if (!found) return true
    this.left = 0
    // On another screen the same rhythm can mean something else, but not the one just heard
    if (!alike(found, this.answer)) this.heard.splice(0, this.heard.length - 1)
    this.answer = this.meter.screen = found
    return true
  }

  /**
   * Asks again when the game keeps to another rhythm: the screen may have changed. Only once for
   * each rhythm, or a slow game that goes to and fro would be stopped every time.
   */
  hear({ steady }: Summary): void {
    if (!steady || this.left || alike(steady, this.meter.screen)) return
    if (this.heard.some(rhythm => alike(steady, rhythm))) return
    this.heard.push(steady)
    this.ask()
  }
}

/** Milliseconds between two changes of the screen, 0 if these gaps do not tell. */
export function rhythmOf(gaps: Float64Array): number {
  const middle = gaps.toSorted()[gaps.length >> 1]!
  // One more, because a clock in whole milliseconds turns 6.9 into 6 and 7
  const same = gaps.filter(gap => Math.abs(gap - middle) <= middle * (SAME - 1) + 1)
  const found = same.reduce((sum, gap) => sum + gap, 0) / same.length
  return same.length >= AGREE && found > FASTEST ? found : 0
}
