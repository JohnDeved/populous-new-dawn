import type { Game } from '../../game/game.ts'
import { FINE_LAND, NO_FOOTSTEPS } from '../../game/situation.ts'
import type { Colours } from './colours.ts'
import type { Footprints } from './footprints.ts'
import { type Ground, MAP } from './ground.ts'
import { patches } from './hd/patches.ts'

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
export const [GROUND_ROW, CLIFF_ROW, LAST_ROW] = [75, 150, 1022]
/** Row of `fade0` that changes nothing. Row 0 is ground that nobody has seen. */
export const SEEN_ROW = 32
/** Darkness of flat ground without a shadow. */
export const EVEN = 128
/** The rows and darknesses of `bigf0` that show open water, with its waves. */
const WET = { from: 45, to: 105, bright: 64, dark: 192 }
/** Cliffs from here on are lava. */
export const LAVA = 128
/** Heights above the sea up to which a cell can have water in it, and up to which it can have sand. */
const [COAST, COASTAL] = [60, 500]
/** A corner is darker by so much for each unit that the next ones to the right and below are higher (004bdd40). */
const SLOPED = 147 / 350
/** 2D-HD has the painted light of slopes, but only this much of its brightness: the sun gives the rest. */
const PAINTED = 0.9
/** Shades of the ground around one whose colours 2D-HD mixes, or strong light shows them as confetti. */
const [SHADES, SHADE_STEP] = [9, 8]
/** Ground between water and sand is wet: this much of the light of dry sand. */
const DAMP = 0.72
/** 2D-HD has colours for each so many darknesses of slopes, as a power of 2, and for how many. */
const [LEVEL, LEVELS] = [4, 16]
/**
 * The shore of 2D-HD lies so many rows below the first one with the colour of land. Its line follows this much
 * of the detail, or it would be a ragged border full of holes.
 */
export const [LOWER, CALMER] = [8, 0.2]
/** Red, green and blue that sand of a shore loses on a path with the most footprints: it is damp there. */
export const DAMPED = [0.19, 0.22, 0.28] as const
/** Sand so bright has such paths, and from the second one on no others. */
export const DAZZLING = [150, 185] as const
/** Cells from it that are sand on flat land, and how much the detail moves their border, in cells. */
export const [SANDY, RAGGED] = [1.85, 0.005]
/** So far, in cells, the border wanders in bays, tongues and islands, and so wide loose grains lie on it. */
export const [WANDER, LOOSE] = [1.8, 0.06]
/** Ground beside sand has some of it, in steps: so near to it, in cells, and how much. Then a rim, that is so dark. */
export const BESIDE = [
  [0.22, 0.6],
  [0.5, 0.36],
  [0.9, 0.18],
] as const
export const RIM = { wide: 0.045, dark: 0.84, bright: 1.05 }
/** So near to the sea, in cells, ground never has the colour of water. */
export const BY_SEA = 4
/** Rows above the first land that ground there has at the least: the lowest are dark and flecked. */
export const DRY = 26
/** Ground that rises more than this for each step aside is rock, about 40 degrees, and so much below nothing its sand. */
export const [STEEP, BARE] = [0.85, 2.4]
/** Nor does sand climb higher than this above the sea. */
export const TALL = 280
/** So far sand laps onto rock beside it, in cells, and how much of that patches.ts moves. */
export const LAPS = [0.07, 0.12] as const
/** Where gentle cells lie at two sides of a rock their corner is filled with sand so far, in cells. */
export const ROUND = 0.7
/** The foot of a rock in the sea has at least this much of the light of sand, over so many rows. */
export const [FOOT, FOOT_ROWS] = [0.42, 150]
/** Units of height along each side of a cell. */
export const WIDE = 256
/** The hue of sand at the shore, and how bright it is at the least. */
const [WARM, PALE] = [[1, 0.9, 0.7], 200] as const
/** So much of the original's own speckled colours sand has, beside their mean, 0 to 1. */
const SPECKLED = 0.7
/** So much of their hue stays, beside the hue of the sand. */
const COLOURED = 0.28
/** Each texel of sand is a grain: all are so bright, each so much lighter or darker, and a few stand out this much. */
const [CLEAN, UNLIKE, LONE] = [1.04, 0.07, 0.15] as const
/** The landscapes that are deserts: all their dry ground is sand, however dark. */
const DESERTS = '245lmp'
/** Bright ground there has no more green and blue than this beside its red, or sand looks grey. */
const [PALEST, GREENEST, BLUEST] = [120, 0.945, 0.76] as const
/** Texels along each side of the picture of those grains. */
const GRAINS = 128
/** In the colours of `calmOf`: this row is water. Less is how much of it is sand. */
export const WATERY = 255
/** What the colours lose in contrast the detail gets back, as a power of its light. */
const GRAIN = 0.55
/** Opacity of a pixel that is land, see `kindOf`, and of the hottest lava. Water is 0. */
const [LAND, HOTTEST] = [128, 255]
/** Steps of brightness that a footprint can give or take, the one that changes nothing, and how much a step is. */
export const PRINTS = { most: 63, none: 24, step: 0.0125 }
/** Rows and steps of cliffs that the tables have. */
export const [ROWS, STEPS] = [1152, 64]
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
   * For 2D-HD: leaves out the shadows of buildings, and has calmer colours. The
   * opacity of a pixel says what it is: 0 water, a half and more land, see `kindOf`.
   */
  isFlat = false
  /** Is told of each cell that is painted. */
  painted: ((cell: number) => void) | undefined
  /** Counts whenever a corner has changed. */
  version = 0

  /** These cells, in the order of their change: a ring that begins at `oldest`. */
  private readonly changed = new Uint16Array(CELLS)
  private oldest = 0
  private readonly waiting = new Uint8Array(CELLS)
  readonly rows = new Int32Array(CELLS)
  readonly darkness = new Int32Array(CELLS)
  readonly cliffs = new Int32Array(CELLS)
  protected readonly seen = new Int32Array(CELLS)
  /** The newest footprint of each cell. */
  private readonly newest = new Int32Array(CELLS)
  /** How many footprints are on each coarse pixel of a cell. */
  private readonly marks = new Uint16Array(COARSE * COARSE)
  /** For `isFlat`: see `calmOf`. */
  private calm: (Uint8Array | undefined)[] = []
  private readonly water = new Uint8Array(256)
  /** How bright each darkness is, and each row of `fades`. EVEN and SEEN_ROW are 1. */
  private readonly grains = new Float32Array(256)
  private readonly gains = new Float32Array(64)
  /** For each texel: how bright its grain of sand is, and a number from 0 to 1. */
  private readonly sands = new Float32Array(2 * GRAINS * GRAINS)
  /** How far each corner is from the shore, in cells, less than 0 on land: the second of four numbers. */
  away: ArrayLike<number> = []
  /** The shore of the landscape: its row, the first one with the colour of land, and the colour of the sand there, 0 to 255. */
  readonly shore = { row: 0, land: 0, sand: [0, 0, 0], isLava: false }
  /** How strong the detail shows in each row. */
  protected readonly strength = Int32Array.from({ length: 1152 }, (_, row) =>
    Math.min(Math.max(3 * row - 64, 320), 1024)
  )
  protected heights: Uint8Array = new Uint8Array()
  protected slopes: Uint8Array = new Uint8Array()
  protected fades: Uint8Array = new Uint8Array()
  protected detail: Int8Array = new Int8Array()
  protected pixels = new Uint32Array()
  /** The landscape is a desert. */
  isDesert = false
  private readonly footprints: Footprints | undefined

  constructor(footprints?: Footprints) {
    this.footprints = footprints
    let state = 7
    const chance = () => (state = Math.imul(state, 1103515245) + 12345) >>> 0
    for (let i = 0; i < this.sands.length; i += 2) {
      const lone = chance() / 2 ** 32
      const tone = lone < 0.02 ? -LONE : lone > 0.985 ? LONE : (chance() / 2 ** 31 - 1) * UNLIKE
      this.sands[i] = CLEAN + tone
      this.sands[i + 1] = chance() / 2 ** 32
    }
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
    this.isDesert = DESERTS.includes(colours.bank)
    this.calm = []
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
    const { cells } = game.state
    for (let i = 0, cell = cells; i < CELLS; i++, cell += CELL) {
      if (footprints && newest[i] !== footprints.last[i]) {
        newest[i] = footprints.last[i]!
        this.add(i)
      }
      const height = data.getInt16(cell + HEIGHT, true)
      const cliff = bytes[cell + CLIFF]!
      const row = cliff ? Math.min(height + CLIFF_ROW, LAST_ROW) : height + GROUND_ROW
      let dark = bytes[cell + DARKNESS]!
      if (this.isFlat && cliff < LAVA) {
        const right = data.getInt16(cells + CELL * beside(i, 1) + HEIGHT, true)
        const below = data.getInt16(cells + CELL * ((i + MAP) & (CELLS - 1)) + HEIGHT, true)
        const rise = right + below - 2 * height
        dark = Math.min(Math.max(Math.trunc(EVEN + SLOPED * (1 + rise)), 0), 255)
      }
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

  /** A corner looks different for another reason than its own numbers. */
  readonly refresh = (corner: number): void => {
    this.version++
    const left = beside(corner, -1)
    for (const cell of [corner, left, corner - MAP, left - MAP]) this.add(cell & (CELLS - 1))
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
    this.painted?.(cell)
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
    const marks = this.marksOf(cell)
    // The corners: this one, to the right, below, and both
    const a = cell
    const b = beside(cell, 1)
    const c = (cell + MAP) & (CELLS - 1)
    const d = beside(c, 1)
    const [highA, highB, highC, highD] = [a, b, c, d].map(corner => this.above(corner))
    const lowest = Math.min(highA!, highB!, highC!, highD!)
    const steepest = Math.max(cliffs[a]!, cliffs[b]!, cliffs[c]!, cliffs[d]!)
    const isCoast = isFlat && lowest < COASTAL && steepest < LAVA
    const [sandA, sandB, sandC, sandD] = [a, b, c, d].map(corner =>
      isCoast ? this.sandAt(corner) : 0
    )
    const wanders = isCoast ? patches() : undefined
    const laps = isCoast ? this.lapsOn(cell) : 0
    const isBySea = [a, b, c, d].some(corner => this.away[4 * corner + 1]! > -BY_SEA)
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
      // How much sand is left here, in cells
      let sand = sandA! + ((sandC! - sandA!) * y) / texels
      const sandStep =
        (sandB! - sandA! + ((sandD! - sandC! - sandB! + sandA!) * y) / texels) / texels
      const rowStep = step(rows, y)
      const darkStep = step(darkness, y)
      const cliffStep = step(cliffs, y)
      const fadeStep = step(seen, y)
      // The detail repeats every 8 cells. Its slope is measured across, down and to the right
      const here = (detailY + y * grain) << 8
      const next = ((detailY + (y + 1) * grain) & 255) << 8
      // How much the face rises to the right here, and down at its left and right edge
      const across = highB! - highA! + ((highD! - highC! - highB! + highA!) * y) / texels
      const left = highA! + ((highC! - highA!) * y) / texels
      const leftStep = across / texels
      const [down, turns] = [highC! - highA!, (highD! - highB! - highC! + highA!) / texels]
      const grains = (((cell >> 7) * texels + y) & (GRAINS - 1)) * GRAINS
      for (let x = 0; x < texels; x++) {
        const bump = detail[here + detailX + x * grain]!
        const slope = detail[next + ((detailX + (x + 1) * grain) & 255)]! - bump
        const sloped = dark >> FRACTION
        let shade = sloped + (slope >> 2)
        if (shade < 0) shade = 0
        else if (shade > 255) shade = 255
        const flat = row >> FRACTION
        const rough = flat + ((strength[flat]! * bump) >> 10)
        const brighter = marks ? Math.min(MARK * marks[y * texels + x]!, MOST_MARKS) : 0
        if (isFlat) {
          const bright = fade >> FRACTION
          const steep = cliff >> FRACTION
          const one = 2 * (grains + ((cell * texels + x) & (GRAINS - 1)))
          const wander = wanders ? wanders[here + detailX + x * grain]! : 0
          // Beach goes up to the foot of a slope, and laps a little onto it
          const lap = (LAPS[0] + LAPS[1] * wander) * texels
          const fromLeft = Math.min(laps & 1 ? x : Infinity, laps & 2 ? texels - 1 - x : Infinity)
          const fromTop = Math.min(laps & 4 ? y : Infinity, laps & 8 ? texels - 1 - y : Infinity)
          const isRock =
            isCoast &&
            (Math.hypot(across, down + turns * x) > STEEP * WIDE || left + leftStep * x > TALL) &&
            // How far it is from the nearest gentle cell at each side, and around a corner between two
            Math.min(fromLeft, fromTop) > lap &&
            fromLeft + fromTop > lap + ROUND * texels
          out[at + x] = isCoast
            ? this.shored(
                flat,
                (strength[flat]! * bump) >> 10,
                steep,
                shade,
                sloped,
                bright,
                brighter,
                one,
                isRock ? -BARE : sand + wander * WANDER,
                isBySea
              )
            : this.calmed(rough, steep, shade, sloped, bright, brighter, one)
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
        sand += sandStep
      }
      at += width
    }
  }

  /**
   * A pixel at the coast for 2D-HD: water, sand or ground. The shore is a calm line, and beside it lies sand.
   * `flat` is its row without the detail, `rise` what that adds, `one` its place in `sands`, and `sandy` how far
   * it is from the end of the sand, in cells, and less than 0 beyond it. Sand fills the low places first.
   * `isBySea`: no ground here has the colour of water.
   */
  private shored(
    flat: number,
    rise: number,
    cliff: number,
    shade: number,
    sloped: number,
    fade: number,
    trodden: number,
    one: number,
    sandy: number,
    isBySea: boolean
  ): number {
    // First, because it also finds the shore of a new landscape
    const calm = this.calmOf(0, EVEN)
    const { row: shore, sand } = this.shore
    const line = Math.floor(flat + rise * CALMER)
    if (line < shore) {
      // No islands of land in the water
      const at = 4 * Math.min(line, this.shore.land - 1)
      const light = this.gains[fade]!
      return pixelOf(calm[at]! * light, calm[at + 1]! * light, calm[at + 2]! * light, 0)
    }
    // No holes with water in the land
    const row = Math.max(flat + rise, this.shore.land + (isBySea ? DRY : 0))
    const chance = this.sands[one + 1]!
    const left = sandy - rise * RAGGED + (chance - 0.5) * LOOSE
    const isLost = left > -3 * LOOSE && chance > 0.96
    if (left < 0 && !isLost) {
      const ground = this.calmed(row, cliff, shade, sloped, fade, trodden, one, isBySea)
      if (isBySea && left < -1.5 && cliff < LAVA) return this.wetRock(ground, flat)
      const step = BESIDE.find(([far]) => left > -far - (chance - 0.5) * 0.02)
      if (!step || cliff >= LAVA) return ground
      // Sandy earth: on a path its sand gets darker as the beach does
      const damp = 1 - (DAMPED[1] * trodden) / MOST_MARKS
      const share = step[1] * this.gains[fade]! * 0.85
      const parts = [0, 1, 2].map(part => ((ground >>> (8 * part)) & 255) * (1 - step[1]))
      const both = parts.map((part, i) => part + sand[i]! * share * damp)
      let kind = ground >>> 24
      if (trodden) {
        const clean = lightOf(parts[0]!, parts[1]!, parts[2]!) / printsOf(kind)
        const beach = lightOf(sand[0]!, sand[1]!, sand[2]!) * share
        kind = kindOf(lightOf(both[0]!, both[1]!, both[2]!) / (clean + beach))
      }
      const rim = left > -RIM.wide ? RIM.dark : 1
      return pixelOf(both[0]! * rim, both[1]! * rim, both[2]! * rim, kind)
    }
    const light =
      this.grains[Math.min(Math.max(EVEN + shade - sloped, 0), 255)]! * this.gains[fade]!
    const rim = left < RIM.wide ? RIM.bright : 1
    const tone = light * (1 + Math.min(Math.max(rise, -90), 90) / 900) * this.sands[one]! * rim
    const [red, green, blue] = DAMPED.map(part => tone * (1 - (part * trodden) / MOST_MARKS))
    const kind = kindOf(1 - (DAMPED[1] * trodden) / MOST_MARKS, true)
    return pixelOf(sand[0]! * red!, sand[1]! * green!, sand[2]! * blue!, kind)
  }

  /** The foot of a cliff in the sea is dark, but it has no black holes: there it takes the colour of wet sand. */
  private wetRock(ground: number, row: number): number {
    const { sand, land } = this.shore
    const parts = [0, 8, 16].map(shift => (ground >>> shift) & 255) as [number, number, number]
    const least = FOOT * lightOf(sand[0]!, sand[1]!, sand[2]!)
    const lacks =
      Math.max(1 - lightOf(...parts) / least, 0) * (1 - ramp(land, land + FOOT_ROWS, row))
    if (!lacks) return ground
    const mixed = parts.map((part, i) => part + (sand[i]! * FOOT - part) * lacks)
    return pixelOf(mixed[0]!, mixed[1]!, mixed[2]!, ground >>> 24)
  }

  /**
   * A pixel for 2D-HD. `sloped` is its darkness without the detail, `fade` a row of `fades`, `trodden` so many
   * rows more by footprints, and `one` its place in `sands`. Sand keeps the speckles of the original. If it
   * `isDry`, it takes the next row that has no colour of water: dark slopes have that high above the sea.
   */
  private calmed(
    row: number,
    cliff: number,
    shade: number,
    sloped: number,
    fade: number,
    trodden: number,
    one: number,
    isDry = false
  ): number {
    const { grains, gains, slopes, heights, pixels, sands } = this
    if (cliff >= LAVA) {
      // Lava has the light of the original: it is dark where it has cooled down
      const seen = pixels[slopes[((cliff >> 2) << 7) + heights[(row << 8) + shade]!]!]!
      const [red, green] = [seen & 255, (seen >> 8) & 255]
      // Its crust is dark red, the cracks are bright
      const bright = Math.min(Math.max((red - 90) / 150, 0), 1)
      const warm = Math.min(Math.max((red - green) / 50, 0), 1)
      const hot = warm * bright * Math.min((cliff - LAVA) / 64, 1)
      return ((seen & 0xffffff) | ((LAND + (HOTTEST - LAND) * hot) << 24)) >>> 0
    }
    const step = cliff >> 2
    // Chance chooses between two levels of light, so none of them ends in a line
    const dark = Math.min(sloped + sands[one + 1]! * (1 << LEVEL), 255)
    const calm = this.calm[step * LEVELS + (dark >> LEVEL)] ?? this.calmOf(step, dark)
    if (isDry) while (calm[4 * row + 3] === WATERY && row < ROWS - 1) row++
    const at = 4 * row
    let gain = gains[fade + trodden]!
    const kind = calm[at + 3]!
    const sand = kind === WATERY ? 0 : kind / (WATERY - 1)
    // A path would be white on pale sand. There it is damp
    const pale = trodden && sand * ramp(...DAZZLING, calm[at]!)
    if (pale) gain += (gains[fade]! * (1 - (DAMPED[1] * trodden) / MOST_MARKS) - gain) * pale
    const light = grains[Math.min(Math.max(EVEN + shade - sloped, 0), 255)]! * gain
    const prints = kindOf(gain / (gains[fade]! || 1))
    if (!sand)
      return pixelOf(calm[at]! * light, calm[at + 1]! * light, calm[at + 2]! * light, prints)
    const colour = slopes[(step << 7) + heights[(row << 8) + shade]!]!
    const speckles = isDry && this.water[colour] ? 0 : SPECKLED * sand
    const seen = pixels[colour]!
    const tone = 1 + (sands[one]! - 1) * sand
    const more = gain * speckles * tone
    // The rest of a speckle is only as bright as it is there
    const bright = lightOf(seen & 255, (seen >> 8) & 255, (seen >> 16) & 255)
    const usual = lightOf(calm[at]!, calm[at + 1]!, calm[at + 2]!) + 1
    const own = light * (1 - speckles) * tone + (more * (1 - COLOURED) * bright) / usual
    return pixelOf(
      calm[at]! * own + (seen & 255) * more * COLOURED,
      calm[at + 1]! * own + ((seen >> 8) & 255) * more * COLOURED,
      calm[at + 2]! * own + ((seen >> 16) & 255) * more * COLOURED,
      prints
    )
  }

  /**
   * Colours for 2D-HD: for each row red, green and blue from 0 to 255, and WATERY or how much sand it is. One shade of
   * the ground, rounded to the palette, jumps in hue from row to row. So this takes the mean of several.
   * `step` is one of cliffs, `dark` the darkness of the slope. Made when it is first needed.
   */
  calmOf(step: number, dark: number): Uint8Array {
    const level = dark >> LEVEL
    const known = this.calm[step * LEVELS + level]
    if (known) return known
    if (!this.calm.length) this.measure()
    const { heights, slopes, pixels } = this
    const calm = new Uint8Array(4 * ROWS)
    this.calm[step * LEVELS + level] = calm
    const bright = level === EVEN >> LEVEL ? undefined : this.calmOf(step, EVEN)
    const first = (level << LEVEL) - ((SHADES - 1) / 2) * SHADE_STEP
    for (let row = 0; row < ROWS; row++) {
      let wet = 0
      const [sea, sand] = [
        [0, 0, 0],
        [0, 0, 0],
      ]
      for (let k = 0; k < SHADES; k++) {
        const shade = Math.min(Math.max(first + k * SHADE_STEP, 0), 255)
        const colour = slopes[(step << 7) + heights[(row << 8) + shade]!]!
        wet += this.water[colour]!
        const sum = this.water[colour] ? sea! : sand!
        for (let part = 0; part < 3; part++) sum[part]! += (pixels[colour]! >>> (8 * part)) & 255
      }
      const isWater = wet > SHADES / 2
      // Between water and sand is wet sand, and no grey of both
      const [sum, count] = isWater ? [sea!, wet] : [sand!, SHADES - wet]
      let light = !isWater && wet && row < GROUND_ROW + 2 * COAST ? DAMP : 1
      const at = 4 * row
      if (bright) {
        const before = lightOf(bright[at]!, bright[at + 1]!, bright[at + 2]!)
        const now = (light * lightOf(sum[0]!, sum[1]!, sum[2]!)) / count
        light *= ((before + 1) / (now + 1)) ** (1 - PAINTED)
      }
      for (let part = 0; part < 3; part++)
        calm[at + part] = Math.min((sum[part]! / count) * light + 0.5, 255)
      if (this.isDesert && calm[at]! > PALEST) {
        calm[at + 1] = Math.min(calm[at + 1]!, GREENEST * calm[at]!)
        calm[at + 2] = Math.min(calm[at + 2]!, BLUEST * calm[at]!)
      }
      const grains = isWater ? 0 : madeOf(calm[at]!, calm[at + 1]!, calm[at + 2]!, this.isDesert)[0]
      calm[at + 3] = isWater ? WATERY : Math.round(grains * (WATERY - 1))
    }
    return calm
  }

  /** Where the shore is, and the colour of its sand. */
  private findShore(): void {
    const calm = this.calmOf(0, EVEN)
    let land = GROUND_ROW
    while (land < CLIFF_ROW && calm[4 * land + 3] === WATERY) land++
    const sum = [0, 0, 0]
    const count = 40
    for (let row = land + 4; row < land + 4 + count; row++) {
      for (let part = 0; part < 3; part++) sum[part]! += calm[4 * row + part]! / count
    }
    const sea = 4 * (GROUND_ROW - 4)
    const isLava = calm[sea]! > 2 * calm[sea + 1]!
    this.shore.land = land
    this.shore.row = land - LOWER
    this.shore.isLava = isLava
    this.shore.sand = sandOf(sum, isLava)
  }

  /** Which colours are water, and how bright each darkness and each row of `fades` is. */
  private measure(): void {
    const { heights, slopes, fades, pixels, grains, gains, water } = this
    this.calm = Array.from({ length: STEPS * LEVELS })
    water.fill(0)
    for (let row = WET.from; row < WET.to; row++) {
      for (let dark = WET.bright; dark < WET.dark; dark++) {
        water[slopes[heights[(row << 8) + dark]!]!] = 1
      }
    }
    const lightOfColour = (colour: number) => {
      const seen = pixels[colour]!
      return lightOf(seen & 255, (seen >> 8) & 255, (seen >> 16) & 255)
    }
    grains.fill(0)
    for (let row = CLIFF_ROW; row < ROWS; row++) {
      for (let dark = 0; dark < 256; dark++)
        grains[dark]! += lightOfColour(heights[(row << 8) + dark]!)
    }
    even(grains, EVEN)
    for (let dark = 0; dark < 256; dark++) grains[dark] = grains[dark]! ** GRAIN
    gains.fill(0)
    for (let row = 0; row < gains.length && row < fades.length >> 8; row++) {
      // On the colours of the ground
      for (let i = CLIFF_ROW; i < ROWS; i++)
        gains[row]! += lightOfColour(fades[(row << 8) + heights[(i << 8) + EVEN]!]!)
    }
    even(gains, SEEN_ROW)
    this.findShore()
  }

  /** For 2D-HD: the row of the shore. */
  get landRow(): number {
    this.calmOf(0, EVEN)
    return this.shore.row
  }

  /** Height of a corner above the sea. */
  private above(corner: number): number {
    return this.rows[corner]! - (this.cliffs[corner] ? CLIFF_ROW : GROUND_ROW)
  }

  /**
   * For 2D-HD: how much sand of the shore a corner has, in cells to the end of it. More than 0 is sand.
   * There is none beside a sea of lava, and `paint` leaves out what is steep.
   */
  sandAt(corner: number): number {
    return this.shore.isLava ? -BARE : SANDY + (this.away[4 * corner + 1] ?? -2 * SANDY)
  }

  /**
   * For 2D-HD: the sides of a cell from which sand laps a little onto it, because the cell there is gentle and
   * has some: 1 left, 2 right, 4 above, 8 below.
   */
  lapsOn(cell: number): number {
    const up = (cell - MAP) & (CELLS - 1)
    const sides = [beside(cell, -1), beside(cell, 1), up, (cell + MAP) & (CELLS - 1)]
    return sides.reduce((all, side, i) => all | (Number(this.isBeach(side)) << i), 0)
  }

  /** How much the land rises for each step aside at a place in a cell, 0 to 1 to the right and down. */
  slopeAt(cell: number, u: number, v: number): number {
    const below = (cell + MAP) & (CELLS - 1)
    const four = [cell, beside(cell, 1), below, beside(below, 1)]
    const [a, b, c, d] = four.map(corner => this.above(corner)) as [number, number, number, number]
    const [right, down] = [(b - a) * (1 - v) + (d - c) * v, (c - a) * (1 - u) + (d - b) * u]
    return Math.hypot(right, down) / WIDE
  }

  /** A cell with sand that is nowhere steep. */
  private isBeach(cell: number): boolean {
    const below = (cell + MAP) & (CELLS - 1)
    const four = [cell, beside(cell, 1), below, beside(below, 1)]
    if (four.every(corner => this.sandAt(corner) < 0)) return false
    const [a, b, c, d] = four.map(corner => this.above(corner)) as [number, number, number, number]
    const [right, down] = [
      Math.max(Math.abs(b - a), Math.abs(d - c)),
      Math.max(Math.abs(c - a), Math.abs(d - b)),
    ]
    return Math.max(a, b, c, d) < TALL && Math.hypot(right, down) < STEEP * WIDE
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

export const ramp = (from: number, to: number, value: number) => {
  const part = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return part * part * (3 - 2 * part)
}

/**
 * What ground of this colour is made of, 0 to 1: grains and plants. Its red, green and blue go from 0 to
 * 255. Bright and pale ground is sand or snow, green has grass, and strong brown some dry tufts. In a
 * desert that is sand too.
 */
export function madeOf(
  red: number,
  green: number,
  blue: number,
  /** The landscape is a desert. */
  isDesert = false
): [grains: number, plants: number] {
  const bright = Math.max(red, green, blue, 1)
  const strong = 1 - Math.min(red, green, blue) / bright
  const isGreen =
    ramp(-0.17, -0.02, (green - red) / bright) *
    ramp(-0.05, 0.1, (green - blue) / bright) *
    Math.max(ramp(0.28, 0.5, strong), ramp(0.04, 0.2, (green - red) / bright)) *
    ramp(190, 140, bright)
  const isDry =
    ramp(0.4, 0.6, strong) * ramp(0.1, 0.3, (green - blue) / bright) * ramp(170, 120, bright)
  const isPale = ramp(95, 150, bright) * ramp(0.62, 0.4, strong)
  const isWarm = ramp(0.15, 0.4, (red - blue) / bright) * ramp(50, 85, bright) * Number(isDesert)
  return [Math.max(isPale, isWarm) * (1 - isGreen), Math.max(isGreen, isDesert ? 0 : 0.35 * isDry)]
}

const pixelOf = (red: number, green: number, blue: number, kind: number) =>
  (Math.min(red, 255) |
    (Math.min(green, 255) << 8) |
    (Math.min(blue, 255) << 16) |
    (kind << 24)) >>>
  0

/**
 * The opacity of land: how much brighter footprints make it here, so that its relief can do without them, and if
 * it is sand of the shore.
 */
export const kindOf = (brighter: number, isBeach = false) =>
  LAND +
  2 * Math.min(Math.max(PRINTS.none + Math.round((brighter - 1) / PRINTS.step), 0), PRINTS.most) +
  Number(isBeach)

/** How much brighter footprints make a pixel with this opacity. */
export const printsOf = (kind: number) => 1 + (((kind - LAND) >> 1) - PRINTS.none) * PRINTS.step

const lightOf = (red: number, green: number, blue: number) => 2 * red + 5 * green + blue

/** The sand of a shore, by the colour of the first land there: that, but brighter and moved toward sand. */
export function sandOf(land: number[], isLava: boolean): number[] {
  const [red, , blue] = land
  const bright = Math.max(...land)
  // Cold lands have grey pebbles, those with a sea of lava dark sand
  const share = isLava ? 0.25 : blue! > 0.95 * red! ? 0.2 : 0.72
  const light = isLava
    ? bright
    : Math.max(Math.min(bright * 1.3, 240), Math.min(PALE, bright * 2.2))
  return land.map((own, part) => ((own / bright) * (1 - share) + WARM[part]! * share) * light)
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
