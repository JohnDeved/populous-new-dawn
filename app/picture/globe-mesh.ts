import { type Disc, EDGE } from './disc.ts'
import { MAP } from './ground.ts'
import { TEXELS } from './small.ts'

/** Side of the squares, in cells. The original has a texture for each. */
const SQUARE = 4
/** Points on the edge of the globe where the squares are cut finer. */
const RIM = 80
/** They are also cut in one place: half its side, and how far right of and below the camera. */
const [PATCH, ASIDE] = [5, 10]
/** Squares fall into 8 triangles at most. */
const MOST = 8 * (MAP / SQUARE) ** 2
/** Numbers for each corner. */
export const CORNER = 4

/** The land in the world view, cut into triangles like the original's (0042ea10). For exact pictures. */
export class GlobeMesh {
  /** Way from the middle of the screen, up is north, and place in the picture of the land. */
  readonly corners = new Float32Array(MOST * 3 * CORNER)
  /** Number of triangles. */
  count = 0
  /** The points of the map that are corners. */
  private readonly marks = new Uint8Array(MAP * MAP)
  private disc!: Disc

  look(disc: Disc): void {
    this.disc = disc
    this.count = 0
    this.markAll()
    for (let y = 0; y < MAP; y += SQUARE) {
      for (let x = 0; x < MAP; x += SQUARE) {
        const [right, below] = [x + SQUARE, y + SQUARE]
        if ((x ^ y) & SQUARE) {
          this.shown(x, below, x, y, right, y)
          this.shown(right, y, right, below, x, below)
        } else {
          this.shown(x, y, right, y, right, below)
          this.shown(right, below, x, below, x, y)
        }
      }
    }
  }

  private markAll(): void {
    const { marks, disc } = this
    marks.fill(0)
    for (let y = 0; y < MAP; y += SQUARE) {
      for (let x = 0; x < MAP; x += SQUARE) marks[y * MAP + x] = 1
    }
    for (let i = 0; i < RIM; i++) {
      const angle = (2 * Math.PI * i) / RIM
      const right = Math.trunc(Math.sin(angle) * EDGE * 512)
      const up = Math.trunc(Math.cos(angle) * EDGE * 512)
      this.mark((disc.x + right) >> 9, (disc.y + up) >> 9)
    }
    const [column, row] = [(disc.x >> 9) + ASIDE, (disc.y >> 9) - ASIDE]
    for (let y = -PATCH; y < PATCH; y++) {
      for (let x = -PATCH; x < PATCH; x++) this.mark(column + x, row + y)
    }
  }

  /**
   * Mark a point, and the right angles of the two larger triangles that are cut there (00462ea0).
   * It lies in the middle of a square or of one of its sides.
   */
  private mark(column: number, row: number): void {
    const [x, y] = [column & (MAP - 1), row & (MAP - 1)]
    const at = y * MAP + x
    if (this.marks[at]) return
    this.marks[at] = 1
    const step = (x | y) & -(x | y)
    for (const way of [-step, step]) {
      if (!(x & step)) this.mark(x + way, y)
      else if (!(y & step)) this.mark(x, y + way)
      else this.mark(((x - step) ^ (y + way)) & (2 * step) ? x - step : x + step, y + way)
    }
  }

  private shown(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    const { disc } = this
    if (
      disc.shows(ax * 512, ay * 512) ||
      disc.shows(bx * 512, by * 512) ||
      disc.shows(cx * 512, cy * 512)
    )
      this.triangle(ax, ay, bx, by, cx, cy)
  }

  /** The second corner has the right angle. Cut at its longest side, as far as that is marked (0042df80). */
  private triangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    const [x, y] = [(ax + cx) >> 1, (ay + cy) >> 1]
    if (!((x | y) & 1) && this.marks[(y & (MAP - 1)) * MAP + (x & (MAP - 1))]) {
      this.triangle(bx, by, x, y, ax, ay)
      this.triangle(cx, cy, x, y, bx, by)
      return
    }
    const [right, below] = [Math.max(ax, bx, cx), Math.max(ay, by, cy)]
    let at = this.count++ * 3 * CORNER
    at = this.corner(at, ax, ay, right, below)
    at = this.corner(at, bx, by, right, below)
    this.corner(at, cx, cy, right, below)
  }

  private corner(at: number, x: number, y: number, right: number, below: number): number {
    const { corners, disc } = this
    const place = disc.locate(x * 512, y * 512)
    corners[at] = place.x - disc.centre.x
    corners[at + 1] = disc.centre.y - place.y
    corners[at + 2] = texel(x, right)
    corners[at + 3] = texel(y, below)
    return at + CORNER
  }
}

/** The last corner of a triangle gets one texel less, and a texture shows a bit less than all. */
function texel(cell: number, last: number): number {
  const place = cell * TEXELS - Number(cell === last)
  const inside = place % (SQUARE * TEXELS)
  return place - inside + inside * (31.5 / 32) + 0.5
}
