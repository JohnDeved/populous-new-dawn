/** Pictures of clouds, made by code: heaps as they stand over the horizon, and high ones from below. */

/** The heaps: a band all around, near ones in the lower rows, far ones above them. */
export const HEAPS = { width: 1024, near: 176, far: 72 }
const HEIGHT = HEAPS.near + HEAPS.far
/** Sides of the picture of the high clouds. */
export const HIGH = 256

/** Clouds with their foot above this row float, and it is not flat. */
const FLOATS = 10

/** The same row of numbers each time, 0 to 1. */
export function dice(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
}

/**
 * Heaps of balls with a flat foot. A texel says which way it faces, as red, green and blue from -1 to 1:
 * right, up and toward us. So the sun can light them from anywhere. Opacity 0 is sky; in a cloud it
 * says how high above its foot a texel is, so that undersides are dark. Each `seed` gives other clouds.
 */
export function paintHeaps(seed: number): Uint8Array<ArrayBuffer> {
  const { width, near } = HEAPS
  const data = new Uint8Array(width * HEIGHT * 4)
  const depth = new Float32Array(width * HEIGHT)
  const random = dice(seed)
  /** Rows that the foot of the present cloud is higher, by the column from its left end. */
  const lifts = new Uint8Array(width)
  let left = 0
  /** `foot` and `top` are rows of the whole picture, the ball stands at `x`, `y` in front by `z`. */
  const ball = (x: number, y: number, z: number, size: number, foot: number, top: number) => {
    for (let row = Math.max(Math.floor(y - size), foot); row <= y + size; row++) {
      if (row >= top) break
      for (let column = Math.floor(x - size); column <= x + size; column++) {
        const [right, up] = [(column + 0.5 - x) / size, (row + 0.5 - y) / size]
        // Steps along the edge, as if it were drawn by hand
        const bump = 0.07 * Math.sin(9 * Math.atan2(up, right) + x)
        const rest = 1 + bump - right * right - up * up
        if (rest <= 0) continue
        if (row < foot + lifts[Math.min(Math.max(column - left, 0), width - 1)]!) continue
        const at = row * width + (((column % width) + width) % width)
        const toward = Math.sqrt(Math.min(rest, 1))
        const front = z + toward * size
        if (data[4 * at + 3] && front <= depth[at]!) continue
        depth[at] = front
        const length = Math.hypot(right, up, toward)
        data[4 * at] = 127.5 + (127.5 * right) / length
        data[4 * at + 1] = 127.5 + (127.5 * up) / length
        data[4 * at + 2] = 127.5 + (127.5 * toward) / length
        data[4 * at + 3] = Math.min(60 + (195 * (row - foot)) / Math.max(size * 2.2, 1), 255)
      }
    }
  }
  const heap = (x: number, foot: number, wide: number, high: number, top: number) => {
    left = Math.floor(x - wide * 1.3)
    const [slow, start] = [0.09 + 0.06 * random(), 7 * random()]
    for (let i = 0; i < lifts.length; i++) {
      const aside = Math.abs((left + i - x) / (wide * 1.1))
      const waves = 1.5 + Math.sin(i * slow + start) + 0.8 * Math.sin(i * slow * 2.7 + 2 * start)
      const rises = Math.min(aside ** 4 * high * 0.45, 60)
      lifts[i] = foot > FLOATS && foot < near ? Math.max(1.4 * waves + rises, 0) : 0
    }
    // A few large balls make its shape, many small ones its edge
    const balls = Math.round(10 + wide / 5)
    for (let i = 0; i < balls; i++) {
      const aside = (random() + random() + random()) / 1.5 - 1
      const most = high * (1 - Math.abs(aside) ** 1.6)
      const size = Math.max((0.2 + 0.24 * random()) * most, 2.5)
      const up = Math.max(most - size, 0) * random() ** 0.7
      ball(x + aside * wide, foot + up, random() * 6, size, foot, top)
      for (let k = 0; k < 7; k++) {
        const angle = Math.PI * (0.05 + 0.9 * random())
        const small = size * (0.22 + 0.24 * random())
        ball(
          x + aside * wide + Math.cos(angle) * size * 0.9,
          foot + up + Math.sin(angle) * size * 0.9,
          random() * 6,
          small,
          foot,
          top
        )
      }
    }
  }
  // Large and small ones in turn, with room between them
  for (let x = 0, i = 0; x < width - 40; i++) {
    const large = i % 3 === 0
    const wide = large ? 62 + 34 * random() : 22 + 26 * random()
    const high = large ? 62 + 40 * random() : 18 + 20 * random()
    heap(x + wide, Math.round(6 + (large ? 6 : 34) * random()), wide, high, near)
    x += 2 * wide + 24 + 60 * random()
  }
  for (let x = 0; x < width;) {
    const wide = 16 + 34 * random()
    heap(x + wide, near + 2, wide, 9 + 26 * random(), HEIGHT)
    x += wide * (1.1 + 1.1 * random())
  }
  return data
}

const eased = (part: number) => part * part * (3 - 2 * part)

/** Soft patches that repeat at the edges, as numbers from 0 to 255, evenly many of each. */
export function paintHigh(): Uint8Array<ArrayBuffer> {
  const random = dice(3)
  const sum = new Float32Array(HIGH * HIGH)
  for (let cells = 4, strength = 1; cells <= 64; cells *= 2, strength *= 0.55) {
    const grid = Float32Array.from({ length: cells * cells }, random)
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)]!
    for (let i = 0; i < sum.length; i++) {
      const [x, y] = [((i % HIGH) / HIGH) * cells, (Math.floor(i / HIGH) / HIGH) * cells]
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const [u, v] = [eased(x - left), eased(y - top)]
      const above = at(left, top) * (1 - u) + at(left + 1, top) * u
      const below = at(left, top + 1) * (1 - u) + at(left + 1, top + 1) * u
      sum[i]! += strength * (above * (1 - v) + below * v)
    }
  }
  // By their rank: then "half of the sky" is half of the texels
  const order = Uint32Array.from(sum, (_, i) => i).toSorted((a, b) => sum[a]! - sum[b]!)
  const data = new Uint8Array(sum.length)
  order.forEach((at, rank) => (data[at] = (rank * 256) / order.length))
  return data
}
