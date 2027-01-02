/**
 * Two pictures of the clouds, painted by code: how high their heaps rise, and the billows of their sides. Without the
 * card, so that another thread can do it. See clouds.ts.
 */

/**
 * The levels, from low to high. `foot`: how high the undersides are over the flat map, give or take `VARIES`.
 * `thick`: how high the largest clouds are. It is the same always: a cloud is a body in the world, which only
 * drifts. `count`: clouds around the map, `wide`: their smallest and largest radius; a cell of the map is 256
 * wide. `wind`: units that they drift in a second, east and south on the map. `room`: the next cloud is at least
 * so far away, in units, where `Clouds.inside` is about -2: small heaps end sooner than large ones.
 */
export const LEVELS = [
  { foot: 1700, thick: 600, count: 210, wide: [420, 1600], wind: [88, 22], room: 480 },
  { foot: 2750, thick: 1150, count: 55, wide: [650, 1700], wind: [62, 50], room: 740 },
  { foot: 4400, thick: 2700, count: 78, wide: [750, 2900], wind: [40, 34], room: 860 },
] as const
export const VARIES = 200
/** Once around the map. A cloud that goes away on one side comes back on the other. */
export const SPAN = 32768
/** Texels along each side of both pictures. */
export const [HEAPS, SIDE] = [512, 64]
/** A heap is known until so far below its foot, in parts of the thickness. */
export const DEEPEST = -4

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

export const around = (place: number, all: number) => place - all * Math.floor(place / all)
/** The short way around the map. */
const short = (way: number) => way - SPAN * Math.round(way / SPAN)

/**
 * How high the clouds rise over their foot at each place, 1 for the whole thickness: a number for each level,
 * and how much higher all of them stand there. Each cloud is some domes that stand in each other, the highest in
 * the middle. Beside them the numbers go on below 0. All repeats.
 */
export function paintHeaps(): Float32Array {
  const heaps = new Float32Array(4 * HEAPS * HEAPS).fill(DEEPEST)
  LEVELS.forEach((level, i) => paintLevel(heaps, i, level))
  for (let i = 0; i < HEAPS * HEAPS; i++) {
    const [x, y] = [i % HEAPS, Math.floor(i / HEAPS)].map(at => ((at + 0.5) / HEAPS) * 2 * Math.PI)
    heaps[4 * i + 3] = VARIES * Math.sin(5 * x!) * Math.sin(4 * y! + 1)
  }
  return heaps
}

function paintLevel(
  heaps: Float32Array,
  level: number,
  { count, wide: [smallest, largest] }: (typeof LEVELS)[number]
): void {
  const random = dice(5 + level)
  const texel = SPAN / HEAPS
  const dome = (x: number, y: number, size: number, high: number) => {
    // As far as it is known
    const reach = Math.ceil((size * Math.sqrt(1 - DEEPEST / high)) / texel)
    const [column, row] = [Math.round(x / texel), Math.round(y / texel)]
    for (let b = row - reach; b <= row + reach; b++) {
      for (let a = column - reach; a <= column + reach; a++) {
        const far = ((a + 0.5) * texel - x) ** 2 + ((b + 0.5) * texel - y) ** 2
        const at = 4 * (around(b, HEAPS) * HEAPS + around(a, HEAPS)) + level
        heaps[at] = Math.max(heaps[at]!, high * (1 - far / size ** 2))
      }
    }
  }
  const clouds: [x: number, y: number, size: number][] = []
  for (let tries = 0; tries < 5000 && clouds.length < count; tries++) {
    const [x, y] = [SPAN * random(), SPAN * random()]
    // Many small ones, few large ones
    const size = smallest + (largest - smallest) * random() ** 1.7
    const isFree = clouds.every(
      ([otherX, otherY, other]) =>
        Math.hypot(short(x - otherX), short(y - otherY)) > size + other + 60
    )
    if (!isFree) continue
    clouds.push([x, y, size])
    const [turn, long] = [Math.PI * random(), 0.55 + 0.35 * random()]
    const tall = 0.45 + (0.55 * size) / largest
    for (let i = 0; i < 12; i++) {
      const [angle, out] = [2 * Math.PI * random(), i ? Math.sqrt(random()) : 0]
      const [along, beside] = [Math.cos(angle) * out * 0.68, Math.sin(angle) * out * 0.68 * long]
      dome(
        x + size * (along * Math.cos(turn) - beside * Math.sin(turn)),
        y + size * (along * Math.sin(turn) + beside * Math.cos(turn)),
        size * (0.62 - 0.25 * out) * (0.8 + 0.4 * random()),
        tall * (1 - 0.6 * out ** 2) * (0.75 + 0.35 * random())
      )
    }
  }
}

/** By their rank, from 0 to 255, evenly many of each. */
function ranked(values: Float32Array): Uint8Array<ArrayBuffer> {
  const sorted = values.toSorted()
  const steps = Float32Array.from(
    { length: 255 },
    (_, i) => sorted[((i + 1) * values.length) >> 8]!
  )
  return Uint8Array.from(values, value => {
    let [low, high] = [0, 255]
    while (low < high) {
      const middle = (low + high) >> 1
      if (steps[middle]! <= value) low = middle + 1
      else high = middle
    }
    return low
  })
}
/** Balls of three sizes that touch each other, and repeat at all sides. */
export function paintBillows(): Uint8Array<ArrayBuffer> {
  const random = dice(5)
  const sum = new Float32Array(SIDE ** 3)
  for (const [cells, strength] of [
    [4, 1],
    [8, 0.5],
    [16, 0.22],
  ] as const) {
    const balls = Float32Array.from({ length: 3 * cells ** 3 }, random)
    const size = SIDE / cells
    /** Nearest ball of each texel, squared, in cells. */
    const near = new Float32Array(sum.length).fill(9)
    for (let ball = 0; ball < cells ** 3; ball++) {
      const place = [ball % cells, Math.floor(ball / cells) % cells, Math.floor(ball / cells ** 2)]
      const middle = place.map((cell, i) => (cell + balls[3 * ball + i]!) * size - 0.5)
      const [fromX, fromY, fromZ] = middle.map(one => Math.ceil(one - 1.25 * size)) as [
        number,
        number,
        number,
      ]
      const all = Math.floor(2.5 * size)
      for (let z = fromZ; z <= fromZ + all; z++) {
        for (let y = fromY; y <= fromY + all; y++) {
          const beside = (z - middle[2]!) ** 2 + (y - middle[1]!) ** 2
          const row = ((z & (SIDE - 1)) * SIDE + (y & (SIDE - 1))) * SIDE
          for (let x = fromX; x <= fromX + all; x++) {
            const at = row + (x & (SIDE - 1))
            near[at] = Math.min(near[at]!, (beside + (x - middle[0]!) ** 2) / size ** 2)
          }
        }
      }
    }
    for (let i = 0; i < sum.length; i++) sum[i]! -= strength * Math.sqrt(near[i]!)
  }
  return ranked(sum)
}

const number = new Float32Array(1)
const bits = new Uint32Array(number.buffer)
/** A number as the card has it in 16 bits. What is next to nothing is 0. */
export function half(value: number): number {
  number[0] = value
  const all = bits[0]!
  const size = ((all >>> 23) & 255) - 112
  return size > 0 ? ((all >>> 16) & 0x8000) | (size << 10) | ((all >>> 13) & 1023) : 0
}
