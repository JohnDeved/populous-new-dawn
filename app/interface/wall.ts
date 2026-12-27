/**
 * Continues the painted wall behind the menus where the window is wider or higher than the
 * original's screen.
 *
 * It is a quilt of patches of the wall itself. Each is chosen for the best fit to its neighbours and
 * joined to them along the least visible cut. A pixel moves from the light of its old place to that
 * of the new one, and its grain gets as strong as it is there. Both go on from the edge. The nearest
 * colour of the wall takes its place, so the tables of the menus work on it, and what this rounds
 * away goes to the next pixels.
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

/** Places on the wall without drawings, deep cracks and spots: x, y, width and height. */
const PLAIN = [
  [128, 0, 192, 80],
  [336, 0, 256, 88],
  [0, 136, 92, 96],
  [176, 136, 112, 120],
  [120, 328, 84, 152],
  [240, 376, 112, 104],
  [512, 240, 72, 88],
  [508, 368, 80, 112],
  [256, 272, 76, 76],
  [560, 208, 80, 72],
] as const
/** Patches begin so many pixels apart. */
const STEP = 4
/** What counts against a patch beside shapes that do not fit: other light, and that it was used nearby. */
const [OTHER_LIGHT, USED] = [0.1, 5]
/** That it was used counts so much less with each strip. */
const FORGETS = 0.7

/** Side of a cell in the coarse picture of the light and of the strength of the grain. */
const CELL = 8
/** Blur, in cells, that leaves nothing but light. */
const LIGHT = 2
/** So many pixels to each side are taken together for the shapes in the stone. */
const SHAPE = 2

/** Over this way the light still gets brighter or darker as it does at the edge. */
const SLOPE = 16
/** With each unit of the way it gets softer along the edge, by this part of a cell. */
const SOFTER = 0.05
/** The least part of the light that is left far outside. Half of the rest is gone after so many units. */
const [DARKEST, DARKENS] = [0.5, 260]
/** What so many pixels at the edge have more than those beside it, softened along it, fades outwards. */
const [JOINT, SOFT, FADES] = [3, 2.5, 12]

/** Colours of fewer pixels than this belong to drawings and spots: greys that would stand out. */
const RARE = 50
/** This part of the blue that is rounded away goes on. All of it would add up to single grey pixels. */
const BLUE_LOST = 0.5

/** How bright red, green and blue are to the eye. */
const [RED, GREEN, BLUE] = [0.3, 0.59, 0.11] as const
/** Added before a division by brightness, so that black is no special case. */
const BLACK = 12

const brightness = (from: ArrayLike<number>, at: number) =>
  RED * from[at]! + GREEN * from[at + 1]! + BLUE * from[at + 2]!

/**
 * Blurs a line of `count` places, `step` numbers apart, which have four numbers each. Beyond its ends
 * it goes on as it came with `turn` 1, so light that falls towards an edge keeps falling, and as in a
 * mirror with -1.
 */
function blur(
  colours: Float32Array,
  start: number,
  count: number,
  step: number,
  by: number,
  turn: number
): void {
  const reach = Math.min(Math.ceil(2.5 * by), count - 1)
  const weights = new Float32Array(2 * reach + 1)
  for (let k = -reach; k <= reach; k++) weights[k + reach] = Math.exp((-k * k) / (2 * by * by))
  const sum = weights.reduce((all, weight) => all + weight)
  const line = new Float32Array(count + 2 * reach)
  for (let from = start; from < start + 4; from++) {
    for (let i = 0; i < count; i++) line[reach + i] = colours[from + i * step]!
    const [first, last] = [reach, reach + count - 1]
    for (let k = 1; k <= reach; k++) {
      line[first - k] = line[first]! + turn * (line[first]! - line[first + k]!)
      line[last + k] = line[last]! + turn * (line[last]! - line[last - k]!)
    }
    for (let i = 0; i < count; i++) {
      let all = 0
      for (let k = 0; k < weights.length; k++) all += weights[k]! * line[i + k]!
      colours[from + i * step] = all / sum
    }
  }
}

/** The mean of the pixels to both sides of each one, on lines whose pixels lie `step` apart. */
function means(
  from: Float32Array,
  count: number,
  step: number,
  lines: number,
  next: number
): Float32Array {
  const to = new Float32Array(from.length)
  for (let line = 0; line < lines; line++) {
    const [first, last] = [line * next, line * next + (count - 1) * step]
    let sum = 0
    for (let k = -SHAPE; k <= SHAPE; k++) sum += from[first + Math.max(k - 1, 0) * step]!
    for (let at = first; at <= last; at += step) {
      sum += from[Math.min(at + SHAPE * step, last)]!
      sum -= from[Math.max(at - (SHAPE + 1) * step, first)]!
      to[at] = sum / (2 * SHAPE + 1)
    }
  }
  return to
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

const bits = (value: number) => (value <= 0 ? 0 : value >= 252 ? 63 : (value + 2) >> 2)

/** Gives the colour that is most like this one, of those that `pixels` often have. */
function nearestOf(palette: Uint8Array, pixels: Int16Array) {
  const counts = new Uint32Array(256)
  for (const number of pixels) counts[number]!++
  const numbers = [...counts.keys()].filter(number => counts[number]! >= RARE)
  /** The answers, by the upper six bits of red, green and blue. */
  const known = new Int16Array(1 << 18).fill(-1)
  return (red: number, green: number, blue: number): number => {
    const [r, g, b] = [bits(red), bits(green), bits(blue)]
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
}

/**
 * Gives strips of the wall beside this picture, by their side and their number outwards. The first
 * ones also fit to another picture of the same wall, if that is `shown`.
 */
export function continued(
  wall: Picture,
  palette: Uint8Array
): (side: Side, strip: number, shown?: Picture) => Picture {
  const { width, height, pixels } = wall
  const [columns, rows] = [width / CELL, height / CELL]
  const nearest = nearestOf(palette, pixels)

  const eye = Float32Array.from({ length: 256 }, (_, i) => brightness(palette, 4 * i))
  /** How much brighter or darker this pixel is than the one `step` on. */
  const rough = (from: Int16Array, at: number, step: number) =>
    Math.abs(eye[from[at]!]! - eye[from[at + step]!]!)

  /** The light in each cell, as red, green and blue, and how strong the grain is there. */
  const cells = new Float32Array(4 * columns * rows)
  for (let at = 0; at < pixels.length; at++) {
    const cell = 4 * (Math.floor(at / width / CELL) * columns + ((at % width) >> 3))
    for (let c = 0; c < 3; c++) cells[cell + c]! += palette[4 * pixels[at]! + c]! / CELL ** 2
    const [across, down] = [at % width ? -1 : 1, at < width ? width : -width]
    cells[cell + 3]! += (rough(pixels, at, across) + rough(pixels, at, down)) / 2 / CELL ** 2
  }
  for (let x = 0; x < columns; x++) blur(cells, 4 * x, rows, 4 * columns, LIGHT, 1)
  for (let y = 0; y < rows; y++) blur(cells, 4 * y * columns, columns, 4, LIGHT, 1)

  /**
   * The numbers between two lines of cells, for `place` pixels from the first line. The cells of a
   * line lie `next` apart, the lines `step`.
   */
  function between(place: number, step: number, next: number, to: Float32Array): void {
    const lines = cells.length / to.length
    const one = Math.min(Math.max(Math.floor(place / CELL - 0.5), 0), lines - 2)
    const part = place / CELL - 0.5 - one
    for (let i = 0; i < to.length / 4; i++)
      for (let c = 0; c < 4; c++) {
        const at = 4 * (one * step + i * next) + c
        to[4 * i + c] = cells[at]! * (1 - part) + cells[at + 4 * step]! * part
      }
  }
  /** Spreads the numbers of a line of cells over its pixels. */
  function spread(line: Float32Array, to: Float32Array, start = 0): void {
    const count = line.length / 4
    for (let at = 0; at < count * CELL; at++) {
      const one = Math.min(Math.max((at - CELL / 2) >> 3, 0), count - 2)
      const part = (at + 0.5) / CELL - 0.5 - one
      for (let c = 0; c < 4; c++)
        to[4 * (start + at) + c] = line[4 * one + c]! * (1 - part) + line[4 * one + 4 + c]! * part
    }
  }

  /** The light and the strength of the grain at every pixel. */
  const light = new Float32Array(4 * pixels.length)
  const line = new Float32Array(4 * columns)
  for (let y = 0; y < height; y++) {
    between(y + 0.5, columns, 1, line)
    spread(line, light, y * width)
  }

  const grain = new Float32Array(pixels.length)
  for (let at = 0; at < pixels.length; at++)
    grain[at] = eye[pixels[at]!]! - brightness(light, 4 * at)
  /** How much brighter than its light the stone around every pixel is. */
  const shape = means(means(grain, width, 1, height, width), height, width, width, 1)

  /** The first pixels of all patches there are. */
  const patches: number[] = []
  for (const [left, top, wide, high] of PLAIN)
    for (let y = top; y <= top + high - PATCH; y += STEP)
      for (let x = left; x <= left + wide - PATCH; x += STEP) patches.push(y * width + x)

  /** One side. Pixels there count by their `way` outwards and by their place `at` along the edge. */
  function beyond(side: Side): (strip: number, shown: Picture) => Picture {
    const upright = side === 'left' || side === 'right'
    const back = side === 'left' || side === 'top'
    const along = upright ? height : width
    /** From a pixel of the wall to the next along the edge, and to the next outwards. */
    const next = upright ? width : 1
    const out = (back ? -1 : 1) * (upright ? 1 : width)
    /** The first pixel of the edge, inside. */
    const edge = back ? 0 : upright ? width - 1 : (height - 1) * width

    /** The light and the grain so far inside, along the edge. */
    function inside(deep: number): Float32Array {
      const to = new Float32Array((4 * along) / CELL)
      if (upright) between(back ? deep : width - deep, 1, columns, to)
      else between(back ? deep : height - deep, columns, 1, to)
      return to
    }
    const ends = inside(0)
    /** The same so far outside, for each pixel along the edge. */
    function outside(way: number): Float32Array {
      const now = inside(SLOPE * (1 - Math.exp(-way / SLOPE)))
      const dark = DARKEST + (1 - DARKEST) * Math.exp(-Math.LN2 * (way / DARKENS) ** 2)
      for (let at = 0; at < now.length; at += 4) {
        // What it got brighter on the way to the edge it gets brighter once more
        const part = (brightness(ends, at) + BLACK) / (brightness(now, at) + BLACK)
        for (let c = 0; c < 4; c++) now[at + c] = ends[at + c]! * dark * part
      }
      blur(now, 0, along / CELL, 4, SOFTER * way + 0.1, -1)
      const all = new Float32Array(4 * along)
      spread(now, all)
      return all
    }

    /** How much of each patch was used lately. */
    const used = new Float32Array(patches.length)
    /** Pixels of a patch that are compared, counted from its first one, and the shape wanted there. */
    const places = new Int32Array(PATCH * PATCH)
    const wanted = new Float32Array(PATCH * PATCH)

    /** The inner end of the best patch for the light at `goal` and for the first `count` of `places`. */
    function choose(goals: Float32Array, goal: number, count: number): number {
      const inner = back ? (PATCH - 1) * -out : 0
      let [chosen, least] = [0, Infinity]
      for (let i = 0; i < patches.length; i++) {
        const patch = patches[i]!
        const middle = 4 * (patch + (PATCH / 2) * (width + 1))
        let far = 0
        for (let c = 0; c < 3; c++) far += (light[middle + c]! - goals[goal + c]!) ** 2
        const others = OTHER_LIGHT * Math.sqrt(far) + USED * used[i]!
        let sum = 0
        // Not to the end, if it is worse already
        const most = others < least ? (least - others) ** 2 * count : 0
        for (let k = 0; k < count && sum < most; k++)
          sum += (shape[patch + inner + places[k]!]! - wanted[k]!) ** 2
        if (sum < most) [chosen, least] = [patch, Math.sqrt(sum / count) + others]
      }
      const [x, y] = [chosen % width, Math.floor(chosen / width)]
      for (let i = 0; i < patches.length; i++) {
        const across = Math.abs((patches[i]! % width) - x)
        const down = Math.abs(Math.floor(patches[i]! / width) - y)
        used[i]! += Math.max(0, 1 - across / PATCH) * Math.max(0, 1 - down / PATCH)
      }
      return chosen + inner
    }

    /**
     * Which pixel of the wall each pixel shows, in the strip that was made last and where its patches
     * reach over the end. Before the first strip this is the wall as in a mirror, for the choice.
     */
    let shows = new Int32Array(PATCH * along)
    for (let way = 0; way < OVER; way++)
      for (let at = 0; at < along; at++)
        shows[(STRIP + way) * along + at] = edge + at * next - way * out

    /** Lays the patches of the next strip. `goals` is the light in its middle. */
    function lay(goals: Float32Array, first: boolean): void {
      const before = shows
      shows = new Int32Array(PATCH * along)
      shows.set(before.subarray(STRIP * along))
      for (let i = 0; i < used.length; i++) used[i]! *= FORGETS
      for (let start = 0; start < along; start += STRIP) {
        const long = Math.min(PATCH, along - start)
        const neighbour = (way: number, at: number) => shape[shows[way * along + start + at]!]!
        let count = 0
        for (let way = 0; way < PATCH; way += 2)
          for (let at = 0; at < (way < OVER ? long : start && OVER); at += 2) {
            places[count] = way * out + at * next
            wanted[count++] = neighbour(way, at)
          }
        const from = choose(goals, 4 * Math.min(along - 1, start + PATCH / 2), count)
        const error = (way: number, at: number) =>
          (neighbour(way, at) - shape[from + way * out + at * next]!) ** 2
        const inner = first ? undefined : cut(long, error)
        const upper = start ? cut(PATCH, (at, way) => error(way, at)) : undefined
        for (let way = 0; way < PATCH; way++)
          for (let at = upper?.[way] ?? 0; at < long; at++)
            if (!inner || way >= inner[at]!)
              shows[way * along + start + at] = from + way * out + at * next
      }
    }

    /** What the first strip lacks along the edge of the picture that is shown. */
    function lack(from: Int32Array, shown: Picture): Float32Array {
      const there = outside(0)
      const more = new Float32Array(4 * along)
      for (let at = 0; at < along; at++) {
        for (let k = 0; k < JOINT; k++) {
          const outer = from[k * along + at]!
          const strong = there[4 * at + 3]! / (light[4 * outer + 3]! || 1)
          for (let c = 0; c < 3; c++) {
            const stone = strong * (palette[4 * pixels[outer]! + c]! - light[4 * outer + c]!)
            const inner = palette[4 * shown.pixels[edge + at * next - k * out]! + c]!
            more[4 * at + c]! += (inner - stone - there[4 * at + c]!) / JOINT
          }
        }
        for (let k = 0; k < 2 * CELL; k++) {
          const inner = edge + at * next - k * out
          more[4 * at + 3]! +=
            (rough(shown.pixels, inner, -out) - rough(pixels, inner, -out)) / (2 * CELL)
        }
      }
      blur(more, 0, along, 4, SOFT, -1)
      return more
    }

    /** A strip whose pixels come `from` these of the wall. */
    function painted(strip: number, from: Int32Array, more?: Float32Array): Picture {
      const [wide, high] = upright ? [STRIP, along] : [along, STRIP]
      const result = new Int16Array(STRIP * along)
      // What was rounded away and comes to this row and to the next, which begin one place earlier
      let errors = new Float32Array(4 * along + 8)
      let later = new Float32Array(4 * along + 8)
      const goal = new Float32Array(3)
      for (let way = 0; way < STRIP; way++) {
        const there = outside(strip * STRIP + way + 0.5)
        const fade = Math.exp(-way / FADES)
        const aside = back ? STRIP - 1 - way : way
        // There and back again
        const on = way & 1 ? -1 : 1
        for (let at = way & 1 ? along - 1 : 0; at >= 0 && at < along; at += on) {
          const pixel = from[way * along + at]!
          const old = 4 * pixel
          // Never stronger for the picture that is shown, because its drawings look like grain
          const less = more ? Math.min(fade * more[4 * at + 3]!, 0) : 0
          const strong = Math.max(there[4 * at + 3]! + less, 0) / (light[old + 3]! || 1)
          for (let c = 0; c < 3; c++) {
            const to = 4 * at + c
            const stone = strong * (palette[4 * pixels[pixel]! + c]! - light[old + c]!)
            const extra = more ? fade * more[to]! : 0
            goal[c] = Math.max(stone + there[to]! + extra + errors[to + 4]!, 0)
          }
          const number = nearest(goal[0]!, goal[1]!, goal[2]!)
          result[upright ? at * wide + aside : aside * wide + at] = number
          for (let c = 0; c < 3; c++) {
            const lost = ((c === 2 ? BLUE_LOST : 1) * (goal[c]! - palette[4 * number + c]!)) / 16
            const to = 4 * at + 4 + c
            errors[to + 4 * on]! += 7 * lost
            later[to - 4 * on]! += 3 * lost
            later[to]! += 5 * lost
            later[to + 4 * on]! += lost
          }
        }
        ;[errors, later] = [later, errors.fill(0)]
      }
      return { width: wide, height: high, pixels: result }
    }

    lay(outside(STRIP / 2), true)
    const first = shows
    // Only the first strip depends on the wall that is shown
    const firsts = new Map<Picture, Picture>()
    const others: Picture[] = []
    return (strip, shown) => {
      if (!strip) {
        let one = firsts.get(shown)
        if (!one) firsts.set(shown, (one = painted(0, first, lack(first, shown))))
        return one
      }
      while (others.length < strip) {
        const number = others.length + 1
        lay(outside((number + 0.5) * STRIP), false)
        others.push(painted(number, shows))
      }
      return others[strip - 1]!
    }
  }

  const sides = new Map<Side, ReturnType<typeof beyond>>()
  return (side, strip, shown = wall) => {
    let one = sides.get(side)
    if (!one) sides.set(side, (one = beyond(side)))
    return one(strip, shown)
  }
}
