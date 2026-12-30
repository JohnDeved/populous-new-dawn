/**
 * Where the mist lies over land that nobody has seen, in missions that hide it. The engine shows a cell at once.
 * Here the mist opens in its own time: its edge runs from the land that is known into the new land.
 */
import { MAP } from '../ground.ts'

const CELLS = MAP * MAP
/** Bytes of a cell. */
const CELL = 16
/** Bit of a cell's flags: the player's tribe has seen it. */
const SEEN = 8
/** Farther than this from the edge, in cells, all mist is the same. */
export const DEEP = 4
/** Cells that the edge moves in a second, and so much more for each cell that a place lies inside of the seen land. */
const [OPENS, FIRST] = [2.6, 0.25]
/** Seconds until all that the engine shows in a new cell is there. */
export const APPEARS = 0.4
/** The way to a neighbour across a corner. */
const ASLANT = Math.SQRT2

export class Unseen {
  /** For each cell how deep it lies in the mist, in cells: 0 is the first in it, -1 the last seen one. */
  readonly depth = new Float32Array(CELLS)
  /** 1 where a cell has just been seen, down to 0. */
  readonly fresh = new Float32Array(CELLS)
  /** The same two numbers for the card. */
  readonly bytes = new Uint8Array(2 * CELLS)
  private readonly goal = new Float32Array(CELLS)
  private readonly away = new Float32Array(CELLS)
  private readonly seen = new Uint8Array(CELLS)
  private isNew = true
  private moves = false

  /** Another mission: all is at once as the engine says. */
  clear(): void {
    this.isNew = true
  }

  /** The engine has moved on. `cells`: where they lie in its memory. */
  turn(memory: Uint8Array, cells: number): void {
    const { seen, goal, depth, fresh, isNew } = this
    let changed = isNew
    for (let i = 0; i < CELLS; i++) {
      const now = (memory[cells + CELL * i]! & SEEN) / SEEN
      if (now === seen[i]) continue
      seen[i] = now
      fresh[i] = now
      changed = true
    }
    if (!changed) return
    this.measure(1)
    for (let i = 0; i < CELLS; i++) if (!seen[i]) goal[i] = this.away[i]! - 1
    this.measure(0)
    for (let i = 0; i < CELLS; i++) if (seen[i]) goal[i] = -this.away[i]!
    this.moves = true
    if (!isNew) return
    this.isNew = false
    depth.set(goal)
    fresh.fill(0)
  }

  /** A new picture, `dt` seconds later. True if the numbers for the card have changed. */
  look(dt: number): boolean {
    if (!this.moves) return false
    const { depth, fresh, goal, bytes } = this
    this.moves = false
    for (let i = 0; i < CELLS; i++) {
      const way = goal[i]! - depth[i]!
      if (way) {
        const step = dt * OPENS * (1 + FIRST * Math.max(-goal[i]!, 0))
        depth[i] = Math.abs(way) <= step ? goal[i]! : depth[i]! + Math.sign(way) * step
      }
      fresh[i] = Math.max(fresh[i]! - dt / APPEARS, 0)
      if (way || fresh[i]) this.moves = true
      bytes[2 * i] = Math.round(((depth[i]! + DEEP) / (2 * DEEP)) * 255)
      bytes[2 * i + 1] = Math.round(fresh[i]! * 255)
    }
    return true
  }

  /** How far each cell is from the nearest that is seen (1) or not (0), up to DEEP. */
  private measure(which: number): void {
    const { away, seen } = this
    for (let i = 0; i < CELLS; i++) away[i] = seen[i] === which ? 0 : DEEP
    // Down and back up, and once more because the map goes on around its edges
    for (let round = 0; round < 2; round++) {
      for (let cell = 0; cell < CELLS; cell++) this.ask(cell, 1)
      for (let cell = CELLS - 1; cell >= 0; cell--) this.ask(cell, -1)
    }
  }

  private ask(cell: number, way: 1 | -1): void {
    const { away } = this
    const at = (right: number, down: number) =>
      away[((cell + way * down * MAP) & (CELLS - MAP)) | ((cell + way * right) & (MAP - 1))]!
    away[cell] = Math.min(
      away[cell]!,
      at(-1, 0) + 1,
      at(0, -1) + 1,
      at(-1, -1) + ASLANT,
      at(1, -1) + ASLANT
    )
  }
}
