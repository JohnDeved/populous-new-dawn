/**
 * Small repeating pictures of the ground, made by code once: ripples of sand, layers of rock, soil, and the
 * crust of lava. A texel is one of the painted land. It holds the slope to the right and down, the height,
 * and one more number. The last picture is chance: how a texel of sand lies that glitters.
 */

/** Texels along each side, and the pictures in their order. */
export const SIDE = 256
export const [SAND, ROCK, SOIL, CRUST, CHANCE] = [0, 1, 2, 3, 4]
export const PICTURES = 5
/** The slopes go up to this. */
export const STEEPEST = 1.5
const TEXELS = SIDE * SIDE
const ROUND = 2 * Math.PI

/** The same row of numbers each time, 0 to 1. */
function dice(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
}

/** Soft hills and hollows, -1 to 1: so many of them along each side. */
function hills(count: number, seed: number): Float32Array {
  const throwDice = dice(seed)
  const grid = Float32Array.from({ length: count * count }, () => 2 * throwDice() - 1)
  const out = new Float32Array(TEXELS)
  for (let i = 0; i < TEXELS; i++) {
    const x = ((i % SIDE) * count) / SIDE
    const y = (Math.floor(i / SIDE) * count) / SIDE
    const [left, top] = [Math.floor(x), Math.floor(y)]
    const [right, low] = [(left + 1) % count, (top + 1) % count]
    const [u, v] = [ramp(0, 1, x - left), ramp(0, 1, y - top)]
    const above = grid[top * count + left]! * (1 - u) + grid[top * count + right]! * u
    const below = grid[low * count + left]! * (1 - u) + grid[low * count + right]! * u
    out[i] = above * (1 - v) + below * v
  }
  return out
}

/** Several of them on top of each other, each twice as fine and half as high as the one before. */
function rough(count: number, seed: number, steps: number): Float32Array {
  const out = new Float32Array(TEXELS)
  for (let step = 0; step < steps; step++) {
    const one = hills(count << step, seed + step)
    for (let i = 0; i < TEXELS; i++) out[i]! += one[i]! / 2 ** step
  }
  return out
}

/** Within the picture again. */
const around = (at: number) => (at + SIDE) % SIDE

const ramp = (from: number, to: number, value: number) => {
  const part = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return part * part * (3 - 2 * part)
}

interface Relief {
  height: Float32Array
  /** The fourth number of a texel, -1 to 1. */
  more: Float32Array
}

/**
 * Ripples as the wind makes them, with calm places between them. Many waves of nearly one length and
 * direction together have a crest that wanders, splits and ends. Only that crest counts, not how high the
 * waves are.
 */
function sand(): Relief {
  const throwDice = dice(11)
  const waves = Array.from({ length: 20 }, () => {
    const angle = 0.5 + (throwDice() - 0.5) * 0.6
    const count = 21 * (1 + (throwDice() - 0.5) * 0.35)
    return {
      across: Math.round(count * Math.cos(angle)),
      down: Math.round(count * Math.sin(angle)),
      from: throwDice() * ROUND,
    }
  })
  const height = new Float32Array(TEXELS)
  const more = new Float32Array(TEXELS)
  const calm = rough(9, 12, 2)
  for (let i = 0; i < TEXELS; i++) {
    let [one, two] = [0, 0]
    for (const { across, down, from } of waves) {
      const at = (ROUND * (across * (i % SIDE) + down * Math.floor(i / SIDE))) / SIDE + from
      one += Math.sin(at)
      two += Math.cos(at)
    }
    const strong = Math.min(Math.hypot(one, two) / 2.5, 1)
    height[i] = Math.sin(Math.atan2(one, two)) * strong * ramp(-0.5, 0.4, calm[i]!)
    more[i] = 2 * throwDice() - 1
  }
  return { height, more }
}

/**
 * Layers of stone, thick and thin ones, that stick out more or less. Some thick ones have a joint from top to
 * bottom. The fourth number is dark in the cracks and has a tone for each layer.
 */
function rock(): Relief {
  const throwDice = dice(23)
  const thick = Array.from({ length: 22 }, (_, i) => (i % 2 ? 0.4 : 1) * (0.7 + 0.6 * throwDice()))
  const whole = thick.reduce((one, two) => one + two)
  const [bent, pushed, uneven] = [rough(7, 22, 2), rough(12, 25, 2), rough(30, 28, 2)]
  /** For each height in the picture: its layer, and how far it is from its upper and lower edge. */
  const layers: { far: number; tone: number; joints: number[]; up: number; down: number }[] = []
  let from = 0
  for (const one of thick) {
    const to = from + (one / whole) * SIDE
    const [far, tone] = [throwDice(), throwDice()]
    const joints = one > 0.8 ? [throwDice() * SIDE, throwDice() * SIDE] : []
    for (let y = Math.ceil(from); y < to; y++) {
      layers.push({ far, tone, joints, up: y - from, down: to - y })
    }
    from = to
  }
  const height = new Float32Array(TEXELS)
  const more = new Float32Array(TEXELS)
  for (let i = 0; i < TEXELS; i++) {
    const { far, tone, joints, up, down } =
      layers[around(Math.round(Math.floor(i / SIDE) + 5 * bent[i]!))]!
    const x = around((i % SIDE) + 3 * pushed[i]!)
    const isOpen = up < 1 || joints.some(joint => Math.abs(x - joint) < 0.6)
    // The face leans, so that its upper edge catches the light
    height[i] = isOpen ? -0.6 : 0.5 * far + 0.5 * (up / (up + down)) + 0.25 * uneven[i]! - 0.3
    more[i] = isOpen ? -0.8 : 0.7 * (tone - 0.5) + 0.25 * uneven[i]!
  }
  return { height, more }
}

/** Finds how far the nearest and the second nearest of points are that lie about evenly, in texels. */
function points(count: number, seed: number) {
  const throwDice = dice(seed)
  const size = SIDE / count
  const places = Float32Array.from({ length: 3 * count * count }, throwDice)
  return (x: number, y: number) => {
    const [column, row] = [Math.floor(x / size), Math.floor(y / size)]
    let [first, second, which] = [Infinity, Infinity, 0]
    for (let k = 0; k < 9; k++) {
      const [a, b] = [column + (k % 3) - 1, row + Math.floor(k / 3) - 1]
      const at = 3 * (((b + count) % count) * count + ((a + count) % count))
      const far = Math.hypot((a + places[at]!) * size - x, (b + places[at + 1]!) * size - y)
      if (far < first) [second, first, which] = [first, far, places[at + 2]!]
      else if (far < second) second = far
    }
    return { first, second, which }
  }
}

/** Soil: clods, and some small stones in it. The fourth number is the colour. */
function soil(): Relief {
  const clods = rough(20, 41, 3)
  const near = points(40, 49)
  const height = new Float32Array(TEXELS)
  const more = new Float32Array(TEXELS)
  for (let i = 0; i < TEXELS; i++) {
    const { first, which } = near((i % SIDE) + 0.5, Math.floor(i / SIDE) + 0.5)
    // Only some of the points are stones
    const isStone = which < 0.2 && first < 0.8 + 5 * which
    height[i] = isStone ? 0.7 : 0.4 * clods[i]!
    more[i] = isStone ? 3 * which : 0.4 * clods[i]!
  }
  return { height, more }
}

/** Plates of a crust. The fourth number is -1 in the cracks and grows toward the middle of a plate. */
function crust(): Relief {
  const near = points(17, 76)
  const uneven = rough(40, 71, 2)
  const height = new Float32Array(TEXELS)
  const more = new Float32Array(TEXELS)
  for (let i = 0; i < TEXELS; i++) {
    const { first, second, which } = near((i % SIDE) + 0.5, Math.floor(i / SIDE) + 0.5)
    const far = (second - first) / 10 + 0.08 * uneven[i]!
    const isOpen = second - first < 1.3
    height[i] = isOpen ? -0.6 : 0.3 + 0.4 * which + 0.2 * uneven[i]!
    more[i] = isOpen ? -1 : Math.min(far, 1) * 2 - 1
  }
  return { height, more }
}

/** Most grains lie flat, some stand on edge. Two numbers for the side, and one for how bright it is. */
function chance(out: Uint8Array): void {
  const throwDice = dice(91)
  const bell = () => Math.sqrt(-2 * Math.log(1 - throwDice())) * Math.cos(ROUND * throwDice())
  for (let i = 0; i < TEXELS; i++) {
    out[4 * i] = byteOf(bell() * 0.2)
    out[4 * i + 1] = byteOf(bell() * 0.2)
    out[4 * i + 2] = 255 * (0.2 + 0.8 * throwDice() ** 2)
  }
}

/** All pictures, one after the other. */
export function paintDetails(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(4 * TEXELS * PICTURES)
  /** How much higher than drawn each relief is, in texels. */
  const reliefs: [relief: Relief, steep: number][] = [
    [sand(), 1],
    [rock(), 1.6],
    [soil(), 1.2],
    [crust(), 1.6],
  ]
  reliefs.forEach(([{ height, more }, steep], picture) => {
    const start = 4 * TEXELS * picture
    for (let i = 0; i < TEXELS; i++) {
      const [x, y] = [i % SIDE, i - (i % SIDE)]
      const right = height[y + around(x + 1)]! - height[y + around(x - 1)]!
      const below = height[(i + SIDE) % TEXELS]! - height[(i + TEXELS - SIDE) % TEXELS]!
      const at = start + 4 * i
      out[at] = byteOf((right * steep) / 2 / STEEPEST)
      out[at + 1] = byteOf((below * steep) / 2 / STEEPEST)
      out[at + 2] = byteOf(height[i]!)
      out[at + 3] = byteOf(more[i]!)
    }
  })
  chance(out.subarray(4 * TEXELS * CHANCE))
  return out
}

/** -1 to 1 as a byte around 128. */
export const byteOf = (value: number) => 128 + Math.round(127 * Math.min(Math.max(value, -1), 1))
