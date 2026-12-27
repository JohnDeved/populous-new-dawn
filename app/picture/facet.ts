import type { Screen } from '../parts.ts'
import { BIT, type Ground } from './ground.ts'
import type { Stage } from './stage.ts'
import { bucketOf, meanOf, type View } from './view.ts'

/** Land under a building or a Stone Head is this much deeper. */
const FOOTPRINT = 0x100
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

  /** Find a corner of a cell on the screen, counted from the camera's cell. `View.found` has it. */
  corner(column: number, row: number): boolean {
    const { cell, odd } = this.view
    const across = column + cell.value.x
    const down = row + cell.value.y
    const height = this.ground.cornerAt(across, down)
    return this.view.locate(across * 512 + odd.value.x, down * 512 + odd.value.y, height)
  }

  /** Bring a triangle onto the screen. False: we see its back, or it is behind the eye. */
  place(column: number, row: number, half: number): boolean {
    const { screen, depths, ground, view } = this
    const { cell, found } = view
    let sum = 0
    const isUnder = ground.bitsAt(column + cell.value.x, row + cell.value.y) & BIT.under
    let bias = isUnder ? FOOTPRINT : 0
    for (let i = 0; i < 3; i++) {
      const across = column + HALVES[half]![2 * i]!
      const down = row + HALVES[half]![2 * i + 1]!
      if (!this.corner(across, down)) return false
      screen[2 * i] = found.x
      screen[2 * i + 1] = found.y
      sum += depths[i] = found.depth
      if (ground.bitsAt(across + cell.value.x, down + cell.value.y) & BIT.footprint)
        bias = FOOTPRINT
    }
    this.bucket = bucketOf(meanOf(sum), bias)
    return side(screen, 0, 2, screen[4]!, screen[5]!) > 0
  }
}

/**
 * On which side of an edge a point lies, for corners of a triangle at these places of a list.
 * Inside, or if we see its front, it is above 0.
 */
export function side(at: Float64Array, from: number, to: number, x: number, y: number): number {
  const ax = at[from]!
  const ay = at[from + 1]!
  return (at[to]! - ax) * (y - ay) - (at[to + 1]! - ay) * (x - ax)
}

/**
 * The original leaves out triangles wholly left of, right of or below the picture (0046d970). The
 * corners are numbers of points in a list, `shift` is that of the view.
 */
export function isInPicture(
  at: Float64Array,
  a: number,
  b: number,
  c: number,
  { panel, width, height }: Screen,
  shift: number
): boolean {
  const ax = at[2 * a]! - shift
  const bx = at[2 * b]! - shift
  const cx = at[2 * c]! - shift
  if (Math.max(ax, bx, cx) < panel || Math.min(ax, bx, cx) >= width) return false
  return Math.min(at[2 * a + 1]!, at[2 * b + 1]!, at[2 * c + 1]!) - shift < height
}
