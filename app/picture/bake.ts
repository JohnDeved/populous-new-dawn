import type { Game } from '../../game/game.ts'
import { FINE_LAND, NO_FOOTSTEPS } from '../../game/situation.ts'
import type { Colours } from './colours.ts'
import type { Footprints } from './footprints.ts'
import { type Ground, MAP } from './ground.ts'

/** Pixels along each side of a cell: fine and coarse. The option "Landscape Detail" chooses. */
export const [FINE, COARSE] = [32, 16]
/** The tables of the landscape have as many. */
const DETAIL = 32
const CELLS = MAP * MAP
/** Bytes of a cell, and where its parts are. */
const CELL = 16
export const [HEIGHT, CLIFF, DARKNESS] = [4, 10, 13]
/** Bit of a cell's flags: the player's tribe has been here. */
const SEEN = 8
/** Rows of `bigf0` where flat ground and cliffs of height 0 begin, and the last one for cliffs. */
const [GROUND_ROW, CLIFF_ROW, LAST_ROW] = [75, 150, 1022]
/** Row of `fade0` that changes nothing. Row 0 is ground that nobody has seen. */
export const SEEN_ROW = 32
/** Darkness of flat ground without a shadow. */
const EVEN = 128
/** The rows and darknesses of `bigf0` that show open water, with its waves. */
const WET = { from: 45, to: 105, bright: 64, dark: 192 }
/** Cliffs from here on are lava. */
export const LAVA = 128
/** Heights above the sea up to which a cell can have water in it. */
const COAST = 60
/** Shades of the ground around EVEN whose colours 2D-HD mixes, or strong light shows them as confetti. */
const [SHADES, SHADE_STEP] = [9, 8]
/** Ground between water and sand is wet: this much of the light of dry sand. */
const DAMP = 0.72
/** What the colours lose in contrast the grain gets back, as a power of its light. */
const GRAIN = 1.7
/** Opacity of a pixel that is land, see `Painter.isFlat`. Water is 0, the hottest lava 255. */
const LAND = 128
/** Rows and steps of cliffs that the tables have. */
const [ROWS, STEPS] = [1152, 64]
/** Each footprint is so many rows brighter, up to the last. */
const MARK = 3
export const MOST_MARKS = 12
/** So much larger they are in a picture of their own, or its smaller copies would lose them. */
export const MARKED = 20
/** The picture of the water is made from this row and darkness, and shows the detail so strong (004bdcb0). */
export const SEA = { row: GROUND_ROW, dark: 128, strength: 425 }
/** Fraction bits of a value on its way through a cell. They hold every step exactly. */
const FRACTION = 10
const ONE = 1 << FRACTION
/** Units of the map along each side of a cell. */
export const CELL_SIZE = 512

/**
 * Paints the ground: every cell has its own picture, made from the corners of the cell and the
 * tables of the landscape (004bf860, 004c0380). The values of the corners run evenly through the
 * cell. Footprints come on top.
 */
export class Painter {
  /** Pixels along each side of a cell now. */
  side = FINE
  /** How many cells have to be painted. */
  count = 0
  /**
   * For 2D-HD: leaves out the light of the sun and the shadows of buildings, and has calmer colours. The
   * opacity of a pixel says what it is: 0 water, a half land, and up to 1 the hotter lava is.
   */
  isFlat = false
  /** Counts whenever a corner has changed. */
  version = 0

  /** These cells, in the order of their change: a ring that begins at `oldest`. */
  private readonly changed = new Uint16Array(CELLS)
  private oldest = 0
  private readonly waiting = new Uint8Array(CELLS)
  protected readonly rows = new Int32Array(CELLS)
  protected readonly darkness = new Int32Array(CELLS)
  protected readonly cliffs = new Int32Array(CELLS)
  protected readonly seen = new Int32Array(CELLS)
  /** The newest footprint of each cell. */
  private readonly newest = new Int32Array(CELLS)
  /** How many footprints are on each coarse pixel of a cell. */
  private readonly marks = new Uint16Array(COARSE * COARSE)
  /** For `isFlat`: colour of each row and step of cliffs, 0 to 255 times three, and 1 if it is water. */
  private calm = new Float32Array()
  /** How bright each darkness is, and each row of `fades`. EVEN and SEEN_ROW are 1. */
  private readonly grains = new Float32Array(256)
  private readonly gains = new Float32Array(64)
  /** How strong the detail shows in each row. */
  protected readonly strength = Int32Array.from({ length: 1152 }, (_, row) =>
    Math.min(Math.max(3 * row - 64, 320), 1024)
  )
  protected heights: Uint8Array = new Uint8Array()
  protected slopes: Uint8Array = new Uint8Array()
  protected fades: Uint8Array = new Uint8Array()
  protected detail: Int8Array = new Int8Array()
  protected pixels = new Uint32Array()
  private readonly footprints: Footprints | undefined

  constructor(footprints?: Footprints) {
    this.footprints = footprints
  }

  /** Take the tables of a landscape. All cells have to be painted. */
  load(colours: Colours): void {
    this.version++
    this.heights = colours.file('bigf0')
    this.slopes = colours.file('cliff0')
    this.fades = colours.file('fade0')
    const { buffer, byteOffset, length } = colours.file('disp0')
    this.detail = new Int8Array(buffer, byteOffset, length)
    this.pixels = colours.pixels
    this.calm = new Float32Array()
    this.addAll()
  }

  /** Compare the corners with the memory. A corner belongs to four cells. `side`: of a cell, in pixels. */
  look(game: Game, ground: Ground, side = sideOf(game)): void {
    const { bytes, data } = game.rules
    const { rows, darkness, cliffs, seen, newest, footprints } = this
    const { fog } = ground
    const { level_flags_2: options } = game.globals
    if (options & NO_FOOTSTEPS) footprints?.clear()
    if (side !== this.side) {
      this.side = side
      this.addAll()
    }
    let cell = game.state.cells
    for (let i = 0; i < CELLS; i++, cell += CELL) {
      if (footprints && newest[i] !== footprints.last[i]) {
        newest[i] = footprints.last[i]!
        this.add(i)
      }
      const height = data.getInt16(cell + HEIGHT, true)
      const cliff = bytes[cell + CLIFF]!
      const row = cliff ? Math.min(height + CLIFF_ROW, LAST_ROW) : height + GROUND_ROW
      const dark = this.isFlat && cliff < LAVA ? EVEN : bytes[cell + DARKNESS]!
      const fade = fog && !(bytes[cell]! & SEEN) ? 0 : SEEN_ROW
      if (row === rows[i] && dark === darkness[i] && cliff === cliffs[i] && fade === seen[i]) {
        continue
      }
      rows[i] = row
      darkness[i] = dark
      cliffs[i] = cliff
      seen[i] = fade
      this.version++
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
    this.changed[(this.oldest + this.count++) & (CELLS - 1)] = cell
  }

  addAll(): void {
    for (let i = 0; i < CELLS; i++) this.add(i)
  }

  /** The cell that waits longest. The caller paints it. */
  take(): number {
    const cell = this.changed[this.oldest]!
    this.oldest = (this.oldest + 1) & (CELLS - 1)
    this.count--
    this.waiting[cell] = 0
    return cell
  }

  /** The cell that `take` gives next, or -1. */
  get next(): number {
    return this.count ? this.changed[this.oldest]! : -1
  }

  /** Paint a cell into a picture that is `width` wide, from the pixel `at` on. */
  paint(cell: number, out: Uint32Array, at: number, width: number): void {
    const { rows, darkness, cliffs, seen, strength, heights, slopes, fades, detail, pixels } = this
    const { side: texels, isFlat } = this
    if (isFlat && !this.calm.length) this.calmDown()
    const marks = this.marksOf(cell)
    // The corners: this one, to the right, below, and both
    const a = cell
    const b = beside(cell, 1)
    const c = (cell + MAP) & (CELLS - 1)
    const d = beside(c, 1)
    const above = (corner: number) => rows[corner]! - (cliffs[corner] ? CLIFF_ROW : GROUND_ROW)
    const isCoast = isFlat && Math.min(above(a), above(b), above(c), above(d)) < COAST
    const grain = DETAIL / texels
    const part = ONE / texels
    // Value at the left edge, y pixels down
    const start = (values: Int32Array, y: number) =>
      values[a]! * ONE + (values[c]! - values[a]!) * part * y
    // How much it changes with each pixel to the right
    const step = (values: Int32Array, y: number) =>
      (values[b]! - values[a]!) * part +
      ((values[d]! - values[c]! - values[b]! + values[a]!) * part * y) / texels
    const [detailX, detailY] = [(cell & 7) * DETAIL, ((cell >> 7) & 7) * DETAIL]
    for (let y = 0; y < texels; y++) {
      let row = start(rows, y)
      let dark = start(darkness, y)
      let cliff = start(cliffs, y)
      let fade = start(seen, y)
      const rowStep = step(rows, y)
      const darkStep = step(darkness, y)
      const cliffStep = step(cliffs, y)
      const fadeStep = step(seen, y)
      // The detail repeats every 8 cells. Its slope is measured across, down and to the right
      const here = (detailY + y * grain) << 8
      const next = ((detailY + (y + 1) * grain) & 255) << 8
      for (let x = 0; x < texels; x++) {
        const bump = detail[here + detailX + x * grain]!
        const slope = detail[next + ((detailX + (x + 1) * grain) & 255)]! - bump
        let shade = (dark >> FRACTION) + (slope >> 2)
        if (shade < 0) shade = 0
        else if (shade > 255) shade = 255
        const flat = row >> FRACTION
        const rough = flat + ((strength[flat]! * bump) >> 10)
        const brighter = marks ? Math.min(MARK * marks[y * texels + x]!, MOST_MARKS) : 0
        if (isFlat) {
          const bright = (fade >> FRACTION) + brighter
          out[at + x] = this.calmed(rough, cliff >> FRACTION, shade, bright, isCoast)
        } else {
          const ground = heights[(rough << 8) + shade]!
          // The tables of cliffs have one row for four steps
          let colour = slopes[((cliff >> (FRACTION + 2)) << 7) + ground]!
          colour = fades[((fade >> FRACTION) << 8) + colour]!
          if (marks) colour = fades[((SEEN_ROW + brighter) << 8) + colour]!
          out[at + x] = pixels[colour]!
        }
        row += rowStep
        dark += darkStep
        cliff += cliffStep
        fade += fadeStep
      }
      at += width
    }
  }

  /** A pixel for 2D-HD. `fade`: a row of `fades`. */
  private calmed(
    row: number,
    cliff: number,
    shade: number,
    fade: number,
    isCoast: boolean
  ): number {
    const { calm, grains, gains, slopes, heights, pixels } = this
    if (cliff >= LAVA) {
      // Lava has the light of the original: it is dark where it has cooled down
      const seen = pixels[slopes[((cliff >> 2) << 7) + heights[(row << 8) + shade]!]!]!
      const [red, green] = [seen & 255, (seen >> 8) & 255]
      const hot = Math.min(Math.max((red - green) / 70, 0), 1) * Math.min((cliff - LAVA) / 64, 1)
      return ((seen & 0xffffff) | ((LAND + (255 - LAND) * hot) << 24)) >>> 0
    }
    const at = 4 * ((cliff >> 2) * ROWS + row)
    const light = grains[shade]! * gains[fade]!
    const [red, green, blue] = [calm[at]! * light, calm[at + 1]! * light, calm[at + 2]! * light]
    const kind = isCoast && calm[at + 3] ? 0 : LAND
    return (
      (Math.min(red, 255) |
        (Math.min(green, 255) << 8) |
        (Math.min(blue, 255) << 16) |
        (kind << 24)) >>>
      0
    )
  }

  /**
   * One shade of the ground, rounded to the palette, jumps in hue from row to row. So 2D-HD takes the
   * mean of several shades. Then a pixel is as bright as its darkness says, whatever its hue.
   */
  private calmDown(): void {
    const { heights, slopes, fades, pixels, grains, gains } = this
    const water = new Uint8Array(256)
    for (let row = WET.from; row < WET.to; row++) {
      for (let dark = WET.bright; dark < WET.dark; dark++) {
        water[slopes[heights[(row << 8) + dark]!]!] = 1
      }
    }
    const calm = (this.calm = new Float32Array(4 * ROWS * STEPS))
    const first = EVEN - ((SHADES - 1) / 2) * SHADE_STEP
    for (let i = 0; i < ROWS * STEPS; i++) {
      const row = (i % ROWS) << 8
      const cliff = Math.floor(i / ROWS) << 7
      let wet = 0
      const [sea, sand] = [
        [0, 0, 0],
        [0, 0, 0],
      ]
      for (let k = 0; k < SHADES; k++) {
        const colour = slopes[cliff + heights[row + first + k * SHADE_STEP]!]!
        wet += water[colour]!
        const sum = water[colour] ? sea! : sand!
        for (let part = 0; part < 3; part++) sum[part]! += (pixels[colour]! >>> (8 * part)) & 255
      }
      const isWater = wet > SHADES / 2
      // Between water and sand is wet sand, and no grey of both
      const [sum, count] = isWater ? [sea!, wet] : [sand!, SHADES - wet]
      const damp = !isWater && wet && row >> 8 < GROUND_ROW + 2 * COAST ? DAMP : 1
      for (let part = 0; part < 3; part++) calm[4 * i + part] = (sum[part]! / count) * damp
      calm[4 * i + 3] = Number(isWater)
    }
    const lightOf = (colour: number) => {
      const seen = pixels[colour]!
      return 2 * (seen & 255) + 5 * ((seen >> 8) & 255) + ((seen >> 16) & 255)
    }
    grains.fill(0)
    for (let row = CLIFF_ROW; row < ROWS; row++) {
      for (let dark = 0; dark < 256; dark++) grains[dark]! += lightOf(heights[(row << 8) + dark]!)
    }
    even(grains, EVEN)
    for (let dark = 0; dark < 256; dark++) grains[dark] = grains[dark]! ** GRAIN
    gains.fill(0)
    for (let row = 0; row < gains.length && row < fades.length >> 8; row++) {
      for (let colour = 0; colour < 256; colour++)
        gains[row]! += lightOf(fades[(row << 8) + colour]!)
    }
    even(gains, SEEN_ROW)
  }

  /** Row, darkness, cliff and fog of all corners. */
  corners(out: Float32Array): void {
    const { rows, darkness, cliffs, seen } = this
    for (let i = 0; i < CELLS; i++) {
      out[4 * i] = rows[i]!
      out[4 * i + 1] = darkness[i]!
      out[4 * i + 2] = cliffs[i]!
      out[4 * i + 3] = seen[i]!
    }
  }

  /** Only the footprints of a cell, up to MOST_MARKS * MARKED, into a picture that is `width` wide. */
  paintMarks(cell: number, out: Uint8Array, at: number, width: number): void {
    const { side } = this
    const marks = this.marksOf(cell)
    for (let y = 0; y < side; y++, at += width) {
      for (let x = 0; x < side; x++) {
        out[at + x] = marks ? Math.min(MARK * marks[y * side + x]!, MOST_MARKS) * MARKED : 0
      }
    }
  }

  /** How many footprints are on each pixel of a cell. Nothing if nobody has walked here. */
  private marksOf(cell: number): Uint16Array | undefined {
    const pixels = this.footprints?.onPixels[cell]
    if (!pixels || this.side === FINE) return pixels
    const { marks } = this
    for (let y = 0; y < COARSE; y++) {
      for (let x = 0; x < COARSE; x++) {
        const at = 2 * (y * FINE + x)
        marks[y * COARSE + x] =
          pixels[at]! + pixels[at + 1]! + pixels[at + FINE]! + pixels[at + FINE + 1]!
      }
    }
    return marks
  }
}

/** All of them compared with one. */
function even(values: Float32Array, one: number): void {
  const whole = values[one]! || 1
  for (let i = 0; i < values.length; i++) values[i]! /= whole
}

/** What the original's option Landscape Detail says. */
export const sideOf = ({ globals }: Game) => (globals.level_flags_2 & FINE_LAND ? FINE : COARSE)

/** The next cell to the right (1) or left (-1), around the world. */
export const beside = (cell: number, way: number) => (cell & -MAP) | ((cell + way) & (MAP - 1))
