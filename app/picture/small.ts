import { DataTexture, LinearFilter, RepeatWrapping } from 'three/webgpu'
import { beside, Painter } from './bake.ts'
import { withCopies } from './crisp.ts'
import { MAP } from './ground.ts'

/** Pixels along each side of a cell. */
export const TEXELS = 8
const SIZE = MAP * TEXELS
const CELLS = MAP * MAP

/** All cells of the map in one small picture, for the world view (004bee20). */
export class SmallLand extends Painter {
  private readonly texels = new Uint32Array(SIZE * SIZE)
  readonly picture = new DataTexture(new Uint8Array(this.texels.buffer), SIZE, SIZE)

  constructor() {
    super()
    this.picture.magFilter = this.picture.minFilter = LinearFilter
    this.picture.wrapS = this.picture.wrapT = RepeatWrapping
  }

  /** From now on the card also has smaller copies of it. */
  withCopies(): DataTexture {
    this.picture.dispose()
    this.picture.needsUpdate = true
    return withCopies(this.picture)
  }

  update(): void {
    if (!this.count) return
    while (this.count) this.paintSmall(this.take())
    this.picture.needsUpdate = true
  }

  /** As `paint`, but it takes every fourth number of the detail, and not its slope. */
  private paintSmall(cell: number): void {
    const { rows, darkness, cliffs, seen, strength, heights, slopes, fades, detail } = this
    const right = beside(cell, 1)
    const below = (cell + MAP) & (CELLS - 1)
    const both = beside(below, 1)
    const value = (corners: Int32Array, x: number, y: number) =>
      (corners[cell]! * (8 - x) + corners[right]! * x) * (8 - y) +
      (corners[below]! * (8 - x) + corners[both]! * x) * y
    const [column, row] = [cell & (MAP - 1), cell >> 7]
    for (let y = 0; y < TEXELS; y++) {
      for (let x = 0; x < TEXELS; x++) {
        const bump = detail[((((row & 7) * TEXELS + y) << 8) + (column & 7) * TEXELS + x) * 4]!
        const shade = Math.min(Math.max((value(darkness, x, y) >> 6) + (bump >> 2), 0), 255)
        const flat = value(rows, x, y) >> 6
        const at = ((flat + ((strength[flat]! * bump) >> 10)) << 8) + shade
        const colour = slopes[((value(cliffs, x, y) >> 8) << 7) + heights[at]!]!
        this.texels[(row * TEXELS + y) * SIZE + column * TEXELS + x] =
          this.pixels[fades[((value(seen, x, y) >> 6) << 8) + colour]!]!
      }
    }
  }
}
