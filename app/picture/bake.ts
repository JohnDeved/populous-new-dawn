import type { Game } from '../../bridge/game.ts'
import { FINE_LAND, NO_FOOTSTEPS } from '../../bridge/situation.ts'
import type { Colours } from './colours.ts'
import type { Footprints } from './footprints.ts'
import { type Ground, MAP } from './ground.ts'
import { frays, patches } from './hd/patches.ts'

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
export const [LEVEL, LEVELS] = [4, 16]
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
export const [SANDY, RAGGED] = [1.85, 0.003]
/** So far, in cells, the border wanders in bays, tongues and islands. */
export const WANDER = 1.8
/** Around its border sand frays into flecks, up to so far, in cells, and this much of that within the sand. */
export const [FRAYED, WITHIN] = [1.15, 0.6]
/** From the first to the second slope a wall begins, and a border at its foot does not fray. */
export const WALL = [0.75, 1.15] as const
/** Ground beside sand has some of it: so much at the border, and less and less over so many cells. */
export const BESIDE = { much: 0.55, wide: 1 }
/** Large pieces have a rim: so wide, and this dark outside of it. */
export const RIM = { wide: 0.045, dark: 0.88 }
/** Lava at the sea turns to rock over so many steps of its heat. */
const COOLED = 32
/** So near to the sea, in cells, ground never has the colour of water. That ends over one cell, and strays by so much. */
export const [BY_SEA, STRAYS] = [4, 0.5]
/** Farther from the shore, in cells, there is no water and land is drawn without it. */
export const INLAND = 1.2
/** Rows above the first land that ground there has at the least: the lowest are dark and flecked. */
export const DRY = 26
/**
 * Sand lies low. Where the land is gentle it climbs so high above the sea, and where it is steep only so high: from
 * the first of these slopes to the second, about 17 and 30 degrees. Its border there wanders by this part of it.
 */
export const CLIMBS = { gentle: 280, steep: 75, slopes: [0.3, 0.58], wander: 0.7 } as const
/** The foot of a rock in the sea has at least this much of the light of sand, over so many rows. */
export const [FOOT, FOOT_ROWS] = [0.42, 150]
/** Units of height along each side of a cell. */
export const WIDE = 256
/** The hue of sand at the shore, and how bright it is at the least. */
const [WARM, PALE] = [[1, 0.9, 0.7], 200] as const
/** So much of the original's own speckled colours sand has, beside their mean, 0 to 1. */
export const SPECKLED = 0.7
/** So much of their hue stays, beside the hue of the sand. */
export const COLOURED = 0.28
/** Each texel of sand is a grain: all are so bright, each so much lighter or darker, and a few stand out this much. */
const [CLEAN, UNLIKE, LONE] = [1.04, 0.07, 0.15] as const
/** The landscapes that are deserts: all their dry ground is sand, however dark. */
const DESERTS = '245lmp'
/** Bright ground there has no more green and blue than this beside its red, or sand looks grey. */
const [PALEST, GREENEST, BLUEST] = [120, 0.945, 0.76] as const
/** Texels along each side of the picture of those grains. */
export const GRAINS = 128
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
/** More footprints than these on a texel look the same. */
const MOST_SEEN = MOST_MARKS / MARK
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
/** A cell where people have walked, as it was painted last. */
interface Kept {
  readonly texels: Uint32Array
  /** Footprints on each texel, as far as they count: see `MOST_SEEN`. */
  readonly marks: Uint8Array
  /** All it was painted from but the marks. */
  readonly from: Float64Array
}
/** So many cells are kept, the oldest go first. Each takes 6 KB. */
const KEPT = 2048

/** All that the picture of a cell is made from, without footprints. */
export type Given = Painter['given']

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
  /** Is told of each cell that is painted, and whether only footprints are new there. */
  painted: ((cell: number, isTrodden: boolean) => void) | undefined
  /** Counts whenever a corner has changed. */
  version = 0

  /** These cells, in the order of their change: a ring that begins at `oldest`. */
  private readonly changed = new Uint16Array(CELLS)
  private oldest = 0
  /** 1 for these, 2 if only footprints are new there. */
  private readonly waiting = new Uint8Array(CELLS)
  /** Cells where only footprints are new, in the order of their change. They wait for `tread`. */
  private readonly trodden = new Set<number>()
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
  /** So many of them are ready, see `prepare`. */
  private prepared = 0
  private readonly water = new Uint8Array(256)
  /** How bright each darkness is, and each row of `fades`. EVEN and SEEN_ROW are 1. */
  private readonly grains = new Float32Array(256)
  private readonly gains = new Float32Array(64)
  /** For each texel: how bright its grain of sand is, and a number from 0 to 1. */
  readonly sands = new Float32Array(2 * GRAINS * GRAINS)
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
  detail: Int8Array = new Int8Array()
  protected pixels = new Uint32Array()
  /** The landscape is a desert. */
  isDesert = false
  private readonly footprints: Footprints | undefined
  /** Where people walk a cell changes many times a second, but only in the few texels under their feet. */
  private readonly kept = new Map<number, Kept>()
  private readonly from = new Float64Array(29)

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
    const { bytes, data } = game.engine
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
        // The player does not want them any more, so they go at once
        if (options & NO_FOOTSTEPS) this.add(i)
        else if (!this.waiting[i]) this.trodden.add(i)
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
      // In 2D-HD mist lies over it
      const fade = fog && !this.isFlat && !(bytes[cell]! & SEEN) ? 0 : SEEN_ROW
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
    const isWaiting = this.waiting[cell]! > 0
    this.waiting[cell] = 1
    if (isWaiting) return
    this.trodden.delete(cell)
    this.changed[(this.oldest + this.count++) & (CELLS - 1)] = cell
  }

  /**
   * So many cells with new footprints are to be painted too, those that wait longest first. A crowd leaves some
   * everywhere in each turn, and painting all of them each time would take as long as all else.
   */
  tread(most: number): void {
    for (const cell of this.trodden) {
      if (most-- <= 0) return
      this.add(cell)
      this.waiting[cell] = 2
    }
  }

  /** A corner looks different for another reason than its own numbers. */
  readonly refresh = (corner: number): void => {
    this.version++
    const left = beside(corner, -1)
    for (const cell of [corner, left, corner - MAP, left - MAP]) this.add(cell & (CELLS - 1))
  }

  addAll(): void {
    this.kept.clear()
    for (let i = 0; i < CELLS; i++) this.add(i)
  }
  /** All cells wait: it is another land. */
  get isNew(): boolean {
    return this.count === CELLS
  }

  /** Others paint all cells that wait now, but not their footprints. So those with some go on waiting. */
  leave(): void {
    this.waiting.fill(0)
    this.trodden.clear()
    this.count = 0
    this.footprints?.onPixels.forEach((marks, cell) => void (marks && this.add(cell)))
  }

  /** For a painter in another thread, see `from`. */
  get given() {
    const { side, isFlat, isDesert, rows, darkness, cliffs, seen, away } = this
    // Files are parts of larger ones, and all of that would be sent
    const [heights, slopes, fades] = [this.heights, this.slopes, this.fades].map(one => one.slice())
    const [detail, pixels] = [this.detail.slice(), this.pixels]
    const own = { heights: heights!, slopes: slopes!, fades: fades!, detail, pixels }
    return {
      side,
      isFlat,
      isDesert,
      rows,
      darkness,
      cliffs,
      seen,
      away: Float32Array.from(away),
      ...own,
    }
  }

  /** Paints as the one does that this comes from. */
  static from(given: Given): Painter {
    return Object.assign(new Painter(), given)
  }

  /** Choose the oldest cells first. Within this picture put neighbours together for a single upload. */
  batch(most: number): number {
    const count = Math.min(this.count, most)
    if (count > 1) {
      const end = this.oldest + count
      this.changed.subarray(this.oldest, end).sort()
      if (end > CELLS) this.changed.subarray(0, end - CELLS).sort()
    }
    return count
  }

  /** The cell that waits longest. The caller paints it. */
  take(): number {
    const cell = this.changed[this.oldest]!
    this.oldest = (this.oldest + 1) & (CELLS - 1)
    this.count--
    this.painted?.(cell, this.waiting[cell] === 2)
    this.waiting[cell] = 0
    return cell
  }

  /** The cell that `take` gives next, or -1. */
  get next(): number {
    return this.count ? this.changed[this.oldest]! : -1
  }

  /**
   * Paint a cell into a picture that is `width` wide, from the pixel `at` on. What it calls runs a thousand times
   * for each cell, so nothing there makes an array or spreads one into a call: that takes most of the time.
   * False if the cell looks as it did when it was painted last.
   */
  paint(cell: number, out: Uint32Array, at: number, width: number): boolean {
    const { rows, darkness, cliffs, seen, strength, heights, slopes, fades, detail, pixels } = this
    const { side: texels, isFlat, footprints } = this
    const marks = this.marksOf(cell)
    // The corners: this one, to the right, below, and both
    const a = cell
    const b = beside(cell, 1)
    const c = (cell + MAP) & (CELLS - 1)
    const d = beside(c, 1)
    const [highA, highB, highC, highD] = [a, b, c, d].map(corner => this.above(corner))
    const lowest = Math.min(highA!, highB!, highC!, highD!)
    // How far each corner is inside the sea, in cells: less than 0 on land
    const [byA, byB, byC, byD] = [a, b, c, d].map(
      corner => this.away[4 * corner + 1] ?? -2 * BY_SEA
    )
    // Steep land beside the sea has some sand higher up too
    const isNear = Math.max(byA!, byB!, byC!, byD!) > -BY_SEA - 1 - STRAYS
    const isCoast = isFlat && (lowest < COASTAL || isNear)
    const [sandA, sandB, sandC, sandD] = [a, b, c, d].map(corner =>
      isCoast ? this.sandAt(corner) : 0
    )
    const wanders = isCoast ? patches() : undefined
    const loose = isCoast ? frays() : undefined
    const [steepA, steepB, steepC, steepD] = [a, b, c, d].map(corner =>
      isCoast ? this.steepAt(corner) : 0
    )
    const kept = marks && texels === FINE ? this.keptOf(cell) : undefined
    const { from } = this
    if (kept) {
      const sands = [sandA!, sandB!, sandC!, sandD!, steepA!, steepB!, steepC!, steepD!]
      sands.forEach((value, i) => (from[i] = value))
      ;[a, b, c, d].forEach((corner, i) => {
        from[8 + i] = rows[corner]!
        from[12 + i] = darkness[corner]!
        from[16 + i] = cliffs[corner]!
        from[20 + i] = seen[corner]!
      })
      ;[byA!, byB!, byC!, byD!].forEach((value, i) => (from[24 + i] = isNear ? value : 0))
      from[28] = Number(isFlat)
    }
    const isSame = kept?.from.every((value, i) => value === from[i])
    kept?.from.set(from)
    const to = kept ? kept.texels : out
    const grain = DETAIL / texels
    const part = ONE / texels
    // Value at the left edge, y pixels down
    const start = (values: Int32Array, y: number) =>
      values[a]! * ONE + (values[c]! - values[a]!) * part * y
    // How much it changes with each pixel to the right
    const step = (values: Int32Array, y: number) =>
      (values[b]! - values[a]!) * part +
      ((values[d]! - values[c]! - values[b]! + values[a]!) * part * y) / texels
    /** Whether a texel has other footprints than it was painted with. */
    const isNew = (i: number) => kept!.marks[i] !== Math.min(marks![i]!, MOST_SEEN)
    let isOther = false
    const walked = footprints?.rows[cell] ?? 0
    const [detailX, detailY] = [(cell & 7) * DETAIL, ((cell >> 7) & 7) * DETAIL]
    for (let y = 0; y < texels; y++) {
      const line = kept ? y * texels : at + y * width
      if (isSame && !((walked >>> y) & 1)) continue
      const old = y * texels
      let [first, last] = [0, texels - 1]
      if (isSame) {
        while (first <= last && !isNew(old + first)) first++
        while (last > first && !isNew(old + last)) last--
        if (first > last) continue
      }
      isOther = true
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
      const high = highA! + ((highC! - highA!) * y) / texels
      const highStep = (highB! + ((highD! - highB!) * y) / texels - high) / texels
      const steepLeft = steepA! + ((steepC! - steepA!) * y) / texels
      const steepStep = (steepB! + ((steepD! - steepB!) * y) / texels - steepLeft) / texels
      const byLeft = byA! + ((byC! - byA!) * y) / texels
      const byStep = (byB! + ((byD! - byB!) * y) / texels - byLeft) / texels
      const grains = (((cell >> 7) * texels + y) & (GRAINS - 1)) * GRAINS
      row += rowStep * first
      dark += darkStep * first
      cliff += cliffStep * first
      fade += fadeStep * first
      // Step by step, so that it is rounded as in a whole cell
      for (let x = 0; x < first; x++) sand += sandStep
      for (let x = first; x <= last; x++) {
        // Between two new footprints most texels stay as they are
        if (isSame && !isNew(old + x)) {
          row += rowStep
          dark += darkStep
          cliff += cliffStep
          fade += fadeStep
          sand += sandStep
          continue
        }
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
          const steepHere = steepLeft + steepStep * x
          const left = isCoast ? sandLeft(sand, high + highStep * x, steepHere, wander) : 0
          to[line + x] = isCoast
            ? this.shored(
                flat,
                (strength[flat]! * bump) >> 10,
                steep,
                shade,
                sloped,
                bright,
                brighter,
                one,
                left,
                looseAt(loose![here + detailX + x * grain]!, steepHere, left),
                byLeft + byStep * x,
                wander
              )
            : this.calmed(rough, steep, shade, sloped, bright, brighter, one)
        } else {
          const ground = heights[(rough << 8) + shade]!
          // The tables of cliffs have one row for four steps
          let colour = slopes[((cliff >> (FRACTION + 2)) << 7) + ground]!
          colour = fades[((fade >> FRACTION) << 8) + colour]!
          if (marks) colour = fades[((SEEN_ROW + brighter) << 8) + colour]!
          to[line + x] = pixels[colour]!
        }
        row += rowStep
        dark += darkStep
        cliff += cliffStep
        fade += fadeStep
        sand += sandStep
      }
    }
    if (!kept) return true
    footprints!.rows[cell] = 0
    for (let y = 0; y < texels; y++) {
      const line = y * texels
      const into = at + y * width
      for (let x = 0; x < texels; x++) out[into + x] = kept.texels[line + x]!
      if (isSame && !((walked >>> y) & 1)) continue
      for (let i = line; i < line + texels; i++) kept.marks[i] = Math.min(marks![i]!, MOST_SEEN)
    }
    return isOther
  }

  private keptOf(cell: number): Kept {
    let kept = this.kept.get(cell)
    if (kept) return kept
    if (this.kept.size >= KEPT) this.kept.delete(this.kept.keys().next().value!)
    kept = {
      texels: new Uint32Array(FINE * FINE),
      marks: new Uint8Array(FINE * FINE),
      from: new Float64Array(this.from.length).fill(NaN),
    }
    this.kept.set(cell, kept)
    return kept
  }

  /**
   * A pixel at the coast for 2D-HD: water, sand or ground. The shore is a calm line, and beside it lies sand.
   * `flat` is its row without the detail, `rise` what that adds, `one` its place in `sands`, and `sandy` how far
   * it is from the end of the sand, in cells, and less than 0 beyond it. `loose` moves this end in small flecks.
   * From 1 on, `dry` says that no ground here has the colour of water, and from 0 on that it has less of it.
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
    loose: number,
    inSea: number,
    wander: number
  ): number {
    const dry = inSea + wander * STRAYS + BY_SEA + 1
    if (cliff >= LAVA) {
      const lava = this.calmed(Math.max(flat + rise, 0), cliff, shade, sloped, fade, trodden, one)
      const cool = 1 - (cliff - LAVA) / COOLED
      if (dry <= 0 || cool <= 0) return lava
      // Cold lava turns into the rock beside it, or its last cells would be dark squares
      const above = Math.max(flat + rise, this.shore.land + DRY)
      const own = this.calmed(above, LAVA - 1, shade, sloped, fade, trodden, one, true)
      const rock = this.wetRock(own, flat)
      return blend(lava, rock, cool * Math.min(dry, 1))
    }
    // First, because it also finds the shore of a new landscape
    const calm = this.calmOf(0, EVEN)
    const { row: shore, sand } = this.shore
    const line = Math.floor(flat + rise * CALMER)
    // Dark flecks of low plains are no ponds
    if (line < shore && (inSea > -INLAND || flat < shore)) {
      // No islands of land in the water
      const at = 4 * Math.min(line, this.shore.land - 1)
      const light = this.gains[fade]!
      return pixelOf(calm[at]! * light, calm[at + 1]! * light, calm[at + 2]! * light, 0)
    }
    // No holes with water in the land
    const row = Math.max(flat + rise, this.shore.land)
    const left = sandy + loose - rise * RAGGED
    const isEdge = Math.abs(sandy) < 0.15
    if (left < 0) {
      let ground = 0
      if (dry < 1) ground = this.calmed(row, cliff, shade, sloped, fade, trodden, one)
      if (dry > 0) {
        const above = Math.max(row, this.shore.land + DRY)
        const own = this.calmed(above, cliff, shade, sloped, fade, trodden, one, true)
        const rock = this.wetRock(own, flat)
        ground = dry < 1 ? blend(ground, rock, dry) : rock
      }
      const much = BESIDE.much * Math.max(1 + left / BESIDE.wide, 0) ** 1.5
      if (!much) return ground
      // Sandy earth: on a path its sand gets darker as the beach does
      const damp = 1 - (DAMPED[1] * trodden) / MOST_MARKS
      const share = much * this.gains[fade]! * 0.85
      const red = (ground & 255) * (1 - much)
      const green = ((ground >>> 8) & 255) * (1 - much)
      const blue = ((ground >>> 16) & 255) * (1 - much)
      const bothRed = red + sand[0]! * share * damp
      const bothGreen = green + sand[1]! * share * damp
      const bothBlue = blue + sand[2]! * share * damp
      let kind = ground >>> 24
      if (trodden) {
        const clean = lightOf(red, green, blue) / printsOf(kind)
        const beach = lightOf(sand[0]!, sand[1]!, sand[2]!) * share
        kind = kindOf(lightOf(bothRed, bothGreen, bothBlue) / (clean + beach))
      }
      const rim = isEdge && left > -RIM.wide ? RIM.dark : 1
      return pixelOf(bothRed * rim, bothGreen * rim, bothBlue * rim, kind)
    }
    const light =
      this.grains[Math.min(Math.max(EVEN + shade - sloped, 0), 255)]! * this.gains[fade]!
    const tone = light * (1 + Math.min(Math.max(rise, -90), 90) / 900) * this.sands[one]!
    const damp = (part: 0 | 1 | 2) => tone * (1 - (DAMPED[part] * trodden) / MOST_MARKS)
    const kind = kindOf(1 - (DAMPED[1] * trodden) / MOST_MARKS, true)
    return pixelOf(sand[0]! * damp(0), sand[1]! * damp(1), sand[2]! * damp(2), kind)
  }

  /** The foot of a cliff in the sea is dark, but it has no black holes: there it takes the colour of wet sand. */
  private wetRock(ground: number, row: number): number {
    const { sand, land } = this.shore
    const red = ground & 255
    const green = (ground >>> 8) & 255
    const blue = (ground >>> 16) & 255
    const least = FOOT * lightOf(sand[0]!, sand[1]!, sand[2]!)
    const lacks =
      Math.max(1 - lightOf(red, green, blue) / least, 0) * (1 - ramp(land, land + FOOT_ROWS, row))
    if (!lacks) return ground
    return pixelOf(
      red + (sand[0]! * FOOT - red) * lacks,
      green + (sand[1]! * FOOT - green) * lacks,
      blue + (sand[2]! * FOOT - blue) * lacks,
      ground >>> 24
    )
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
    const pale = trodden && sand * ramp(DAZZLING[0], DAZZLING[1], calm[at]!)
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
    const { water } = this
    for (let row = 0; row < ROWS; row++) {
      let wet = 0
      let [red, green, blue] = [0, 0, 0]
      let [seaRed, seaGreen, seaBlue] = [0, 0, 0]
      for (let k = 0; k < SHADES; k++) {
        const shade = Math.min(Math.max(first + k * SHADE_STEP, 0), 255)
        const colour = slopes[(step << 7) + heights[(row << 8) + shade]!]!
        const seen = pixels[colour]!
        if (water[colour]) {
          wet++
          seaRed += seen & 255
          seaGreen += (seen >>> 8) & 255
          seaBlue += (seen >>> 16) & 255
        } else {
          red += seen & 255
          green += (seen >>> 8) & 255
          blue += (seen >>> 16) & 255
        }
      }
      // Between water and sand is wet sand, and no grey of both
      const isWater = wet > SHADES / 2
      if (isWater) [red, green, blue] = [seaRed, seaGreen, seaBlue]
      const count = isWater ? wet : SHADES - wet
      let light = !isWater && wet && row < GROUND_ROW + 2 * COAST ? DAMP : 1
      const at = 4 * row
      if (bright) {
        const before = lightOf(bright[at]!, bright[at + 1]!, bright[at + 2]!)
        const now = (light * lightOf(red, green, blue)) / count
        light *= ((before + 1) / (now + 1)) ** (1 - PAINTED)
      }
      calm[at] = Math.min((red / count) * light + 0.5, 255)
      calm[at + 1] = Math.min((green / count) * light + 0.5, 255)
      calm[at + 2] = Math.min((blue / count) * light + 0.5, 255)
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

  /**
   * Makes one of the tables of `calmOf` that nobody has asked for yet. Once with each picture, so that a rising
   * volcano finds them all: it asks for dozens at once.
   */
  prepare(): void {
    const { calm } = this
    if (!calm.length) return
    for (; this.prepared < calm.length; this.prepared++) {
      const step = Math.floor(this.prepared / LEVELS)
      const level = this.prepared % LEVELS
      // Lava has only one light
      if (calm[this.prepared] || (step >= LAVA >> 2 && level !== EVEN >> LEVEL)) continue
      return void this.calmOf(step, level << LEVEL)
    }
  }

  /** Which colours are water, and how bright each darkness and each row of `fades` is. */
  private measure(): void {
    const { heights, slopes, fades, pixels, grains, gains, water } = this
    this.calm = Array.from({ length: STEPS * LEVELS })
    this.prepared = 0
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

  /** For 2D-HD: which of the 128 colours of the ground a row has with this darkness. */
  groundOf(row: number, shade: number): number {
    return this.heights[(row << 8) + shade]!
  }

  /** For 2D-HD: what a colour of the ground is on this step of cliffs. The fourth byte is 255 for water, else 0. */
  colourOf(step: number, ground: number): number {
    const colour = this.slopes[(step << 7) + ground]!
    return ((this.pixels[colour]! & 0xffffff) | (this.water[colour] ? 0xff000000 : 0)) >>> 0
  }

  /** For 2D-HD: how much lighter this darkness makes the detail. EVEN is 1. */
  grainOf(dark: number): number {
    this.calmOf(0, EVEN)
    return this.grains[dark]!
  }

  /** For 2D-HD: the row of the shore. */
  get landRow(): number {
    this.calmOf(0, EVEN)
    return this.shore.row
  }

  /** Height of a corner above the sea. */
  above(corner: number): number {
    return this.rows[corner]! - (this.cliffs[corner] ? CLIFF_ROW : GROUND_ROW)
  }

  /**
   * For 2D-HD: how much sand of the shore a corner has, in cells to the end of it, by its way to the sea alone. More
   * than 0 is sand. There is none beside a sea of lava, on lava, nor behind steep ground on the way up from the shore.
   */
  sandAt(corner: number): number {
    const away = (one: number) => this.away[4 * one + 1] ?? -2 * SANDY
    const wide = SANDY + away(corner)
    if (this.shore.isLava) return -2 * SANDY
    if (this.cliffs[corner]! >= LAVA) return Math.min(wide, -SANDY)
    if (wide < -1 || away(corner) > 0) return wide
    // Down to the sea, from corner to corner
    let at = corner
    for (let step = 0; step < 4 && away(at) < 0; step++) {
      let next = at
      for (let i = 0; i < 9; i++) {
        const other = beside((at + (Math.floor(i / 3) - 1) * MAP) & (CELLS - 1), (i % 3) - 1)
        if (away(other) > away(next)) next = other
      }
      if (next === at) break
      const rises = (this.above(at) - Math.max(this.above(next), 0)) / WIDE
      if (rises > CLIMBS.slopes[1] && this.above(at) > 2 * CLIMBS.steep) return -SANDY
      at = next
    }
    return wide
  }

  /** How steep the land is at a corner: the mean of the four faces there, how much they rise for each step aside. */
  steepAt(corner: number): number {
    const own = this.above(corner)
    const rise = (way: number) => (this.above((corner + way) & (CELLS - 1)) - own) / WIDE
    const [left, right, up, down] = [rise(-1), rise(1), rise(-MAP), rise(MAP)]
    const faces = Math.hypot(left, up) + Math.hypot(right, up) + Math.hypot(left, down)
    return (faces + Math.hypot(right, down)) / 4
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

/** So much of the second colour in the first one, 0 to 1. It stays the kind of land that the first one is. */
function blend(first: number, second: number, much: number): number {
  const part = (shift: number) =>
    ((first >>> shift) & 255) * (1 - much) + ((second >>> shift) & 255) * much
  return pixelOf(part(0), part(8), part(16), first >>> 24)
}
const pixelOf = (red: number, green: number, blue: number, kind: number) =>
  (Math.min(red, 255) |
    (Math.min(green, 255) << 8) |
    (Math.min(blue, 255) << 16) |
    (kind << 24)) >>>
  0

/**
 * How far the end of the sand is at a place, in cells: less than 0 beyond it. `sand`: see `Painter.sandAt`, `high`:
 * above the sea, `steep`: see `Painter.steepAt`, `wander`: see patches.ts.
 */
export function sandLeft(sand: number, high: number, steep: number, wander: number): number {
  const { gentle, steep: low, slopes, wander: part } = CLIMBS
  const most = gentle + (low - gentle) * ramp(slopes[0], slopes[1], steep)
  const climbs = (most * (1 + part * wander) - high) / (WIDE * Math.max(steep, slopes[0]))
  return Math.min(sand + wander * WANDER, climbs)
}

/**
 * How far `frays` moves the end of the sand, in cells. At the foot of a rock it does not, and on a slope no earth
 * shows within the sand.
 */
export function looseAt(fray: number, steep: number, sandy: number): number {
  const within = sandy > 0 ? WITHIN * (1 - ramp(CLIMBS.slopes[0], CLIMBS.slopes[1], steep)) : 1
  return 2 * FRAYED * fray * within * (1 - ramp(WALL[0], WALL[1], steep))
}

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

/** The cell at a column and a row, around the world. */
export const cellAt = (column: number, row: number) =>
  (row & (MAP - 1)) * MAP + (column & (MAP - 1))
