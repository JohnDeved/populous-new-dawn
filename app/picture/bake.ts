import type { Game } from '../../game/game.ts'
import type { Colours } from './colours.ts'
import { type Ground, MAP } from './ground.ts'

/** Pixels along each side of a cell: the original's high landscape detail. */
export const TEXELS = 32
const CELLS = MAP * MAP
/** Bytes of a cell, and where its parts are. */
const [CELL, HEIGHT, CLIFF, DARKNESS] = [16, 4, 10, 13]
/** Bit of a cell's flags: the player's tribe has been here. */
const SEEN = 8
/** Rows of `bigf0` where flat ground and cliffs of height 0 begin, and the last one for cliffs. */
const [GROUND_ROW, CLIFF_ROW, LAST_ROW] = [75, 150, 1022]
/** Row of `fade0` that changes nothing. Row 0 is ground that nobody has seen. */
const PLAIN = 32
/** Fraction bits of a value on its way through a cell. They hold every step exactly. */
const FRACTION = 10

/**
 * Paints the ground: every cell has its own picture, made from the corners of the cell and the
 * tables of the landscape (004bf860). The values of the corners run evenly through the cell.
 */
export class Painter {
  /** The cells to paint, `count` of them. */
  readonly changed = new Uint16Array(CELLS)
  count = 0

  private readonly waiting = new Uint8Array(CELLS)
  protected readonly rows = new Int32Array(CELLS)
  protected readonly darkness = new Int32Array(CELLS)
  protected readonly cliffs = new Int32Array(CELLS)
  protected readonly seen = new Int32Array(CELLS)
  /** How strong the detail shows in each row. */
  protected readonly strength = Int32Array.from({ length: 1152 }, (_, row) =>
    Math.min(Math.max(3 * row - 64, 320), 1024)
  )
  protected heights: Uint8Array = new Uint8Array()
  protected slopes: Uint8Array = new Uint8Array()
  protected fades: Uint8Array = new Uint8Array()
  protected detail: Int8Array = new Int8Array()
  protected pixels = new Uint32Array()

  /** Take the tables of a landscape. All cells have to be painted. */
  load(colours: Colours): void {
    this.heights = colours.file('bigf0')
    this.slopes = colours.file('cliff0')
    this.fades = colours.file('fade0')
    const { buffer, byteOffset, length } = colours.file('disp0')
    this.detail = new Int8Array(buffer, byteOffset, length)
    this.pixels = colours.pixels
    for (let i = 0; i < CELLS; i++) this.changed[i] = i
    this.count = CELLS
    this.waiting.fill(1)
  }

  /** Compare the corners with the memory. A corner belongs to four cells. */
  look(game: Game, ground: Ground): void {
    const { bytes, data } = game.rules
    const { rows, darkness, cliffs, seen } = this
    const { fog } = ground
    let cell = game.state.cells
    for (let i = 0; i < CELLS; i++, cell += CELL) {
      const height = data.getInt16(cell + HEIGHT, true)
      const cliff = bytes[cell + CLIFF]!
      const row = cliff ? Math.min(height + CLIFF_ROW, LAST_ROW) : height + GROUND_ROW
      const dark = bytes[cell + DARKNESS]!
      const fade = fog && !(bytes[cell]! & SEEN) ? 0 : PLAIN
      if (row === rows[i] && dark === darkness[i] && cliff === cliffs[i] && fade === seen[i]) {
        continue
      }
      rows[i] = row
      darkness[i] = dark
      cliffs[i] = cliff
      seen[i] = fade
      const left = beside(i, -1)
      this.add(i)
      this.add(left)
      this.add((i - MAP) & (CELLS - 1))
      this.add((left - MAP) & (CELLS - 1))
    }
  }

  private add(cell: number): void {
    if (this.waiting[cell]) return
    this.waiting[cell] = 1
    this.changed[this.count++] = cell
  }

  /** The cells are painted. */
  done(): void {
    this.waiting.fill(0)
    this.count = 0
  }

  /** Paint a cell into a picture that is `width` wide, from the pixel `at` on. */
  paint(cell: number, out: Uint32Array, at: number, width: number): void {
    const { rows, darkness, cliffs, seen, strength, heights, slopes, fades, detail, pixels } = this
    // The corners: this one, to the right, below, and both
    const a = cell
    const b = beside(cell, 1)
    const c = (cell + MAP) & (CELLS - 1)
    const d = beside(c, 1)
    const [detailX, detailY] = [(cell & 7) * TEXELS, ((cell >> 7) & 7) * TEXELS]
    for (let y = 0; y < TEXELS; y++) {
      let row = start(rows[a]!, rows[c]!, y)
      let dark = start(darkness[a]!, darkness[c]!, y)
      let cliff = start(cliffs[a]!, cliffs[c]!, y)
      let fade = start(seen[a]!, seen[c]!, y)
      const rowStep = step(rows[a]!, rows[b]!, rows[c]!, rows[d]!, y)
      const darkStep = step(darkness[a]!, darkness[b]!, darkness[c]!, darkness[d]!, y)
      const cliffStep = step(cliffs[a]!, cliffs[b]!, cliffs[c]!, cliffs[d]!, y)
      const fadeStep = step(seen[a]!, seen[b]!, seen[c]!, seen[d]!, y)
      // The detail repeats every 8 cells. Its slope is measured across, down and to the right
      const here = (detailY + y) << 8
      const next = ((detailY + y + 1) & 255) << 8
      for (let x = 0; x < TEXELS; x++) {
        const bump = detail[here + detailX + x]!
        const slope = detail[next + ((detailX + x + 1) & 255)]! - bump
        let shade = (dark >> FRACTION) + (slope >> 2)
        if (shade < 0) shade = 0
        else if (shade > 255) shade = 255
        const flat = row >> FRACTION
        const ground = heights[((flat + ((strength[flat]! * bump) >> 10)) << 8) + shade]!
        // The tables of cliffs have one row for four steps
        const colour = slopes[((cliff >> (FRACTION + 2)) << 7) + ground]!
        out[at + x] = pixels[fades[((fade >> FRACTION) << 8) + colour]!]!
        row += rowStep
        dark += darkStep
        cliff += cliffStep
        fade += fadeStep
      }
      at += width
    }
  }
}

/** Value at the left edge, `y` pixels down. */
const start = (a: number, c: number, y: number) => (a << FRACTION) + (c - a) * TEXELS * y
/** How much it changes with each pixel to the right. */
const step = (a: number, b: number, c: number, d: number, y: number) =>
  (b - a) * TEXELS + (d - c - b + a) * y

/** The next cell to the right (1) or left (-1), around the world. */
export const beside = (cell: number, way: number) => (cell & -MAP) | ((cell + way) & (MAP - 1))
