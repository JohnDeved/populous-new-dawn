/**
 * The clouds: a low layer of single heaps over the map. It bends with the land and drifts around the world.
 * Two pictures made by code hold it: how high the heaps rise at each place, and the billows of their sides.
 * The sky has none of its own. A place counts in camera units.
 */
import { float, Fn, If, property, smoothstep, texture, texture3D, uniform, vec3 } from 'three/tsl'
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
 * How high the undersides are over the flat map, and how thick the largest clouds are. Around the camera the
 * layer is higher by `LIFT`: just above the eye of the normal view, which is at 3960. So clouds float low
 * over the far land, rise as they come, and pass over our heads. None is ever before the land.
 */
export const LIFT = 3450
const [FOOT, THICK] = [850, 640]
/** A cloud comes down between these distances of its middle from the eye, over the flat map. */
export const RISES = [6400, 8800] as const
/** Clouds around the map in all, and their smallest and largest radius. A cell of the map is 256 wide. */
const COUNT = 330
const WIDE = [420, 1350] as const
/** A shadow lies so far beside its cloud, for each unit of height: much steeper than the sun, to be near it. */
const ASIDE = 0.25
/** Units that they drift in a second: east and south on the map. */
const [EAST, SOUTH] = [70, 42]
/** The billows repeat after so many units, which fit into the map: large ones, and those of the edges. */
const [BILLOW, FINE] = [2048, 512]
/** Units that their billows rise in a second. */
const RISE = 10

export const [LOW, HIGH] = [FOOT, FOOT + THICK]
/** Once around the map. A cloud that goes away on one side comes back on the other. */
export const SPAN = 32768
/** Texels along each side of both pictures. */
const [HEAPS, SIDE] = [384, 64]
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
 * How high the clouds rise over their foot at each place, 1 for the whole thickness. Each is some domes that
 * stand in each other, the highest in the middle. Beside them the numbers go on below 0. All repeats. After
 * it the way from there to the middle of its cloud, east and south, and a number that is not used.
 */
export function paintHeaps(): Float32Array {
  const random = dice(5)
  const heaps = Float32Array.from({ length: 4 * HEAPS * HEAPS }, (_, i) => (i % 4 ? 0 : DEEPEST))
  const texel = SPAN / HEAPS
  const dome = (of: readonly number[], x: number, y: number, size: number, high: number) => {
    // As far as it is known
    const reach = Math.ceil((size * Math.sqrt(1 - DEEPEST / high)) / texel)
    const [column, row] = [Math.round(x / texel), Math.round(y / texel)]
    for (let b = row - reach; b <= row + reach; b++) {
      for (let a = column - reach; a <= column + reach; a++) {
        const [right, down] = [(a + 0.5) * texel, (b + 0.5) * texel]
        const rises = high * (1 - ((right - x) ** 2 + (down - y) ** 2) / size ** 2)
        const at = 4 * (around(b, HEAPS) * HEAPS + around(a, HEAPS))
        if (rises > heaps[at]!) heaps.set([rises, of[0]! - right, of[1]! - down], at)
      }
    }
  }
  const clouds: [x: number, y: number, size: number][] = []
  for (let tries = 0; tries < 5000 && clouds.length < COUNT; tries++) {
    const [x, y] = [SPAN * random(), SPAN * random()]
    // Many small ones, few large ones
    const size = WIDE[0] + (WIDE[1] - WIDE[0]) * random() ** 1.7
    const isFree = clouds.every(
      ([otherX, otherY, other]) =>
        Math.hypot(short(x - otherX), short(y - otherY)) > size + other + 60
    )
    if (!isFree) continue
    clouds.push([x, y, size])
    const [turn, long] = [Math.PI * random(), 0.55 + 0.35 * random()]
    const tall = 0.45 + (0.55 * size) / WIDE[1]
    for (let i = 0; i < 12; i++) {
      const [angle, out] = [2 * Math.PI * random(), i ? Math.sqrt(random()) : 0]
      const [along, beside] = [Math.cos(angle) * out * 0.68, Math.sin(angle) * out * 0.68 * long]
      dome(
        [x, y],
        x + size * (along * Math.cos(turn) - beside * Math.sin(turn)),
        y + size * (along * Math.sin(turn) + beside * Math.cos(turn)),
        size * (0.62 - 0.25 * out) * (0.8 + 0.4 * random()),
        tall * (1 - 0.6 * out ** 2) * (0.75 + 0.35 * random())
      )
    }
  }
  return heaps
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

export class Clouds {
  private readonly heaps: DataTexture
  private readonly billows: Data3DTexture
  private readonly air: Air
  /** The camera in the layer, and how far the billows have risen. */
  readonly at = uniform(new Vector3())
  /** How much higher the layer is around the camera now, up to `LIFT`. */
  readonly lifted = uniform(LIFT)
  /** The point of the flat map under the eye, from the camera. */
  readonly eye = uniform(new Vector2())
  /** After `inside`, in the same shader: how high in its cloud the place is, 0 at the foot and 1 at the top. */
  readonly up = property('float')
  /** How far the wind has taken them, and the same. */
  private readonly wind = new Float64Array(3)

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
    for (let i = 0; i < 2; i++) this.wind[i] = SPAN * random()
  }

  /** `camera` is in units of the map. */
  look(camera: Vector2, dt: number): void {
    const { wind, at } = this
    wind[0] = around(wind[0]! + EAST * dt, SPAN)
    wind[1] = around(wind[1]! + SOUTH * dt, SPAN)
    wind[2] = around(wind[2]! + RISE * dt, BILLOW)
    at.value.set(
      around(camera.x / 2 - wind[0]!, SPAN),
      wind[2]!,
      around(camera.y / 2 - wind[1]!, SPAN)
    )
  }

  /**
   * How high the clouds rise at a place on the map, given from the camera, and the way from there to the
   * middle of its cloud.
   */
  private heap(place: Node<'vec2'>): Node<'vec3'> {
    const seen = texture(this.heaps, place.add(this.at.xz).div(SPAN)).level(float(0)).toVar()
    // Where the sky is closed they are all larger
    return vec3(seen.r.add(this.air.cover.x), seen.gb)
  }

  /** What the billows take away at a place in their picture, 0 to 1. */
  private billow(place: Node<'vec3'>): Node<'float'> {
    return texture3D(this.billows, place).level(float(0)).r.oneMinus()
  }

  /**
   * How far inside of a cloud a place is, given from the camera: above 0 inside, below outside, in parts of
   * the thickness. `isFine`: with the small billows of the edge.
   */
  inside(place: Node<'vec3'>, isFine: boolean): Node<'float'> {
    const { at, up } = this
    const heap = this.heap(place.xz).toVar()
    // All of a cloud has one height, by the distance of its middle. So it stays whole as it rises
    const far = place.xz.add(heap.yz).sub(this.eye).length()
    const lift = smoothstep(RISES[0], RISES[1], far).oneMinus().mul(this.lifted)
    up.assign(high(place.y.sub(lift)))
    const all = heap.x
      .sub(up)
      // The foot is flat, with a round edge
      .sub(up.mul(-9).add(1).max(0).mul(0.3))
      .toVar()
    // Billows only take away. So outside they are not looked up
    If(all.greaterThan(0), () => {
      const billow = place.add(vec3(at.x, at.y.negate(), at.z)).toVar()
      all.subAssign(this.billow(billow.div(BILLOW)).mul(0.42))
      if (!isFine) return
      If(all.greaterThan(0), () => void all.subAssign(this.billow(billow.zxy.div(FINE)).mul(0.16)))
    })
    return all
  }

  /** So much of the sun comes through the clouds to a place on the land, given from the camera. */
  readonly sunlit = Fn(([place]: [Node<'vec2'>]) => {
    const { toSun, cover } = this.air
    const way = toSun.xz.div(toSun.xz.length().max(0.001)).mul(ASIDE)
    const over = vec3(way.x, 1, way.y)
      .mul(FOOT + LIFT + THICK * 0.25)
      .add(vec3(place.x, 0, place.y))
      .toVar()
    // A little wider than the cloud, so that one of them is nearly always in the picture
    const billow = this.billow(over.add(vec3(this.at.x, this.at.y.negate(), this.at.z)).div(BILLOW))
    const thick = this.heap(over.xz).x.sub(billow.mul(0.2))
    return smoothstep(-0.2, -0.02, thick).mul(cover.y).oneMinus()
  })
}

/** The same as numbers: so much higher a cloud is, by the distance of its middle from the eye. */
export function liftOf(far: number): number {
  const part = Math.min(Math.max((far - RISES[0]) / (RISES[1] - RISES[0]), 0), 1)
  return LIFT * (1 - part * part * (3 - 2 * part))
}

/** A height in the clouds: 0 at their feet, 1 at the highest top. */
export const high = (height: Node<'float'>) => height.sub(LOW).div(THICK)
