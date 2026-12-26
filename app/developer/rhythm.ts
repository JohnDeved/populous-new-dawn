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
  /** Milliseconds between pictures, when they made it ask the last time. */
  private heard = 0

  constructor(meter: Meter) {
    this.meter = meter
  }

  ask(): void {
    this.left = MOST
    this.heard = this.meter.screen = 0
  }

  /** A picture begins. True if it has to stay empty. */
  begin(now: number): boolean {
    if (!this.left) return false
    this.left--
    this.gaps[this.left % EMPTY] = now - this.last
    this.last = now
    // The first gap is the one before it asked
    if (MOST - this.left > EMPTY) this.meter.screen = rhythmOf(this.gaps)
    if (this.meter.screen) this.left = 0
    return true
  }

  /** Asks again, once, when the game keeps to another rhythm: the screen may have changed. */
  hear({ steady }: Summary): void {
    const { screen } = this.meter
    if (!steady || this.left || alike(steady, screen) || alike(steady, this.heard)) return
    this.ask()
    this.heard = steady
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
