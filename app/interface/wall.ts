/**
 * Continues the painted wall behind the menus where the window is wider or higher than the
 * original's screen.
 *
 * Broad light and fine stone are made apart. The light of the edge goes on outwards, softer and
 * darker with the way. The stone is a quilt of patches of the wall itself: each is chosen for the
 * same light and the best fit to its neighbours, and joined to them along the least visible cut. In
 * the end every pixel takes the nearest colour of the wall, so the tables of the menus work on it.
 *
 * It is made in strips, one after the other outwards, and always comes out the same. So a window
 * that grows only shows more of it.
 */
import type { Picture } from './pictures.ts'

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** Width of a strip, and of a patch, which reaches over its neighbours. */
export const STRIP = 56
const PATCH = 72
const OVER = PATCH - STRIP

/** Side of a cell in the coarse pictures of the light, and cells along a patch. */
const CELL = 8
const ACROSS = PATCH / CELL
/** Blurs, in cells. What the first takes away is stone. What is left after the second are spots of colour. */
const [FINE, BROAD] = [2, 7]
/** How bright red, green and blue are to the eye. */
const [RED, GREEN, BLUE] = [0.3, 0.59, 0.11] as const
/** Added before a division by brightness, so that black is no special case. */
const BLACK = 12
/** The same for the grain of the stone. It is almost as strong where the wall is dark. */
const GRAIN = 100

/** The least part of the light that is left far outside. Half of the rest is gone after so many units. */
const [DARKEST, DARKENS] = [0.5, 260]
/** The way over which the light still gets brighter or darker as it does at the edge. */
const SLOPE = 15
/** With each cell of the way the light along the edge gets softer by this part of a cell. */
const SPREAD = 0.5
/** The way over which spots of colour from elsewhere on the wall come in. */
const SPOTS = 96
/** Drawings at the edge go on outside, turned round, and fade over this way. */
const CLOSES = 18
/** They are softened over so many pixels, and along the edge. */
const [NEAR, SOFT] = [4, 2.5]
/** What is still missing then: so many pixels at the edge, and the way over which that fades. */
const FADES = [
  [6, 14],
  [1, 2.5],
] as const

/** So many patches are compared with their neighbours, and that deep inside the wall. */
const [TRIES, INSIDE] = [32, 6]
/** What counts against a patch: other light, drawings, and that it was used before. */
const [OTHER_LIGHT, DRAWN, USED] = [0.06, 0.4, 0.025]

/** Where the original's wall has drawings and deep cracks: x, y, width and height. */
const DRAWINGS = [
  [0, 16, 122, 82],
  [302, 14, 34, 26],
  [510, 40, 45, 45],
  [0, 98, 440, 38],
  [485, 96, 98, 110],
  [90, 136, 88, 96],
  [355, 136, 85, 99],
  [583, 165, 57, 45],
  [440, 170, 45, 75],
  [286, 188, 34, 28],
  [486, 206, 50, 40],
  [40, 232, 124, 112],
  [240, 236, 90, 40],
  [330, 255, 78, 90],
  [490, 256, 30, 22],
  [585, 265, 55, 190],
  [408, 278, 125, 60],
  [194, 280, 60, 70],
  [160, 308, 34, 22],
  [0, 335, 40, 80],
  [284, 345, 66, 40],
  [204, 350, 80, 90],
  [395, 375, 45, 23],
  [76, 396, 52, 48],
  [360, 398, 150, 64],
] as const

/** The original's wall is painted with this pattern of thresholds, so ours goes on with it. */
const PATTERN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  step => (step + 0.5) / 16 - 0.5
)

/** Colours of cells: red, green and blue one after the other. */
interface Cells {
  width: number
  height: number
  colours: Float32Array
}

const brightness = (colours: Float32Array, at: number) =>
  RED * colours[at]! + GREEN * colours[at + 1]! + BLUE * colours[at + 2]!

/** Blurs `count` colours that lie `step` apart. At the ends only what is there counts. */
function blurLine(
  from: Float32Array,
  to: Float32Array,
  count: number,
  by: number,
  start = 0,
  step = 1
): void {
  const reach = Math.ceil(2.5 * by)
  const weights = Array.from({ length: reach + 1 }, (_, i) => Math.exp((-i * i) / (2 * by * by)))
  for (let i = 0; i < count; i++) {
    let red = 0
    let green = 0
    let blue = 0
    let all = 0
    for (let k = Math.max(0, i - reach); k <= Math.min(count - 1, i + reach); k++) {
      const weight = weights[Math.abs(k - i)]!
      const at = start + 3 * step * k
      red += weight * from[at]!
      green += weight * from[at + 1]!
      blue += weight * from[at + 2]!
      all += weight
    }
    const at = start + 3 * step * i
    to[at] = red / all
    to[at + 1] = green / all
    to[at + 2] = blue / all
  }
}

function blurred({ width, height, colours }: Cells, by: number): Cells {
  const half = new Float32Array(colours.length)
  const whole = new Float32Array(colours.length)
  for (let y = 0; y < height; y++) blurLine(colours, half, width, by, 3 * width * y)
  for (let x = 0; x < width; x++) blurLine(half, whole, height, by, 3 * x, width)
  return { width, height, colours: whole }
}

/** Where a pixel lies between the middles of `count` cells: the first of the two, and the part of the way. */
const between = (at: number, count: number) =>
  Math.min(Math.max((at + 0.5) / CELL - 0.5, 0), count - 1.001)

const bits = (value: number) => (value <= 0 ? 0 : value >= 252 ? 63 : (value + 2) >> 2)

/** Mixes two rows of colours. */
function mixed(
  from: Float32Array,
  one: number,
  other: Float32Array,
  two: number,
  part: number,
  to: Float32Array
): void {
  for (let i = 0; i < to.length; i++) to[i] = from[one + i]! * (1 - part) + other[two + i]! * part
}

/** The way through an overlap with the least error, for each of `length` rows across it. */
function cut(length: number, error: (across: number, at: number) => number): Int8Array {
  const from = new Int8Array(length * OVER)
  let sums = new Float32Array(OVER)
  let now = new Float32Array(OVER)
  for (let at = 0; at < length; at++) {
    for (let across = 0; across < OVER; across++) {
      let best = 0
      if (across && sums[across - 1]! < sums[across]!) best = -1
      if (across < OVER - 1 && sums[across + 1]! < sums[across + best]!) best = 1
      from[at * OVER + across] = best
      now[across] = sums[across + best]! + error(across, at)
    }
    ;[sums, now] = [now, sums]
  }
  const way = new Int8Array(length)
  let across = sums.indexOf(Math.min(...sums))
  for (let at = length - 1; at >= 0; at--) {
    way[at] = across
    across += from[at * OVER + across]!
  }
  return way
}

/** Gives strips of the wall beside this picture, by their side and their number outwards. */
export function continued(
  { width, height, pixels }: Picture,
  palette: Uint8Array
): (side: Side, strip: number) => Picture {
  const [columns, rows] = [width / CELL, height / CELL]
  const plain: Cells = {
    width: columns,
    height: rows,
    colours: new Float32Array(3 * columns * rows),
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = 4 * pixels[y * width + x]!
      const to = 3 * ((y >> 3) * columns + (x >> 3))
      for (let c = 0; c < 3; c++) plain.colours[to + c]! += palette[from + c]! / (CELL * CELL)
    }
  const fine = blurred(plain, FINE)
  const broad = blurred(plain, BROAD)

  const eye = Float32Array.from(
    { length: 256 },
    (_, i) => RED * palette[4 * i]! + GREEN * palette[4 * i + 1]! + BLUE * palette[4 * i + 2]!
  )
  /** The light at every pixel, and the grain: how much brighter the pixel is, as a part of that. */
  const light = new Float32Array(3 * pixels.length)
  const grain = new Float32Array(pixels.length)
  {
    const line = new Float32Array(3 * columns)
    for (let y = 0; y < height; y++) {
      const down = between(y, rows)
      const above = 3 * columns * Math.floor(down)
      mixed(fine.colours, above, fine.colours, above + 3 * columns, down % 1, line)
      for (let x = 0; x < width; x++) {
        const across = between(x, columns)
        const from = 3 * Math.floor(across)
        const part = across % 1
        const at = y * width + x
        const red = line[from]! * (1 - part) + line[from + 3]! * part
        const green = line[from + 1]! * (1 - part) + line[from + 4]! * part
        const blue = line[from + 2]! * (1 - part) + line[from + 5]! * part
        light[3 * at] = red
        light[3 * at + 1] = green
        light[3 * at + 2] = blue
        const base = RED * red + GREEN * green + BLUE * blue
        grain[at] = (eye[pixels[at]!]! - base) / (base + GRAIN)
      }
    }
  }

  /**
   * The part of each patch that is drawn on, by its first cell. All patches lie on whole cells, ours
   * too: so the pattern of the thresholds goes on.
   */
  const drawn = new Float32Array(columns * rows)
  const shared = (cell: number, start: number, length: number) =>
    Math.max(0, Math.min(CELL * cell + PATCH, start + length) - Math.max(CELL * cell, start)) /
    PATCH
  for (const [x, y, wide, high] of DRAWINGS)
    for (let row = 0; row <= rows - ACROSS; row++)
      for (let column = 0; column <= columns - ACROSS; column++)
        drawn[row * columns + column]! += shared(column, x, wide) * shared(row, y, high)

  const numbers = [...new Set(pixels)]
  /** The answers of `nearest`, by six bits of each colour. */
  const known = new Int16Array(1 << 18).fill(-1)
  /** The colour of the wall that is most like this one. */
  function nearest(red: number, green: number, blue: number): number {
    const r = bits(red)
    const g = bits(green)
    const b = bits(blue)
    const key = (r << 12) | (g << 6) | b
    if (known[key]! >= 0) return known[key]!
    let [best, least] = [0, Infinity]
    for (const number of numbers) {
      const far =
        RED * (palette[4 * number]! - 4 * r) ** 2 +
        GREEN * (palette[4 * number + 1]! - 4 * g) ** 2 +
        BLUE * (palette[4 * number + 2]! - 4 * b) ** 2
      if (far < least) [best, least] = [number, far]
    }
    return (known[key] = best)
  }

  /** One side. Pixels there count by their `way` outwards and by their place `at` along the edge. */
  function beyond(side: Side): (strip: number) => Picture {
    const upright = side === 'left' || side === 'right'
    const back = side === 'left' || side === 'top'
    const along = upright ? height : width
    const cells = along / CELL
    /** From a pixel of the wall to the next along the edge, and to the next outwards. */
    const next = upright ? width : 1
    const out = (back ? -1 : 1) * (upright ? 1 : width)
    /** The first pixel of the edge, inside. */
    const edge = back ? 0 : upright ? width - 1 : (height - 1) * width

    // The light at the edge, and how much it grows there with each unit of the way: a straight line
    // through the outermost cells
    const ends = new Float32Array(3 * cells)
    const slopes = new Float32Array(3 * cells)
    const depth = 5
    for (let i = 0; i < cells; i++)
      for (let c = 0; c < 3; c++) {
        let [all, ways, squares, values, both] = [0, 0, 0, 0, 0]
        for (let k = 0; k < depth; k++) {
          const inwards = back ? k : (upright ? columns : rows) - 1 - k
          const [column, row] = upright ? [inwards, i] : [i, inwards]
          const value = plain.colours[3 * (row * columns + column) + c]!
          const [weight, way] = [1 / (1 + k), -(k + 0.5) * CELL]
          all += weight
          ways += weight * way
          squares += weight * way * way
          values += weight * value
          both += weight * way * value
        }
        const slope = (all * both - ways * values) / (all * squares - ways * ways)
        slopes[3 * i + c] = slope
        ends[3 * i + c] = (values - slope * ways) / all
      }

    /** The light so many cells outside, for each cell along the edge. */
    function outside(cell: number): Float32Array {
      const way = cell * CELL
      const now = new Float32Array(3 * cells)
      const slope = new Float32Array(3 * cells)
      const softer = 0.6 + SPREAD * cell
      blurLine(ends, now, cells, softer)
      blurLine(slopes, slope, cells, softer + 2)
      const dark = DARKEST + (1 - DARKEST) * Math.exp(-Math.LN2 * (way / DARKENS) ** 2)
      const far = SLOPE * (1 - Math.exp(-way / SLOPE))
      // The spots come from the wall upside down, from its middle outwards and back again
      const deep = upright ? columns : rows
      const turned = (12 + cell + (back ? 0 : 9)) % (2 * deep - 2)
      const from = turned < deep ? turned : 2 * deep - 2 - turned
      for (let i = 0; i < cells; i++) {
        const on = (brightness(slope, 3 * i) / (brightness(now, 3 * i) + BLACK)) * far
        const other = cells - 1 - i
        const spot = 3 * (upright ? other * columns + from : from * columns + other)
        const strong = Math.min(1, way / SPOTS) / (brightness(broad.colours, spot) + BLACK)
        const base = dark * Math.exp(on)
        const bright = base * brightness(now, 3 * i)
        for (let c = 0; c < 3; c++) {
          const more = fine.colours[spot + c]! - broad.colours[spot + c]!
          now[3 * i + c] = base * now[3 * i + c]! + bright * strong * more
        }
      }
      return now
    }

    /** How often each patch was used, and those that lie over it. */
    const used = new Float32Array(columns * rows)
    /** Pixels of a patch that are compared, counted from its first one, and the grain wanted there. */
    const places = new Int32Array(PATCH * PATCH)
    const wanted = new Float32Array(PATCH * PATCH)

    /** The first pixel of the best patch for this light and for the first `count` of `places`. */
    function choose(goals: Float32Array, goal: number, count: number): number {
      const [red, green, blue] = [goals[goal]!, goals[goal + 1]!, goals[goal + 2]!]
      const strict = OTHER_LIGHT / (brightness(goals, goal) + BLACK)
      const { colours } = fine
      // First by their light alone. At the ends of the wall the light is less sure
      const best: number[] = []
      const costs: number[] = []
      for (let row = 1; row < rows - ACROSS; row++)
        for (let column = 2; column < columns - ACROSS - 1; column++) {
          const patch = row * columns + column
          const middle = 3 * (patch + (ACROSS >> 1) * (columns + 1))
          const far = Math.sqrt(
            (colours[middle]! - red) ** 2 +
              (colours[middle + 1]! - green) ** 2 +
              (colours[middle + 2]! - blue) ** 2
          )
          const cost = strict * far + DRAWN * drawn[patch]! + USED * used[patch]!
          if (best.length === TRIES && cost >= costs[TRIES - 1]!) continue
          if (best.length < TRIES) best.push(patch)
          let place = best.length - 1
          for (; place && costs[place - 1]! > cost; place--) {
            costs[place] = costs[place - 1]!
            best[place] = best[place - 1]!
          }
          costs[place] = cost
          best[place] = patch
        }
      // The first pixel is the one at the inner end
      const inner = back ? (PATCH - 1) * -out : 0
      const pixelOf = (patch: number) =>
        CELL * (Math.floor(patch / columns) * width + (patch % columns)) + inner
      let [chosen, least] = [0, Infinity]
      for (let i = 0; i < best.length; i++) {
        const first = pixelOf(best[i]!)
        let sum = 0
        for (let k = 0; k < count; k++) {
          const off = grain[first + places[k]!]! - wanted[k]!
          sum += off * off
        }
        const cost = Math.sqrt(sum / count) + costs[i]!
        if (cost < least) [chosen, least] = [best[i]!, cost]
      }
      const near = ACROSS - 1
      for (let y = -near; y <= near; y++)
        for (let x = -near; x <= near; x++) {
          const patch = chosen + y * columns + x
          const share = 1 - Math.max(Math.abs(x), Math.abs(y)) / ACROSS
          if (patch >= 0 && patch < used.length) used[patch]! += share
        }
      return pixelOf(chosen)
    }

    /**
     * Which pixel of the wall each pixel shows, in the strip that was made last and where its patches
     * reach over the end.
     */
    let shows = new Int32Array(PATCH * along)

    /** Lays the patches of the next strip. `light` is the one in its middle. */
    function lay(goals: Float32Array, first: boolean): void {
      const before = shows
      shows = new Int32Array(PATCH * along)
      shows.set(before.subarray(STRIP * along))
      for (let start = 0; start < along; start += STRIP) {
        const long = Math.min(PATCH, along - start)
        let count = 0
        const compare = (way: number, at: number, value: number) => {
          places[count] = way * out + at * next
          wanted[count++] = value
        }
        const neighbour = (way: number, at: number) => grain[shows[way * along + start + at]!]!
        // Every second pixel, in the pattern of a chessboard
        if (first)
          for (let way = -INSIDE; way < 0; way++)
            for (let at = 0; at < long; at++) {
              const base = brightness(ends, 3 * ((start + at) >> 3))
              const pixel = pixels[edge + (start + at) * next + (way + 1) * out]!
              compare(way, at, (eye[pixel]! - base) / (base + GRAIN))
            }
        else
          for (let way = 0; way < OVER; way += 2)
            for (let at = (way >> 1) & 1; at < long; at += 2) compare(way, at, neighbour(way, at))
        if (start)
          for (let way = first ? 0 : OVER; way < PATCH; way += 2)
            for (let at = (way >> 1) & 1; at < OVER; at += 2) compare(way, at, neighbour(way, at))

        const goal = 3 * Math.min(cells - 1, start / CELL + (ACROSS >> 1))
        const from = choose(goals, goal, count)
        const error = (way: number, at: number) =>
          (neighbour(way, at) - grain[from + way * out + at * next]!) ** 2
        const inner = first ? undefined : cut(long, error)
        const upper = start ? cut(PATCH, (at, way) => error(way, at)) : undefined
        for (let way = 0; way < PATCH; way++)
          for (let at = upper?.[way] ?? 0; at < long; at++)
            if (!inner || way >= inner[at]!)
              shows[way * along + start + at] = from + way * out + at * next
      }
    }

    /**
     * How much the wall differs from the light of its edge, softened, so many units inside. A shape
     * that the edge cuts gets closed when this goes on outside.
     */
    function drawing(way: number): Float32Array {
      const more = new Float32Array(3 * along)
      const fade = Math.exp(-((way / CLOSES) ** 2))
      for (let at = 0; at < along; at++) {
        const place = between(at, cells)
        const from = 3 * Math.floor(place)
        for (let c = 0; c < 3; c++) {
          const base = (cell: number) => ends[cell + c]! - slopes[cell + c]! * (way + NEAR / 2)
          let sum = 0
          for (let deep = way; deep < way + NEAR; deep++)
            sum += palette[4 * pixels[edge + at * next - deep * out]! + c]!
          const goal = base(from) * (1 - (place % 1)) + base(from + 3) * (place % 1)
          more[3 * at + c] = (sum / NEAR - goal) * fade
        }
      }
      const soft = new Float32Array(3 * along)
      blurLine(more, soft, along, SOFT)
      return soft
    }

    /**
     * What the first strip still lacks to look like the last `deep` pixels of the wall: a colour for
     * each place. `there` is what comes to its light and stone anyway.
     */
    function missing(goals: Float32Array, deep: number, there: Float32Array): Float32Array {
      const lack = new Float32Array(3 * along)
      for (let at = 0; at < along; at++) {
        const place = between(at, cells)
        const from = 3 * Math.floor(place)
        for (let c = 0; c < 3; c++) {
          let sum = 0
          for (let way = 0; way < deep; way++) {
            const inside = pixels[edge + at * next - way * out]!
            const shown = shows[way * along + at]!
            const stone = palette[4 * pixels[shown]! + c]! - light[3 * shown + c]!
            sum += palette[4 * inside + c]! - stone
          }
          const goal = goals[from + c]! * (1 - (place % 1)) + goals[from + 3 + c]! * (place % 1)
          lack[3 * at + c] = sum / deep - goal - there[3 * at + c]!
        }
      }
      const soft = new Float32Array(3 * along)
      blurLine(lack, soft, along, 1 + deep / 4)
      return soft
    }

    /** What comes to the light and stone of the first strip, for each unit of the way. */
    function joint(goals: Float32Array): Float32Array[] {
      const more = Array.from({ length: STRIP }, (_, way) => drawing(way))
      for (const [deep, fades] of FADES) {
        const lack = missing(goals, deep, more[0]!)
        for (let way = 0; way < STRIP; way++) {
          const fade = Math.exp(-(way + 0.5) / fades)
          for (let i = 0; i < lack.length; i++) more[way]![i]! += lack[i]! * fade
        }
      }
      return more
    }

    /** The strip that was laid last. `lights` are those of its cells outwards. */
    function painted(lights: Float32Array[], extra?: Float32Array[]): Picture {
      const [wide, high] = upright ? [STRIP, along] : [along, STRIP]
      const result = new Int16Array(STRIP * along)
      const line = new Float32Array(3 * cells)
      for (let way = 0; way < STRIP; way++) {
        const outer = (way + 0.5) / CELL
        mixed(lights[Math.floor(outer)]!, 0, lights[Math.floor(outer) + 1]!, 0, outer % 1, line)
        const more = extra?.[way]
        const aside = back ? STRIP - 1 - way : way
        for (let at = 0; at < along; at++) {
          const place = between(at, cells)
          const from = 3 * Math.floor(place)
          const part = place % 1
          let red = line[from]! * (1 - part) + line[from + 3]! * part
          let green = line[from + 1]! * (1 - part) + line[from + 4]! * part
          let blue = line[from + 2]! * (1 - part) + line[from + 5]! * part
          if (more) {
            red += more[3 * at]!
            green += more[3 * at + 1]!
            blue += more[3 * at + 2]!
          }
          const bright = RED * red + GREEN * green + BLUE * blue
          const shown = shows[way * along + at]!
          const strong = (bright + GRAIN) / (brightness(light, 3 * shown) + GRAIN)
          const colour = 4 * pixels[shown]!
          const x = upright ? aside : at
          const y = upright ? at : aside
          // As far as from one colour of the palette to the next, or a small change of light is lost
          const threshold = PATTERN[4 * (y & 3) + (x & 3)]! * (4 + 0.09 * bright)
          result[y * wide + x] = nearest(
            red + (palette[colour]! - light[3 * shown]!) * strong + threshold,
            green + (palette[colour + 1]! - light[3 * shown + 1]!) * strong + 0.75 * threshold,
            blue + (palette[colour + 2]! - light[3 * shown + 2]!) * strong + 0.3 * threshold
          )
        }
      }
      return { width: wide, height: high, pixels: result }
    }

    const made: Picture[] = []
    return strip => {
      while (made.length <= strip) {
        const start = (made.length * STRIP) / CELL
        const lights = Array.from({ length: STRIP / CELL + 1 }, (_, i) => outside(start + i))
        lay(lights[(STRIP / CELL) >> 1]!, !start)
        made.push(painted(lights, start ? undefined : joint(lights[0]!)))
      }
      return made[strip]!
    }
  }

  const sides = new Map<Side, (strip: number) => Picture>()
  return (side, strip) => {
    let one = sides.get(side)
    if (!one) sides.set(side, (one = beyond(side)))
    return one(strip)
  }
}
