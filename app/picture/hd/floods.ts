/**
 * Land that has just come out of the sea or gone under: how much water still stands on each corner, how wet
 * it is, and how the sea still foams where it has come in. The engine changes a corner at once. Here it takes
 * its time.
 */
import { MAP } from '../ground.ts'

const CELLS = MAP * MAP
/** Turns until the water has run off new land, until that is dry, and until the sea over sunken land is calm. */
export const [RUNS_OFF, DRIES, CALMS] = [46, 120, 40]

export class Floods {
  /**
   * For each corner, 0 where nothing happens: water on new land, from 1 on. How wet that is, so that the dry
   * land beside it gets wet slowly. What is left of the time in which the sea foams over sunken land. And
   * how much it foams now.
   */
  readonly numbers = new Float32Array(4 * CELLS)

  /** A corner has become land, or sea. */
  change(corner: number, isLand: boolean): void {
    this.numbers.set(isLand ? [1, 0, 0, 0] : [0, 0, 1, 0], 4 * corner)
  }

  /** Another mission: nothing of the old one stays. */
  clear(): void {
    this.numbers.fill(0)
  }

  /** A turn of the game for a corner. True if its numbers have changed. */
  turn(corner: number): boolean {
    const { numbers } = this
    const at = 4 * corner
    let [water, wet, sunk] = [numbers[at]!, numbers[at + 1]!, numbers[at + 2]!]
    if (!water && !wet && !sunk) return false
    water = Math.max(water - 1 / RUNS_OFF, 0)
    wet = water ? Math.min(4 * (1 - water), 1) : Math.max(wet - 1 / DRIES, 0)
    sunk = Math.max(sunk - 1 / CALMS, 0)
    // From nothing to the most and back
    const foams = 4 * Math.max(water * (1 - water), sunk * (1 - sunk))
    numbers.set([water, wet, sunk, foams], at)
    return true
  }
}
