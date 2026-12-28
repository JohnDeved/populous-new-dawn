/**
 * The clouds: single heaps over the map, in three levels. They lie around the ball of the land and drift around
 * the world. Two pictures made by code hold them: how high the heaps rise at each place, and the billows of
 * their sides. The sky has none of its own. A place counts in camera units.
 */
import {
  float,
  Fn,
  If,
  property,
  select,
  smoothstep,
  texture,
  texture3D,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import {
  Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  type Node,
  RedFormat,
  RGBAFormat,
  RepeatWrapping,
  Vector2,
  Vector3,
} from 'three/webgpu'
import type { Air } from './moods.ts'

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
/** Heights that no cloud reaches over or under: the lowest, between the levels, and the highest. */
export const BOUNDS = [1500, 2520, 4100, 7300] as const
/** The thickness that the numbers for light count from. */
export const LARGE = 2700
/**
 * A shadow lies so far beside its cloud, for each unit of height: this part of what the light would do, from and up
 * to. So it is near enough to be known as that of its cloud, and still gets longer in the evening as all others do.
 */
const ASIDE = { part: 0.35, from: 0.21, to: 0.7 }
/** The billows repeat after so many units, which fit into the map: large ones, and those of the edges. */
const [BILLOW, FINE] = [2048, 512]
/** So much both take away from the thickness, and the fine ones from far out, where they are only crumbs. */
export const [ROUGH, SMOOTH] = [[0.42, 0.16], 0.03] as const
/** Units that their billows rise in a second. */
const RISE = 10

/** Once around the map. A cloud that goes away on one side comes back on the other. */
export const SPAN = 32768
/** Texels along each side of both pictures. */
const [HEAPS, SIDE] = [512, 64]
/** From this part of the thickness on tops get rounder. None is higher than 1. */
const ROUNDER = 0.7
/** A heap is known until so far below its foot, in parts of the thickness. */
const DEEPEST = -4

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

const around = (place: number, all: number) => place - all * Math.floor(place / all)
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
/** Both pictures, painted once. They take a moment, and never change. */
let painted: { heaps: Uint16Array<ArrayBuffer>; billows: Uint8Array<ArrayBuffer> } | undefined

/** One level as a shader has it. */
export interface Level {
  foot: Node<'float'>
  thick: Node<'float'>
  /** See `LEVELS`. */
  room: Node<'float'>
  /** `Clouds.at`. */
  at: Node<'vec3'>
  /** Its number in the picture of the heaps. */
  mask: Node<'vec3'>
}

/** Which number of a texel belongs to each level. */
const MASKS = [vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1)]

export class Clouds {
  private readonly heaps: DataTexture
  private readonly billows: Data3DTexture
  private readonly air: Air
  /** For each level the camera in it, and how far the billows have risen. */
  readonly at = LEVELS.map(() => uniform(new Vector3()))
  /**
   * All heights are so much smaller far out, or the clouds would be rings around the small ball of the world. Only
   * `Sight` and `sunlit` know that: a place counts as if it were 1.
   */
  readonly size = uniform(1)
  /** So much the fine billows take away now. */
  readonly fine = uniform(ROUGH[1])
  /** How far the wind has taken each, and the billows. */
  private readonly wind = new Float64Array(2 * LEVELS.length)
  private risen = 0

  constructor(air: Air) {
    this.air = air
    painted ??= {
      heaps: Uint16Array.from(paintHeaps(), DataUtils.toHalfFloat),
      billows: paintBillows(),
    }
    this.heaps = new DataTexture(painted.heaps, HEAPS, HEAPS, RGBAFormat, HalfFloatType)
    this.billows = new Data3DTexture(painted.billows, SIDE, SIDE, SIDE)
    this.billows.format = RedFormat
    this.billows.wrapR = RepeatWrapping
    for (const picture of [this.heaps, this.billows]) {
      picture.wrapS = picture.wrapT = RepeatWrapping
      picture.magFilter = picture.minFilter = LinearFilter
      picture.unpackAlignment = 1
      picture.needsUpdate = true
    }
  }

  dispose(): void {
    this.heaps.dispose()
    this.billows.dispose()
  }

  /** Other clouds stand over each mission at first. */
  mission(seed: number): void {
    const random = dice(seed)
    for (let i = 0; i < this.wind.length; i++) this.wind[i] = SPAN * random()
  }

  /** `camera` is in units of the map. */
  look(camera: Vector2, dt: number): void {
    const { wind, at } = this
    this.risen = around(this.risen + RISE * dt, BILLOW)
    LEVELS.forEach(({ wind: [east, south] }, i) => {
      const x = (wind[2 * i] = around(wind[2 * i]! + east * dt, SPAN))
      const y = (wind[2 * i + 1] = around(wind[2 * i + 1]! + south * dt, SPAN))
      at[i]!.value.set(around(camera.x / 2 - x, SPAN), this.risen, around(camera.y / 2 - y, SPAN))
    })
  }

  /** After `inside`, in the same shader: the same without its billows, and how high it is: 0 at the feet, 1 at the highest top. */
  readonly hull = property('float')
  readonly up = property('float')

  /** The level at a height. */
  levelAt(height: Node<'float'>): Level {
    const [isLow, isMiddle] = [height.lessThan(BOUNDS[1]), height.lessThan(BOUNDS[2])]
    const number = (of: (level: (typeof LEVELS)[number]) => number) => {
      const [low, middle, high] = LEVELS.map(of) as [number, number, number]
      return select(isLow, low, select(isMiddle, middle, high)).toVar() as Node<'float'>
    }
    const [low, middle, high] = [0, 1, 2].map(i => vec3(this.at[i]!)) as Node<'vec3'>[] as [
      Node<'vec3'>,
      Node<'vec3'>,
      Node<'vec3'>,
    ]
    return {
      foot: number(({ foot }) => foot),
      thick: number(({ thick }) => thick),
      room: number(({ room }) => room),
      at: select(isLow, low, select(isMiddle, middle, high)).toVar(),
      mask: select(isLow, MASKS[0]!, select(isMiddle, MASKS[1]!, MASKS[2]!)).toVar(),
    }
  }

  /** How high the clouds of a level rise at a place on the map, given from the camera, and how much higher they stand. */
  private heap(place: Node<'vec2'>, { at, mask }: Pick<Level, 'at' | 'mask'>): Node<'vec2'> {
    const seen = texture(this.heaps, place.add(at.xz).div(SPAN)).level(float(0)).toVar()
    // Where the sky is closed they are all larger
    const high = seen.rgb
      .dot(mask)
      .add(this.air.cover.x)
      // The highest go where one layer comes in their place
      .sub(this.air.overcast.mul(mask.z).mul(2))
      .toVar()
    // The highest tops get rounder in place of reaching out of their level: that would saw them off
    const top = high.sub(ROUNDER).max(0).toVar()
    return vec2(high.sub(top).add(top.div(top.div(1 - ROUNDER).add(1))), seen.a)
  }

  /** What the billows take away at a place in their picture, 0 to 1. */
  billow(place: Node<'vec3'>): Node<'float'> {
    return texture3D(this.billows, place).level(float(0)).r.oneMinus()
  }

  /** `inside` as if there were no billows. One read. */
  smooth(place: Node<'vec3'>, level: Level): Node<'float'> {
    const heap = this.heap(place.xz, level).toVar()
    const { up } = this
    up.assign(place.y.sub(level.foot).sub(heap.y).div(level.thick))
    // The foot is flat, with a round edge
    return heap.x.sub(up).sub(up.mul(-9).add(1).max(0).mul(0.3))
  }

  /**
   * How far inside of a cloud a place is, given from the camera: above 0 inside, below outside, in parts of
   * the thickness. `isFine`: with the small billows of the edge.
   */
  inside(place: Node<'vec3'>, level: Level, isFine: boolean): Node<'float'> {
    const { at } = level
    const all = this.smooth(place, level).toVar()
    this.hull.assign(all)
    // Billows only take away. So outside they are not looked up
    If(all.greaterThan(0), () => {
      const billow = place.add(vec3(at.x, at.y.negate(), at.z)).toVar()
      all.subAssign(this.billow(billow.div(BILLOW)).mul(ROUGH[0]))
      if (!isFine) return
      If(
        all.greaterThan(0),
        () => void all.subAssign(this.billow(billow.zxy.div(FINE)).mul(this.fine))
      )
    })
    return all
  }

  /** How bright a closed layer is at a place on the map, given from the camera: long soft streaks, 0 to 1. */
  streaks(place: Node<'vec2'>): Node<'float'> {
    // Each fits into the map a whole number of times
    const at = place.add(this.at[2]!.xz).div(SPAN).toVar()
    const wide = this.billow(vec3(at.x.mul(3), 0.1, at.y.mul(7))).toVar()
    const bent = at.y.add(wide.mul(0.02)).toVar()
    const fine = this.billow(vec3(at.x.mul(6), 0.4, bent.mul(15)))
    const finest = this.billow(vec3(at.x.mul(14), 0.7, bent.mul(33)))
    return smoothstep(0.1, 0.9, wide.mul(0.58).add(fine.mul(0.3)).add(finest.mul(0.12)))
  }

  /** So much light comes past the clouds of a level at a place on the map, given from the camera. */
  open(place: Node<'vec2'>, level: number): Node<'float'> {
    const at = vec3(this.at[level]!).toVar()
    const { foot, thick } = LEVELS[level]!
    const heap = this.heap(place, { at, mask: MASKS[level]! }).x.toVar()
    // Its billows part the light
    If(heap.greaterThan(0), () => {
      const inside = vec3(place.x, foot + thick * 0.15, place.y)
      const billow = this.billow(inside.add(vec3(at.x, at.y.negate(), at.z)).div(BILLOW))
      heap.subAssign(billow.mul(ROUGH[0]))
    })
    return smoothstep(-0.05, 0.12, heap).oneMinus()
  }

  /** So much of the sun comes through the clouds to a place on the land, given from the camera. */
  readonly sunlit = Fn(([place]: [Node<'vec2'>]) => {
    const { toSun, cover } = this.air
    const flat = toSun.xz.length().max(0.001).toVar()
    const slant = flat.div(toSun.y).mul(ASIDE.part).clamp(ASIDE.from, ASIDE.to)
    const way = toSun.xz.div(flat).mul(this.size.mul(slant)).toVar()
    const shade = float(0).toVar()
    LEVELS.forEach(({ foot, thick }, i) => {
      const at = this.at[i]!
      const over = vec3(way.x, 1, way.y)
        .mul(foot + thick * 0.1)
        .add(vec3(place.x, 0, place.y))
        .toVar()
      const billow = this.billow(over.add(vec3(at.x, at.y.negate(), at.z)).div(BILLOW))
      // A little smaller than the cloud, so that much of the land stays in the sun
      const heap = this.heap(over.xz, { at: vec3(at), mask: MASKS[i]! }).x.sub(billow.mul(0.2))
      shade.assign(shade.max(smoothstep(0.08, 0.2, heap)))
    })
    return shade.mul(cover.y).oneMinus()
  })
}
