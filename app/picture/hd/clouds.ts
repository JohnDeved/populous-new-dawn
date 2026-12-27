/**
 * The clouds: one field of heaps over the map that drifts with the wind. The sky shows it, the land has
 * its shadows, and rays come through its gaps. Two pictures made by code hold it: where heaps stand and
 * how high they grow, and the billows of their sides. A place in it counts in camera units.
 */
import { float, Fn, If, max, texture, texture3D, uniform, vec3 } from 'three/tsl'
import {
  Data3DTexture,
  DataTexture,
  LinearFilter,
  type Node,
  RedFormat,
  RepeatWrapping,
  type Vector2,
  Vector3,
} from 'three/webgpu'
import type { Air } from './moods.ts'

/**
 * The feet of the clouds are so high over the land, and the highest tops. That is over the camera in every
 * view on the ground, so nothing of them is ever between it and the land. See `eyeOf` in flock.ts.
 */
export const [FOOT, TOP] = [6800, 8100]
/** Once around the map, in camera units. A cloud that goes away on one side comes back on the other. */
export const SPAN = 32768
/** The billows repeat after these units, which fit into it: those that make the shape, and small ones. */
const [BILLOW, FINE] = [4096, 1024]
/** Units that the clouds drift in a second, and that their billows rise in them. */
const [EAST, SOUTH, RISE] = [115, 70, 14]
/** Sides of both pictures. */
const [HEAPS, SIDE] = [256, 64]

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

/** By their rank, from 0 to 255: so "a third of the sky" is a third of the texels. */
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

const eased = (part: number) => part * part * (3 - 2 * part)

/** Where heaps stand: soft hills that repeat at the edges. */
export function paintHeaps(): Uint8Array<ArrayBuffer> {
  const random = dice(3)
  const sum = new Float32Array(HEAPS * HEAPS)
  for (let cells = 8, strength = 1; cells <= 32; cells *= 2, strength *= 0.5) {
    const grid = Float32Array.from({ length: cells * cells }, random)
    const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)]!
    for (let i = 0; i < sum.length; i++) {
      const [x, y] = [((i % HEAPS) / HEAPS) * cells, (Math.floor(i / HEAPS) / HEAPS) * cells]
      const [left, top] = [Math.floor(x), Math.floor(y)]
      const [u, v] = [eased(x - left), eased(y - top)]
      const above = at(left, top) * (1 - u) + at(left + 1, top) * u
      const below = at(left, top + 1) * (1 - u) + at(left + 1, top + 1) * u
      sum[i]! += strength * (above * (1 - v) + below * v)
    }
  }
  return ranked(sum)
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
let painted: { heaps: Uint8Array<ArrayBuffer>; billows: Uint8Array<ArrayBuffer> } | undefined

export class Clouds {
  private readonly heaps: DataTexture
  private readonly billows: Data3DTexture
  private readonly air: Air
  /** The camera in the field, and how far the billows have risen. */
  readonly at = uniform(new Vector3())
  /** How far the wind has taken them, and how far the billows have risen. */
  private readonly wind = new Float64Array(3)

  constructor(air: Air) {
    this.air = air
    painted ??= { heaps: paintHeaps(), billows: paintBillows() }
    this.heaps = new DataTexture(painted.heaps, HEAPS, HEAPS, RedFormat)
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
   * How far inside of a cloud a place is: above 0 inside, below outside. `point` is a place in the
   * field, and its height. `fine`: with the small billows of the edge.
   */
  readonly inside = (point: Node<'vec3'>, fine: boolean): Node<'float'> => {
    const { air, at } = this
    const heap = texture(this.heaps, point.xz.div(SPAN)).level(float(0)).r
    const grown = heap.add(air.cover.x).sub(1).mul(4.5).min(1.7)
    const up = high(point.y).toVar()
    const all = grown
      .sub(up.mul(2))
      // The foot is flat, with a round edge
      .sub(up.mul(-10).add(1).max(0).mul(0.8))
      .toVar()
    // Billows only take away. So far outside they are not looked up
    If(all.greaterThan(-0.3), () => {
      // Lower than wide: far around the planet a height and a way along the ground add up in the picture
      const place = point
        .sub(vec3(0, at.y, 0))
        .mul(vec3(1, 2, 1))
        .toVar()
      const read = (one: Node<'vec3'>) => texture3D(this.billows, one).level(float(0)).r
      all.subAssign(read(place.div(BILLOW)).oneMinus().mul(0.95))
      if (!fine) return
      If(all.greaterThan(-0.2), () => {
        all.subAssign(read(place.zxy.div(FINE)).oneMinus().mul(0.26))
      })
    })
    return all
  }

  /** So much of the sun comes through the clouds to a place on the land, given from the camera. */
  readonly sunlit = Fn(([place]: [Node<'vec2'>]) => {
    const { air, at } = this
    const { toSun: to } = air
    const way = to.div(to.y).toVar()
    const ground = vec3(place.x.add(at.x), 0, place.y.add(at.z)).toVar()
    const sum = [0.12, 0.3, 0.5]
      .map(part => this.inside(ground.add(way.mul(FOOT + (TOP - FOOT) * part)), false))
      .map(inside => max(inside.add(0.05), 0))
      .reduce((one, two) => one.add(two))
    return sum.mul(3.5).negate().exp().oneMinus().mul(air.cover.y).oneMinus()
  })
}

/** A height in the clouds: 0 at their feet, 1 at the highest top. */
export const high = (height: Node<'float'>) => height.sub(FOOT).div(TOP - FOOT)
const around = (place: number, all: number) => place - all * Math.floor(place / all)
