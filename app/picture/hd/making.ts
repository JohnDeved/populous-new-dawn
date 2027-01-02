/**
 * What the ground of each cell is made of, for the two small pictures of `Materials`: its mean colour, and how much of it
 * is grains, plants, rock and water. Without the card, so that other threads can do it too.
 */
import {
  cellAt,
  CLIFF_ROW,
  EVEN,
  FINE,
  GROUND_ROW,
  LAVA,
  madeOf,
  type Painter,
  ramp,
  ROWS,
  sandLeft,
  STEPS,
  WATERY,
} from '../bake.ts'
import type { Footprints } from '../footprints.ts'
import { MAP } from '../ground.ts'
import type { Digs } from './digs.ts'
import { patches } from './patches.ts'

const CELLS = MAP * MAP
/** Texels along each side of a cell in both pictures. */
export const PARTS = 8
/** Steps of cliffs from which ground turns to rock, and at which it is nothing else. */
const CLIFFS = [20, 64] as const
/** The same for the slope of the land. */
const STEEP = [0.75, 1.3] as const
/** A path is worn halfway after so many steps on each pixel. */
const WORN = 0.3

export class Making {
  /** The mean colour of each cell, red, green and blue. */
  readonly mean = new Uint8Array(3 * CELLS)
  /** The most plants in each cell, 0 to 255. */
  readonly plants = new Uint8Array(CELLS)
  /** A row of cells of both pictures, which `paint` paints into. */
  readonly bytes = [
    new Uint8Array(4 * PARTS * PARTS * MAP),
    new Uint8Array(4 * PARTS * PARTS * MAP),
  ] as const
  /** For each row and step of cliffs: grains and plants, 0 to 255. */
  table = new Uint8Array(2 * ROWS * STEPS)
  /** 1 for the cells of swamps. */
  swamps = new Uint8Array(CELLS)
  /** Where something has gone into the ground or come out of it. */
  digs: Digs | undefined
  /** Footprints on each part of the cell that is painted now, with a border of one part. */
  private readonly trodden = new Uint32Array((PARTS + 2) ** 2)
  private readonly footprints: Pick<Footprints, 'onPixels'> | undefined

  constructor(footprints?: Pick<Footprints, 'onPixels'>) {
    this.footprints = footprints
  }

  /** The table of another landscape. */
  load(painter: Painter): void {
    this.table.fill(0)
    for (let step = 0; step < STEPS; step++) {
      const calm = painter.calmOf(step, EVEN)
      for (let row = 0; row < ROWS; row++) {
        const at = 4 * row
        if (calm[at + 3] === WATERY) continue
        const [grains, plants] = madeOf(calm[at]!, calm[at + 1]!, calm[at + 2]!, painter.isDesert)
        this.table[2 * (step * ROWS + row)] = 255 * grains
        this.table[2 * (step * ROWS + row) + 1] = 255 * plants
      }
    }
  }

  /** A cell into both pictures, from the texel `at` of a row that is `width` wide. */
  paint(painter: Painter, cell: number, at: number, width: number): void {
    const { rows, cliffs, darkness, detail } = painter
    const { table } = this
    const [colour, made] = this.bytes
    const [b, c, d] = [next(cell, 1, 0), next(cell, 0, 1), next(cell, 1, 1)]
    const high = (corner: number) => rows[corner]! - (cliffs[corner] ? CLIFF_ROW : GROUND_ROW)
    const [across, down] = [high(b) + high(d), high(cell) + high(c)]
    const steep = Math.hypot(across - down, high(c) + high(d) - high(cell) - high(b)) / 512
    const slope = ramp(STEEP[0], STEEP[1], steep)
    const four = [cell, b, c, d]
    const [sands, highs] = [four.map(one => painter.sandAt(one)), four.map(high)]
    const steeps = four.map(one => painter.steepAt(one))
    // The shore is known once there are colours
    painter.calmOf(0, EVEN)
    const wanders = patches()
    const { shore } = painter
    const isTrodden = this.near(cell, this.footprints?.onPixels)
    if (isTrodden) this.addMarks(cell)
    const isWet = this.near(cell, this.swamps)
    const step = FINE / PARTS
    let most = 0
    const sums = [0, 0, 0]
    for (let i = 0; i < PARTS * PARTS; i++) {
      const [x, y] = [i % PARTS, Math.floor(i / PARTS)]
      const [u, v] = [(x + 0.5) / PARTS, (y + 0.5) / PARTS]
      // Shares of the four corners
      const [ka, kb, kc, kd] = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]
      const row = rows[cell]! * ka + rows[b]! * kb + rows[c]! * kc + rows[d]! * kd
      const cliff = cliffs[cell]! * ka + cliffs[b]! * kb + cliffs[c]! * kc + cliffs[d]! * kd
      const dark = darkness[cell]! * ka + darkness[b]! * kb + darkness[c]! * kc + darkness[d]! * kd
      const isLava = cliff >= LAVA
      const calm = painter.calmOf(cliff >> 2, isLava ? EVEN : dark)
      const strength = Math.min(Math.max(3 * row - 64, 320), 1024)
      let [red, green, blue, grains, plants] = [0, 0, 0, 0, 0]
      for (let k = 0; k < 4; k++) {
        const left = ((cell & 7) * FINE + x * step + 2 * (k & 1) + 1) & 255
        const top = (((cell >> 7) & 7) * FINE + y * step + 2 * (k >> 1) + 1) & 255
        const bump = detail[(top << 8) + left]!
        const rough = Math.min(Math.max(Math.round(row + (strength * bump) / 1024), 0), ROWS - 1)
        red += calm[4 * rough]!
        green += calm[4 * rough + 1]!
        blue += calm[4 * rough + 2]!
        const from = 2 * ((cliff >> 2) * ROWS + rough)
        grains += table[from]!
        plants += table[from + 1]!
      }
      const [least, brightest] = [Math.min(red, green, blue), Math.max(red, green, blue, 1)]
      // Snow also lies on what is steep
      const white = painter.isDesert
        ? 0
        : ramp(0.24, 0.1, 1 - least / brightest) * ramp(4 * 80, 4 * 130, brightest)
      // Dull grey ground is stone, also where it is flat
      const grey = ramp(0.32, 0.18, 1 - least / brightest) * ramp(4 * 130, 4 * 100, brightest)
      const wet = isLava ? 1 : isWet ? this.wetAt(cell, u, v) : 0
      const stone = Math.max(ramp(CLIFFS[0], CLIFFS[1], cliff), slope, grey) * (1 - white)
      // The mud of a swamp covers it: rock and water that are more than 1 together are lava, see `lavaOf`
      const rock = isLava ? 1 : Math.min(stone, 1 - wet)
      const bare = isLava ? 0 : 1 - rock
      const worn = isTrodden ? this.wornAt(x, y) : 0
      // As the painter does it, see `Painter.shored`
      const wander =
        wanders[
          (((cell >> 7) * FINE + y * step + 2) & 255) * 256 +
            (((cell & 7) * FINE + x * step + 2) & 255)
        ]!
      const between = (of: number[]) => of[0]! * ka + of[1]! * kb + of[2]! * kc + of[3]! * kd
      const sand = isLava ? -1 : sandLeft(between(sands), between(highs), between(steeps), wander)
      const beach = ramp(-0.12, 0.12, sand)
      const broken = isLava ? 0 : this.brokenAt(cell, u, v, wander)
      const grown =
        Math.max(plants / 4, 160 * wet) *
        bare *
        (1 - ramp(0.25, 0.75, worn)) *
        (1 - ramp(-0.9, 0.05, sand)) *
        (1 - ramp(0.3, 0.6, broken))
      const to = 4 * (y * width + at + x)
      colour[to] = (red / 4) * (1 - beach) + shore.sand[0]! * beach
      sums[0]! += red / 4
      sums[1]! += green / 4
      sums[2]! += blue / 4
      colour[to + 1] = (green / 4) * (1 - beach) + shore.sand[1]! * beach
      colour[to + 2] = (blue / 4) * (1 - beach) + shore.sand[2]! * beach
      // The other way round, because it is hardly ever there
      colour[to + 3] = 255 * (1 - broken)
      made[to] = Math.max(grains / 4, 255 * beach) * bare * (1 - wet)
      made[to + 1] = grown
      made[to + 2] = 255 * rock
      made[to + 3] = 255 * wet
      most = Math.max(most, grown)
    }
    this.plants[cell] = most
    for (let k = 0; k < 3; k++) this.mean[3 * cell + k] = sums[k]! / PARTS ** 2
  }

  /**
   * How deep people have worn a path in this part of the cell, 0 to 1: a little after some steps, and never
   * more than the ground gives way. The parts around count too, also those of the cells beside it, so it is
   * one path and no row of squares.
   */
  private wornAt(x: number, y: number): number {
    const { trodden } = this
    const at = (y + 1) * (PARTS + 2) + x + 1
    const line = (from: number) => trodden[from - 1]! + 2 * trodden[from]! + trodden[from + 1]!
    const sum = line(at - PARTS - 2) + 2 * line(at) + line(at + PARTS + 2)
    const mean = sum / (16 * (FINE / PARTS) ** 2)
    return mean / (mean + WORN)
  }

  /** Counts the footprints on each part of a cell, and on the parts around it. */
  private addMarks(cell: number): void {
    const { onPixels } = this.footprints!
    const step = FINE / PARTS
    for (let y = -1, to = 0; y <= PARTS; y++) {
      const row = Math.floor(y / PARTS)
      for (let x = -1; x <= PARTS; x++, to++) {
        const column = Math.floor(x / PARTS)
        const pixels = onPixels[next(cell, column, row)]
        let sum = 0
        if (pixels) {
          const from = ((y - row * PARTS) * FINE + x - column * PARTS) * step
          for (let i = 0; i < step; i++) {
            for (let k = 0; k < step; k++) sum += pixels[from + i * FINE + k]!
          }
        }
        this.trodden[to] = sum
      }
    }
  }

  private brokenAt(cell: number, u: number, v: number, wander: number): number {
    const { digs } = this
    if (!digs?.holes.size) return 0
    return digs.brokenAt(((cell & (MAP - 1)) + u) * 512, ((cell >> 7) + v) * 512, wander)
  }

  /** There is a swamp or a path. */
  hasMore(cell: number): boolean {
    return this.near(cell, this.swamps) || this.near(cell, this.footprints?.onPixels)
  }

  /** Something is in this cell or in one around it. */
  private near(cell: number, what?: ArrayLike<unknown>): boolean {
    if (!what) return false
    for (let i = 0; i < 9; i++)
      if (what[next(cell, (i % 3) - 1, Math.floor(i / 3) - 1)]) return true
    return false
  }

  /** Swamps end softly half a cell around their cells. */
  private wetAt(cell: number, u: number, v: number): number {
    const [x, y] = [Math.floor(u - 0.5), Math.floor(v - 0.5)]
    const [right, low] = [u - 0.5 - x, v - 0.5 - y]
    const has = (more: number, below: number) => this.swamps[next(cell, x + more, y + below)]!
    const sum =
      (has(0, 0) * (1 - right) + has(1, 0) * right) * (1 - low) +
      (has(0, 1) * (1 - right) + has(1, 1) * right) * low
    return ramp(0.2, 0.8, sum)
  }
}

/** The cell so many columns and rows away. */
export const next = (cell: number, x: number, y: number) =>
  cellAt((cell & (MAP - 1)) + x, (cell >> 7) + y)
