/**
 * How far each corner of the map is from the shore, for the waves. Worked out from the heights, once and
 * again around the places where the land has changed.
 */
import { mod, vec2 } from 'three/tsl'
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  type Node,
  RepeatWrapping,
} from 'three/webgpu'
import { CLIFF_ROW } from '../bake.ts'
import { MAP } from '../ground.ts'
import { Floods } from './floods.ts'

/** Farthest distance that counts, in cells. */
export const REACH = 8
/** How open the sea is at a place: the part of it in a square of so many cells to each side. */
const AROUND = 7
/** A coast is a beach if no corner beside it is higher than this, and a cliff from the second one on. */
const [LOW, STEEP] = [130, 270]
/** Far out the distance is the mean of its neighbours so many times, so that crests are long even curves. */
const CALMED = 5
/** A change is seen so far: by the cliff beside it, the distance, and the mean of the neighbours. */
const SEEN = REACH + 2 + CALMED
const [MASK, CELLS] = [MAP - 1, MAP * MAP]
/** Corners around the window that are only looked at. */
const BORDER = REACH + 1 + CALMED
const SIDE = MAP + 2 * BORDER
/** The picture has two parts, one above the other. Each has a row more at both sides, that of the other side. */
const ROWS = MAP + 2
/** The shore moves to a new place slowly: so much of the way in each turn. */
const EASED = 0.07
/** Farther than anything. */
const NOWHERE = 1e4

export class Shore {
  /**
   * For each corner: its row (see `Painter`), the distance to the shore in cells, less than 0 on land,
   * 1 where that is a beach and 0 for a cliff, and how open the sea is, 0 to 1. In a second part the numbers
   * of `floods`.
   */
  readonly map: DataTexture
  readonly floods = new Floods()
  /** Is told of a corner whose distance has changed, if that is near enough for sand. */
  moved: ((corner: number) => void) | undefined
  /** Counts the corners that were worked out. */
  worked = 0
  /** The first row that is land. */
  private land = 0
  private readonly rows = new Int32Array(CELLS).fill(-1)
  /** The same four numbers, as they are now. Those in `map` follow them slowly, all but the row. */
  readonly numbers = new Float32Array(4 * CELLS)
  readonly shown = new Float32Array(4 * CELLS)
  /** The picture still changes. */
  active = false
  /** The nearest place of the shore, seen from the first corner of the window, and if it is a beach. */
  private readonly nearX = new Float32Array(SIDE * SIDE)
  private readonly nearY = new Float32Array(SIDE * SIDE)
  private readonly beach = new Float32Array(SIDE * SIDE)
  private readonly away = new Float32Array(SIDE * SIDE)
  private readonly before = new Float32Array(SIDE * SIDE)
  /** Sums of the sea corners above and to the left of each. */
  private readonly sums = new Int32Array((SIDE + 1) * (SIDE + 1))

  constructor() {
    this.map = new DataTexture(new Uint16Array(4 * MAP * 2 * ROWS), MAP, 2 * ROWS)
    this.map.type = HalfFloatType
    this.map.magFilter = this.map.minFilter = LinearFilter
    this.map.wrapS = this.map.wrapT = RepeatWrapping
  }

  /** Compares the rows of all corners with those of before. `land`: the first row that is land. */
  look(rows: Int32Array, land: number): void {
    if (land !== this.land) this.rows.fill(-1)
    const isNew = this.rows[0]! < 0
    if (isNew) this.floods.clear()
    this.land = land
    const goesOn = this.active
    if (goesOn) this.turn()
    let [left, right, top, bottom] = [MAP, -1, MAP, -1]
    for (let i = 0; i < CELLS; i++) {
      const before = this.rows[i]!
      if (before === rows[i]) continue
      this.rows[i] = rows[i]!
      if (!isNew && before < land !== rows[i]! < land) this.floods.change(i, rows[i]! >= land)
      // In the same turn, so that no picture has the new land without the water on it
      this.put(i)
      const [x, y] = [i & MASK, i >> 7]
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
    if (right >= 0) this.measureAll(left, right, top, bottom)
    if (isNew) {
      this.shown.set(this.numbers)
      for (let i = 0; i < CELLS; i++) this.put(i)
    }
    if (right < 0 && !goesOn) return
    this.wrap(0)
    this.wrap(1)
    this.map.needsUpdate = true
  }

  private measureAll(left: number, right: number, top: number, bottom: number): void {
    const wide = Math.min(right - left + 1 + 2 * SEEN, MAP)
    const high = Math.min(bottom - top + 1 + 2 * SEEN, MAP)
    this.work(left - SEEN, top - SEEN, wide, high)
    this.active = true
  }

  /** These corners, around the world. */
  private work(left: number, top: number, width: number, height: number): void {
    const [wide, high] = [width + 2 * BORDER, height + 2 * BORDER]
    const { numbers, away, beach } = this
    this.findShore(left - BORDER, top - BORDER, wide, high)
    this.spread(wide, high, 1)
    this.spread(wide, high, -1)
    this.measure(left - BORDER, top - BORDER, wide, high)
    this.calm(wide, high)
    this.countSea(wide, high)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const corner = ((top + y) & MASK) * MAP + ((left + x) & MASK)
        const i = (y + BORDER) * wide + x + BORDER
        const at = 4 * corner
        numbers[at] = this.rows[corner]!
        const distance = smooth(away, i, wide)
        // Also what was near the shore and is not any more: its sand has to go
        const before = numbers[at + 1]!
        const isNear = Math.max(distance, before) > -3
        if (isNear && Math.abs(distance - before) > 0.05) this.moved?.(corner)
        numbers[at + 1] = distance
        numbers[at + 2] = smooth(beach, i, wide)
        numbers[at + 3] = this.open(x + BORDER, y + BORDER, wide)
      }
    }
    this.worked += width * height
  }

  /** The first and the last row of a part once more, beyond its other end. */
  private wrap(part: number): void {
    const pixels = this.map.image.data as Uint16Array
    const [line, from] = [4 * MAP, 4 * MAP * part * ROWS]
    pixels.copyWithin(from, from + MAP * line, from + (MAP + 1) * line)
    pixels.copyWithin(from + (MAP + 1) * line, from + line, from + 2 * line)
  }

  /** A turn of the game: what is shown comes nearer to what is. */
  private turn(): void {
    const { numbers, shown, floods } = this
    this.active = false
    for (let i = 0; i < CELLS; i++) {
      let changes = floods.turn(i)
      for (let k = 4 * i + 1; k < 4 * i + 4; k++) {
        const [now, to] = [shown[k]!, numbers[k]!]
        if (now === to) continue
        changes = true
        shown[k] = Math.abs(to - now) < 0.01 ? to : now + (to - now) * EASED
      }
      if (!changes) continue
      this.active = true
      this.put(i)
    }
  }

  /** Writes a corner into the picture. */
  private put(corner: number): void {
    const { shown, floods } = this
    const pixels = this.map.image.data as Uint16Array
    const [at, to] = [4 * corner, 4 * (corner + MAP)]
    shown[at] = this.rows[corner]!
    for (let k = 0; k < 4; k++) {
      pixels[to + k] = DataUtils.toHalfFloat(shown[at + k]!)
      pixels[to + 4 * MAP * ROWS + k] = DataUtils.toHalfFloat(floods.numbers[at + k]!)
    }
  }

  /** Where a place of the map, in cells, lies in the picture. `part`: 0, or 1 for the floods. */
  placeOf({ x, y }: Node<'vec2'>, part: 0 | 1 = 0): Node<'vec2'> {
    const line = mod(y, MAP).add(part * ROWS + 1.5)
    return vec2(x.add(0.5).div(MAP), line.div(2 * ROWS))
  }

  private rowAt(x: number, y: number): number {
    return this.rows[(y & MASK) * MAP + (x & MASK)]!
  }

  /** Where the ground becomes land on the way from a corner to the next. */
  private findShore(left: number, top: number, wide: number, high: number): void {
    const { nearX, nearY, beach, land } = this
    for (let i = 0; i < wide * high; i++) {
      const [x, y] = [left + (i % wide), top + Math.floor(i / wide)]
      const own = this.rowAt(x, y)
      let nearest = Infinity
      nearX[i] = nearY[i] = NOWHERE
      beach[i] = 1
      for (let way = 0; way < 4; way++) {
        const across = way === 0 ? 1 : way === 1 ? -1 : 0
        const down = way === 2 ? 1 : way === 3 ? -1 : 0
        const next = this.rowAt(x + across, y + down)
        if (own < land === next < land) continue
        const part = (land - own) / (next - own)
        if (part >= nearest) continue
        nearest = part
        nearX[i] = (i % wide) + across * part
        nearY[i] = Math.floor(i / wide) + down * part
        // The corner on land
        beach[i] = own < next ? this.isBeach(x + across, y + down) : this.isBeach(x, y)
      }
    }
  }

  /** 1 if the ground around this corner is low. */
  private isBeach(x: number, y: number): number {
    let highest = 0
    for (let down = -1; down <= 1; down++) {
      for (let across = -1; across <= 1; across++) {
        highest = Math.max(highest, this.rowAt(x + across, y + down) - CLIFF_ROW)
      }
    }
    return Math.min(Math.max((STEEP - highest) / (STEEP - LOW), 0), 1)
  }

  /** Each corner asks its neighbours whether their shore is nearer. From above down (1), or back (-1). */
  private spread(wide: number, high: number, way: 1 | -1): void {
    const last = wide * high - 1
    for (let line = 0; line < high; line++) {
      const first = way > 0 ? line * wide : last - line * wide
      for (let k = 0; k < wide; k++) {
        const i = first + way * k
        if (k > 0) this.ask(i, i - way, wide)
        if (line === 0) continue
        this.ask(i, i - way * wide, wide)
        if (k > 0) this.ask(i, i - way * (wide + 1), wide)
        if (k < wide - 1) this.ask(i, i - way * (wide - 1), wide)
      }
      for (let k = wide - 2; k >= 0; k--) this.ask(first + way * k, first + way * (k + 1), wide)
    }
  }

  private ask(own: number, next: number, wide: number): void {
    const { nearX, nearY, beach } = this
    if (nearX[next] === NOWHERE) return
    const x = own % wide
    const y = (own - x) / wide
    const [oldX, oldY] = [nearX[own]! - x, nearY[own]! - y]
    const [newX, newY] = [nearX[next]! - x, nearY[next]! - y]
    if (newX * newX + newY * newY >= oldX * oldX + oldY * oldY) return
    nearX[own] = nearX[next]!
    nearY[own] = nearY[next]!
    beach[own] = beach[next]!
  }

  private measure(left: number, top: number, wide: number, high: number): void {
    const { nearX, nearY, away, beach } = this
    for (let y = 0, i = 0; y < high; y++) {
      for (let x = 0; x < wide; x++, i++) {
        const far = Math.min(Math.hypot(nearX[i]! - x, nearY[i]! - y), REACH)
        if (far === REACH) beach[i] = 1
        away[i] = this.rowAt(left + x, top + y) < this.land ? far : -far
      }
    }
  }

  /** Smooths the distance on the open water, more and more from one cell off the shore on. */
  private calm(wide: number, high: number): void {
    const { away, before } = this
    for (let step = 1; step <= CALMED; step++) {
      before.set(away)
      for (let y = step; y < high - step; y++) {
        for (let x = step; x < wide - step; x++) {
          const i = y * wide + x
          const own = before[i]!
          const share = Math.min(Math.max((own - 1.2) / 2.5, 0), 1)
          if (share) away[i] = own + (around(before, i, wide) - own) * share
        }
      }
    }
  }

  private countSea(wide: number, high: number): void {
    const { sums, away } = this
    const line = wide + 1
    sums.fill(0, 0, line)
    for (let y = 1; y <= high; y++) {
      sums[y * line] = 0
      for (let x = 1; x <= wide; x++) {
        const at = y * line + x
        const isSea = away[(y - 1) * wide + x - 1]! > 0 ? 1 : 0
        sums[at] = sums[at - 1]! + sums[at - line]! - sums[at - line - 1]! + isSea
      }
    }
  }

  private open(x: number, y: number, wide: number): number {
    const { sums } = this
    const line = wide + 1
    const above = (y - AROUND) * line + x
    const below = above + (2 * AROUND + 1) * line
    const [before, after] = [-AROUND, AROUND + 1]
    const sea = sums[below + after]! - sums[below + before]! - sums[above + after]!
    return (sea + sums[above + before]!) / (2 * AROUND + 1) ** 2
  }
}

/** The mean of the neighbours. */
const around = (values: Float32Array, i: number, wide: number) =>
  (values[i - 1]! + values[i + 1]! + values[i - wide]! + values[i + wide]!) / 4

/** The mean with the neighbours, so that waves have no corners. */
const smooth = (values: Float32Array, i: number, wide: number) =>
  values[i]! / 2 + around(values, i, wide) / 2
