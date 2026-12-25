import { BIT, type Ground } from './ground.ts'
import type { Stage } from './stage.ts'
import { bucketOf, type View } from './view.ts'

/** Depth that the original adds to that of each corner, and once more for land under a building. */
const [MIDDLE, FOOTPRINT] = [0x7000, 0x100]
/** The two triangles of a cell, column and row of each corner. The second pair is for crossed cells. */
export const HALVES = [
  [0, 0, 0, 1, 1, 1],
  [1, 1, 1, 0, 0, 0],
  [1, 0, 0, 0, 0, 1],
  [0, 1, 1, 1, 1, 0],
] as const

/** A triangle of the land as land.ts paints it, for the processor (0046d070, 0046e930). */
export class Facet {
  /** x and y of the corners on the screen, in units. */
  readonly screen = new Float64Array(6)
  /** Depths of the corners. */
  readonly depths = new Float64Array(3)
  bucket = 0
  private readonly ground: Ground
  private readonly view: View

  constructor({ ground, view }: Pick<Stage, 'ground' | 'view'>) {
    this.ground = ground
    this.view = view
  }

  /** The first triangle of a cell in `HALVES`. The other one comes behind it. Counted from the camera's cell. */
  first(column: number, row: number): number {
    const { x, y } = this.view.cell.value
    return this.ground.bitsAt(column + x, row + y) & BIT.crossed ? 2 : 0
  }

  /** Bring a triangle onto the screen. False: we see its back, or it is behind the eye. */
  place(column: number, row: number, half: number): boolean {
    const { screen, depths, ground, view } = this
    const { cell, odd, found } = view
    let [sum, bias] = [0, 0]
    for (let i = 0; i < 3; i++) {
      const across = column + HALVES[half]![2 * i]! + cell.value.x
      const down = row + HALVES[half]![2 * i + 1]! + cell.value.y
      const height = ground.cornerAt(across, down)
      if (!view.locate(across * 512 + odd.value.x, down * 512 + odd.value.y, height)) return false
      screen[2 * i] = found.x
      screen[2 * i + 1] = found.y
      sum += depths[i] = found.depth
      if (ground.bitsAt(across, down) & BIT.footprint) bias = FOOTPRINT
    }
    this.bucket = bucketOf(Math.floor(((sum + 3 * MIDDLE) * 85) / 256) - MIDDLE, bias)
    return side(screen, 0, 2, screen[4]!, screen[5]!) > 0
  }
}

/**
 * On which side of an edge a point lies, for corners of a triangle at these places of a list.
 * Inside, or if we see its front, it is above 0.
 */
export function side(at: Float64Array, from: number, to: number, x: number, y: number): number {
  const [ax, ay, bx, by] = [at[from]!, at[from + 1]!, at[to]!, at[to + 1]!]
  return (bx - ax) * (y - ay) - (by - ay) * (x - ax)
}
