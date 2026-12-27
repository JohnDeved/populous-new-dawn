/**
 * Land that has just come out of the sea or gone under: how much water still stands on each corner, how wet
 * it is, and how the sea still foams where it has come in. The rules change a corner at once. Here it takes
 * its time.
 */
import { MAP } from '../ground.ts'

const CELLS = MAP * MAP
/** Turns until the water has run off new land, until that is dry, and until the sea over sunken land is calm. */
export const [RUNS_OFF, DRIES, CALMS] = [34, 170, 40]

export class Floods {
  /** For each corner, 1 at the beginning and 0 when it is over: water on it, wetness, foam over what has sunk. */
  readonly numbers = new Float32Array(3 * CELLS)
  /** Somewhere is still something to see. */
  active = false

  /** A corner has become land, or sea. */
  change(corner: number, isLand: boolean): void {
    const { numbers } = this
    const at = 3 * corner
    numbers[at] = isLand ? 1 : 0
    numbers[at + 1] = isLand ? 1 : 0
    numbers[at + 2] = isLand ? 0 : 1
    this.active = true
  }

  /** Another mission: nothing of the old one stays. */
  clear(): void {
    this.numbers.fill(0)
    this.active = false
  }

  /** A turn of the game. True if a number has changed. */
  turn(): boolean {
    if (!this.active) return false
    const { numbers } = this
    this.active = false
    for (let at = 0; at < numbers.length; at += 3) {
      if (!numbers[at + 1] && !numbers[at + 2]) continue
      this.active = true
      numbers[at] = Math.max(numbers[at]! - 1 / RUNS_OFF, 0)
      numbers[at + 1] = Math.max(numbers[at + 1]! - 1 / DRIES, 0)
      numbers[at + 2] = Math.max(numbers[at + 2]! - 1 / CALMS, 0)
    }
    return true
  }
}
