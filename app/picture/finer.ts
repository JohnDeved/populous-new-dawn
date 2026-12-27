/**
 * More of the original's small pictures: the tables of the land and the tiles of the models,
 * enlarged along their edges instead of across them. Once per landscape, in a thread of its own.
 */

/** Values in rows, `channels` side by side. At its edges it goes on at the other side, or it stays. */
interface Plane {
  size: number
  channels: number
  wraps: boolean
  values: Float32Array
}

/** So much more counts the direction with less change in it. */
const POWER = 5
/** Steps that make the edges of tiles and of the land narrow again, and how far each goes. */
const [TILE_STEPS, LAND_STEPS, FAR] = [2, 4, 0.5]

/** Number of a row or column, any way beyond the edge. */
const placeOf = (at: number, size: number, wraps: boolean) =>
  wraps ? at & (size - 1) : Math.min(Math.max(at, 0), size - 1)

/** So much counts a direction with this change along it. */
function weightOf(change: number): number {
  const once = 1 / (1 + change)
  const twice = once * once
  return POWER === 5 ? twice * twice * once : once ** POWER
}

/** What runs evenly through four values, in the middle of them. */
const middle = (a: number, b: number, c: number, d: number) => (9 * (b + c) - a - d) / 16

/** How bright each place is: the mean of its colours. Opacity does not count. */
function brightness({ size, channels, values }: Plane, out: Float32Array): void {
  const colours = Math.min(channels, 3)
  for (let i = 0; i < size * size; i++) {
    let sum = 0
    for (let c = 0; c < colours; c++) sum += values[i * channels + c]!
    out[i] = sum / colours
  }
}

/**
 * Twice as large. A new value lies between four old ones in a row, in the direction in which least
 * changes, so an edge that runs aslant has no steps.
 */
function doubled(old: Plane): Plane {
  const { channels, wraps } = old
  const size = old.size * 2
  const values = new Float32Array(size * size * channels)
  for (let y = 0; y < old.size; y++) {
    for (let x = 0; x < old.size; x++) {
      const from = (y * old.size + x) * channels
      const to = (2 * y * size + 2 * x) * channels
      for (let c = 0; c < channels; c++) values[to + c] = old.values[from + c]!
    }
  }
  const light = new Float32Array(size * size)
  // Rows and columns from -4 to size + 4
  const places = Int32Array.from({ length: size + 8 }, (_, i) => {
    const at = i - 4
    // An edge that stays: the last old value, and it is at an even place
    return wraps ? at & (size - 1) : at < 0 ? at & 1 : at < size ? at : size - 2 + (at & 1)
  })
  const at = (x: number, y: number) => places[y + 4]! * size + places[x + 4]!
  const change = (x: number, y: number, toX: number, toY: number) =>
    Math.abs(light[at(x, y)]! - light[at(toX, toY)]!)
  /** One value from two directions, each a step along x and y. */
  const fill = (
    x: number,
    y: number,
    one: number,
    ax: number,
    ay: number,
    bx: number,
    by: number
  ) => {
    const to = (y * size + x) * channels
    const a1 = at(x - 3 * ax, y - 3 * ay) * channels
    const a2 = at(x - ax, y - ay) * channels
    const a3 = at(x + ax, y + ay) * channels
    const a4 = at(x + 3 * ax, y + 3 * ay) * channels
    const b1 = at(x - 3 * bx, y - 3 * by) * channels
    const b2 = at(x - bx, y - by) * channels
    const b3 = at(x + bx, y + by) * channels
    const b4 = at(x + 3 * bx, y + 3 * by) * channels
    for (let c = 0; c < channels; c++) {
      const first = middle(values[a1 + c]!, values[a2 + c]!, values[a3 + c]!, values[a4 + c]!)
      const second = middle(values[b1 + c]!, values[b2 + c]!, values[b3 + c]!, values[b4 + c]!)
      values[to + c] = first * one + second * (1 - one)
    }
  }

  // First those in the middle of four old ones, along the two slanting directions
  const now = { size, channels, wraps, values }
  brightness(now, light)
  for (let y = 1; y < size; y += 2) {
    for (let x = 1; x < size; x += 2) {
      let falling = 0
      let rising = 0
      for (let i = -2; i <= 2; i += 2) {
        for (let k = -2; k <= 2; k += 2) {
          falling += change(x + i - 1, y + k - 1, x + i + 1, y + k + 1)
          rising += change(x + i - 1, y + k + 1, x + i + 1, y + k - 1)
        }
      }
      const [one, two] = [weightOf(falling / 9), weightOf(rising / 9)]
      fill(x, y, one / (one + two), 1, 1, 1, -1)
    }
  }
  // Then the rest, across and down
  brightness(now, light)
  for (let y = 0; y < size; y++) {
    for (let x = 1 - (y & 1); x < size; x += 2) {
      let across = 0
      let along = 0
      for (let i = -2; i <= 2; i++) {
        for (let k = Math.abs(i) - 2; k <= 2 - Math.abs(i); k += 2) {
          across += change(x + i - 1, y + k, x + i + 1, y + k)
          along += change(x + i, y + k - 1, x + i, y + k + 1)
        }
      }
      const [one, two] = [weightOf(across / 9), weightOf(along / 9)]
      fill(x, y, one / (one + two), 1, 0, 0, 1)
    }
  }
  return now
}

/** The smaller of two changes if both go the same way, or none. */
const less = (a: number, b: number) => (a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b)

/**
 * Makes soft edges narrow: a place on the bright side of an edge takes the value behind it, and
 * so on the dark side. Nothing gets brighter or darker than what is beside it.
 */
function sharpened(plane: Plane, steps: number): Plane {
  const { size, channels, wraps } = plane
  const count = size * size
  const [light, soft] = [new Float32Array(count), new Float32Array(count)]
  let from = plane.values
  let to: Float32Array = new Float32Array(from.length)
  const before = Int32Array.from({ length: size }, (_, i) => placeOf(i - 1, size, wraps))
  const after = Int32Array.from({ length: size }, (_, i) => placeOf(i + 1, size, wraps))
  for (let step = 0; step < steps; step++) {
    brightness({ ...plane, values: from }, light)
    for (let y = 0; y < size; y++) {
      const up = before[y]! * size
      const row = y * size
      const down = after[y]! * size
      for (let x = 0; x < size; x++) {
        const left = before[x]!
        const right = after[x]!
        const sides = light[up + x]! + light[down + x]! + light[row + left]! + light[row + right]!
        const corners =
          light[up + left]! + light[up + right]! + light[down + left]! + light[down + right]!
        soft[row + x] = (4 * light[row + x]! + 2 * sides + corners) / 16
      }
    }
    for (let y = 0; y < size; y++) {
      const up = before[y]! * size
      const row = y * size
      const down = after[y]! * size
      for (let x = 0; x < size; x++) {
        const left = before[x]!
        const right = after[x]!
        const here = soft[row + x]!
        const w = soft[row + left]!
        const e = soft[row + right]!
        const n = soft[up + x]!
        const s = soft[down + x]!
        const across = (e - w) / 2
        const along = (s - n) / 2
        const steep = across * across + along * along
        const place = (row + x) * channels
        if (steep < 1e-6) {
          for (let c = 0; c < channels; c++) to[place + c] = from[place + c]!
          continue
        }
        const slant =
          (soft[down + right]! + soft[up + left]! - soft[down + left]! - soft[up + right]!) / 4
        const bend =
          across * across * (e + w - 2 * here) +
          2 * across * along * slant +
          along * along * (s + n - 2 * here)
        const root = Math.sqrt(steep)
        const way = -FAR * Math.tanh(bend / (steep + 1e-3))
        const wayX = (way * across) / root
        const wayY = (way * along) / root
        const westward = (row + left) * channels
        const eastward = (row + right) * channels
        const northward = (up + x) * channels
        const southward = (down + x) * channels
        for (let c = 0; c < channels; c++) {
          const own = from[place + c]!
          to[place + c] =
            own +
            wayX * less(from[eastward + c]! - own, own - from[westward + c]!) +
            wayY * less(from[southward + c]! - own, own - from[northward + c]!)
        }
      }
    }
    ;[from, to] = [to, from]
  }
  return { ...plane, values: from }
}

/** Values along each side of `disp0`. It covers 8 x 8 cells. */
const DETAIL = 256
/** No grain is larger than this. */
const MOST_GRAIN = 2.5

/** The land's detail less a softer copy of it, in steps of its usual size. */
function grainOf(detail: Float32Array): Float32Array {
  const soft = detail.slice()
  const row = new Float32Array(DETAIL)
  // Three times in both directions
  for (let time = 0; time < 6; time++) {
    const [step, line] = time & 1 ? [DETAIL, 1] : [1, DETAIL]
    for (let i = 0; i < DETAIL; i++) {
      for (let k = 0; k < DETAIL; k++) row[k] = soft[i * line + k * step]!
      for (let k = 0; k < DETAIL; k++) {
        const beside = row[(k - 1) & (DETAIL - 1)]! + row[(k + 1) & (DETAIL - 1)]!
        soft[i * line + k * step] = (2 * row[k]! + beside) / 4
      }
    }
  }
  const grain = detail.map((value, i) => value - soft[i]!)
  const usual = Math.sqrt(grain.reduce((sum, value) => sum + value * value, 0) / grain.length) || 1
  return grain.map(value => Math.min(Math.max(value / usual, -MOST_GRAIN), MOST_GRAIN))
}

const NARROW = 3
/** So much brighter a step of grain makes a tile, and so far apart two tiles take theirs. */
const [ROUGH, NEXT] = [0.07, 5171]

/**
 * Pictures of `size` x `size` one behind the other, red, green, blue, opacity. Twice as large each time.
 * With the land's detail they get its grain, or large ones would look as if they were painted. Not
 * those that `even` has a number for.
 */
export function finerTiles(
  tiles: Uint8Array,
  size: number,
  times: number,
  detail?: Int8Array,
  even?: Uint8Array
): Uint8Array<ArrayBuffer> {
  const grain = detail && grainOf(Float32Array.from(detail))
  const bytes = size * size * 4
  const out = new Uint8ClampedArray(tiles.length * 4 ** times)
  for (let at = 0; at < tiles.length; at += bytes) {
    const values = Float32Array.from(tiles.subarray(at, at + bytes))
    let tile: Plane = { size, channels: 4, wraps: false, values }
    for (let i = 0; i < times; i++) tile = doubled(tile)
    const { size: side, values: finer } = sharpened(tile, TILE_STEPS)
    // Leaves and fences are there or not, so their edges can be even narrower
    if (values.every((value, i) => i % 4 < 3 || !value || value === 255))
      for (let i = 3; i < finer.length; i += 4) finer[i] = (finer[i]! - 128) * NARROW + 128
    const number = at / bytes
    const start = number * NEXT
    for (let i = 0; i < (grain && !even?.[number] ? side * side : 0); i++) {
      const place = start + Math.floor(i / side) * DETAIL + (i % side)
      const rough = 1 + ROUGH * grain![place % grain!.length]!
      for (let c = 0; c < 3; c++) finer[4 * i + c]! *= rough
    }
    out.set(finer, at * 4 ** times)
  }
  return new Uint8Array(out.buffer)
}

/** The land's detail is so much finer. */
export const FINER = 4
/** Side of the table of the detail. */
export const RELIEF = DETAIL * FINER
/** A slope is measured over so many of its values, half as far as the original's. */
const REACH = FINER / 2
/** The slope over a shorter way is steeper, but not twice as much: small things are flatter. */
const SLOPE = (FINER / REACH) ** 0.7 / 4
/** A step of grain in the table. */
const GRAIN = 50
/** Where the second grain begins in the first. */
const SECOND = 131 + 77 * DETAIL

/** Size of the table of colours: how dark, height, and how steep a cliff. */
export const TABLE = { dark: 128, height: 576, cliff: 8 } as const
/** Rows of `bigf0`, and rows of `cliff0` from one layer to the next. */
export const [HEIGHTS, CLIFFS] = [1152, 9]
const SHADES = 256

export interface FinerLand {
  /** RELIEF x RELIEF: height, slope and two kinds of grain, 128 is none. */
  relief: Uint8Array<ArrayBuffer>
  /** Red, green and blue in all sizes of TABLE. */
  colours: Uint8Array<ArrayBuffer>
}

/**
 * What the land is made of, finer: `disp0` enlarged, and `bigf0` in all colours between those of
 * the palette. The original mixes them from dots.
 */
export function finerLand(
  detail: Int8Array,
  heights: Uint8Array,
  cliffs: Uint8Array,
  palette: Uint8Array
): FinerLand {
  return { relief: reliefOf(detail), colours: coloursOf(heights, cliffs, palette) }
}

function reliefOf(detail: Int8Array): Uint8Array<ArrayBuffer> {
  const own = Float32Array.from(detail)
  let plane: Plane = { size: DETAIL, channels: 1, wraps: true, values: own }
  for (let size = 1; size < FINER; size *= 2) plane = doubled(plane)
  const { values } = sharpened(plane, LAND_STEPS)

  const grain = grainOf(own)
  const grainAt = (i: number) => 128 + GRAIN * grain[i]!

  const out = new Uint8ClampedArray(RELIEF * RELIEF * 4)
  for (let y = 0; y < RELIEF; y++) {
    const next = ((y + REACH) & (RELIEF - 1)) * RELIEF
    for (let x = 0; x < RELIEF; x++) {
      const at = y * RELIEF + x
      const here = values[at]!
      const fine = (y & (DETAIL - 1)) * DETAIL + (x & (DETAIL - 1))
      out[4 * at] = here + 128
      out[4 * at + 1] = (values[next + ((x + REACH) & (RELIEF - 1))]! - here) * SLOPE + 128
      out[4 * at + 2] = grainAt(fine)
      out[4 * at + 3] = grainAt((fine + SECOND) & (DETAIL * DETAIL - 1))
    }
  }
  return new Uint8Array(out.buffer)
}

/** Of a place in `bigf0` count this many beside it, more those that are near. */
const NEAR = [1, 4, 9, 14, 14, 9, 4, 1]
const ALL = NEAR.reduce((sum, value) => sum + value)

function coloursOf(
  heights: Uint8Array,
  cliffs: Uint8Array,
  palette: Uint8Array
): Uint8Array<ArrayBuffer> {
  const { dark: across, height: down, cliff: deep } = TABLE
  const out = new Uint8ClampedArray(across * down * deep * 4)
  const half = new Float32Array(across * HEIGHTS)
  const first = NEAR.length / 2 - 1
  for (let layer = 0; layer < deep; layer++) {
    const steep = cliffs.subarray(layer * CLIFFS * 128, (layer * CLIFFS + 1) * 128)
    for (let c = 0; c < 3; c++) {
      const values = Float32Array.from(steep, colour => palette[4 * colour + c]!)
      for (let y = 0; y < HEIGHTS; y++) {
        for (let x = 0; x < across; x++) {
          let sum = 0
          for (let i = 0; i < NEAR.length; i++) {
            const at = Math.min(Math.max(2 * x + i - first, 0), SHADES - 1)
            sum += NEAR[i]! * values[heights[y * SHADES + at]!]!
          }
          half[y * across + x] = sum / ALL
        }
      }
      for (let y = 0; y < down; y++) {
        for (let x = 0; x < across; x++) {
          let sum = 0
          for (let i = 0; i < NEAR.length; i++) {
            const at = Math.min(Math.max(2 * y + i - first, 0), HEIGHTS - 1)
            sum += NEAR[i]! * half[at * across + x]!
          }
          out[4 * ((layer * down + y) * across + x) + c] = sum / ALL
        }
      }
    }
  }
  return new Uint8Array(out.buffer)
}
