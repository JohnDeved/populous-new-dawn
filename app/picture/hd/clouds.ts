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
  HalfFloatType,
  LinearFilter,
  type Node,
  RedFormat,
  RGBAFormat,
  RepeatWrapping,
  Vector2,
  Vector3,
} from 'three/webgpu'
import { around, DEEPEST, dice, half, HEAPS, LEVELS, SIDE, SPAN } from './heaps.ts'
import type { Air } from './moods.ts'
import type { Pictures } from './pictures-worker.ts'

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

/** From this part of the thickness on tops get rounder. None is higher than 1. */
const ROUNDER = 0.7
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
   * `Sight`, `Rays` and `sunlit` know that: a place counts as if it were 1.
   */
  readonly size = uniform(1)
  /** So much the fine billows take away now. */
  readonly fine = uniform(ROUGH[1])
  /** How far the wind has taken each, and the billows. */
  private readonly wind = new Float64Array(2 * LEVELS.length)
  private risen = 0

  constructor(air: Air) {
    this.air = air
    // None at first
    const none = new Uint16Array(4 * HEAPS * HEAPS).fill(half(DEEPEST))
    this.heaps = new DataTexture(none, HEAPS, HEAPS, RGBAFormat, HalfFloatType)
    this.billows = new Data3DTexture(new Uint8Array(SIDE ** 3), SIDE, SIDE, SIDE)
    this.billows.format = RedFormat
    this.billows.wrapR = RepeatWrapping
    for (const picture of [this.heaps, this.billows]) {
      picture.wrapS = picture.wrapT = RepeatWrapping
      picture.magFilter = picture.minFilter = LinearFilter
      picture.unpackAlignment = 1
      picture.needsUpdate = true
    }
  }

  fill({ heaps, billows }: Pictures): void {
    this.heaps.image.data = heaps
    this.billows.image.data = billows
    this.heaps.needsUpdate = this.billows.needsUpdate = true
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
