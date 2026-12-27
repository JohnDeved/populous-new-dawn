/**
 * The sky: a small picture with hard texels, painted anew for each picture and then shown large. So all
 * of it costs as much as a stamp. A texel belongs to a direction of the world, and the lowest row lies on
 * the horizon of the round land, whatever the camera does.
 *
 * From back to front: steps of colour, stars, sun or moon, high clouds, far and near heaps.
 */
import {
  atan,
  float,
  floor,
  Fn,
  int,
  ivec2,
  max,
  mix,
  mod,
  positionGeometry,
  screenCoordinate,
  select,
  sin,
  sqrt,
  texture,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  DataTexture,
  HalfFloatType,
  LessEqualDepth,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  type OrthographicCamera,
  PlaneGeometry,
  type QuadMesh,
  RedFormat,
  RenderTarget,
  RepeatWrapping,
  Vector2,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Camera } from '../../parts.ts'
import { crisp } from '../crisp.ts'
import type { View } from '../view.ts'
import { dice, HEAPS, HIGH, paintHeaps, paintHigh } from './clouds.ts'
import { compile, covering } from './light.ts'
import type { Air } from './moods.ts'
import type { Region } from './region.ts'

/** Texels around the whole sky: five times the picture of the heaps, one for 1.5 units of the screen. */
const AROUND = 5 * HEAPS.width
const TEXELS = AROUND / (2 * Math.PI)
/** Texels of the picture, and how many of them are below the horizon. */
const [WIDE, TALL, BELOW] = [1024, 256, 6]
/** Steps of colour from the horizon to where nothing changes any more, in so many rows. */
const [STEPS, RISE] = [18, 170]
/** Texels that heaps move in a second: near, far. */
const DRIFT = [2.2, 0.8] as const
/** Units of the map that the high clouds and their shadows move in a second, and one picture of them. */
const WIND = [150, 90] as const
const PERIOD = 32768
/** How high they are, in such pictures: the sky above shows them larger than they are. */
const ABOVE = 0.075
/** The sun stands lower in the sky than its light comes from, or nobody would ever see it. */
const LOWER = 0.17
const [SUN, MOON] = [9, 7]
/** Texels shown by a half, for the steps between two colours. */
const MIXED = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

export class Heaven {
  readonly mesh: Mesh
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  private readonly target: RenderTarget
  private readonly painting: QuadMesh
  private readonly heaps: DataTexture
  private readonly high: DataTexture
  /** The first texel of the picture, from all around, and the fraction that the camera turned farther. */
  private readonly first = uniform(0)
  private readonly turned = uniform(0)
  private readonly drift = uniform(new Vector2())
  /** Place of the high clouds over the camera, 0 to 1 in their picture. */
  private readonly over = uniform(new Vector2())
  /** The sun in the sky: texel around, row, and the same as a direction on the picture. */
  private readonly sun = uniform(new Vector4())
  /** `Region.rise` and `fall`. */
  private readonly horizon = uniform(new Vector2())
  /** How soft the distance is, 0 to 1. */
  readonly soft = uniform(0)
  private readonly wind = new Float64Array(4)

  constructor(
    renderer: WebGPURenderer,
    air: Air,
    view: View,
    output: (colour: Node<'vec3'>) => Node<'vec4'>
  ) {
    this.renderer = renderer
    this.air = air
    const [width, high] = [HEAPS.width, HEAPS.near + HEAPS.far]
    this.heaps = new DataTexture(new Uint8Array(4 * width * high), width, high)
    this.high = new DataTexture(paintHigh(), HIGH, HIGH, RedFormat)
    this.high.magFilter = this.high.minFilter = LinearFilter
    this.high.wrapS = this.high.wrapT = RepeatWrapping
    this.high.needsUpdate = true
    this.target = new RenderTarget(WIDE, TALL, {
      type: HalfFloatType,
      depthBuffer: false,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
    })
    this.painting = covering(this.paint())

    const material = new NodeMaterial()
    // Behind the land and the models, so that no pixel is painted twice
    material.depthFunc = LessEqualDepth
    material.depthWrite = false
    material.vertexNode = vec4(positionGeometry.xy, 1, 1)
    const slope = varying(positionGeometry.xy.sub(view.middle).div(view.zoom))
    const seen = Fn(() => {
      const { x, y } = slope
      const edge = this.horizon.x.sub(this.horizon.y.mul(sqrt(x.mul(x).add(1))))
      const column = atan(x)
        .mul(TEXELS)
        .add(this.turned)
        .add(WIDE / 2)
      const row = atan(y.sub(edge)).mul(TEXELS).add(BELOW)
      const inside = vec2(column, row.clamp(0.5, TALL - 0.5)).toVar()
      // Hard texels only while the sky is sharp
      const place = mix(crisp(inside), inside, this.soft.mul(4).min(1)).div(vec2(WIDE, TALL))
      return texture(this.target.texture, vec2(place.x, place.y.oneMinus())).level(float(0)).rgb
    })()
    material.fragmentNode = output(seen)
    this.mesh = new Mesh(new PlaneGeometry(2, 2), material)
    this.mesh.frustumCulled = false
  }

  /** Each mission has clouds of its own, and other ones over it at first. */
  mission(seed: number): void {
    if (seed === this.seed) return
    this.seed = seed
    ;(this.heaps.image.data as Uint8Array).set(paintHeaps(seed))
    this.heaps.needsUpdate = true
    this.opens = true
    const random = dice(seed)
    ;[HEAPS.width, HEAPS.width, PERIOD, PERIOD].forEach(
      (all, i) => (this.wind[i] = Math.floor(all * random()))
    )
  }
  private seed = 0
  /** The heaps still have to make room for the sun. */
  private opens = false

  /** Moves the near heaps until the sun stands free, with one of them close beside it. */
  private open(): void {
    const { wind, sun } = this
    const { data } = this.heaps.image
    /** Texels of heaps so many columns from the sun, around its height. */
    const covered = (drift: number, from: number, to: number) => {
      let count = 0
      for (let x = from; x <= to; x++) {
        const column = Math.floor(sun.value.x + drift + x + 2 * HEAPS.width) % HEAPS.width
        for (let y = -12; y <= 12; y += 4) {
          const row = Math.max(Math.floor(sun.value.y + y), 0)
          if (data![4 * (row * HEAPS.width + column) + 3]) count++
        }
      }
      return count
    }
    this.opens = false
    for (let i = 0; i < HEAPS.width; i += 8) {
      const drift = (wind[0]! + i) % HEAPS.width
      if (covered(drift, -14, 16) || covered(drift, -44, -14) < 40) continue
      wind[0] = drift
      break
    }
  }

  dispose(): void {
    this.target.dispose()
    this.heaps.dispose()
    this.high.dispose()
    ;(this.painting.material as NodeMaterial).dispose()
    ;(this.mesh.material as NodeMaterial).dispose()
    this.mesh.geometry.dispose()
  }

  look(camera: Camera, { rise, fall }: Region, dt: number): void {
    const { around, toSun } = this.air
    const up = Math.asin(toSun.value.y)
    this.sun.value.set((around / (2 * Math.PI)) * AROUND, up * LOWER * TEXELS, up, 0)
    if (this.opens) this.open()
    const { wind } = this
    wind[0] = (wind[0]! + DRIFT[0] * dt) % HEAPS.width
    wind[1] = (wind[1]! + DRIFT[1] * dt) % HEAPS.width
    wind[2] = (wind[2]! + WIND[0] * dt) % PERIOD
    wind[3] = (wind[3]! + WIND[1] * dt) % PERIOD
    this.drift.value.set(Math.floor(wind[0]!), Math.floor(wind[1]!))
    this.over.value.set((camera.x + wind[2]!) / PERIOD, (camera.y + wind[3]!) / PERIOD)
    const middle = (camera.angle / 2048) * AROUND
    this.first.value = Math.floor(middle) - WIDE / 2
    this.turned.value = middle - Math.floor(middle)
    this.horizon.value.set(rise, fall)
  }

  prepare(camera: OrthographicCamera): Promise<void> {
    return compile(this.renderer, this.painting, camera, this.target)
  }

  draw(camera: OrthographicCamera): void {
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.painting, camera)
  }

  /** So much sun comes through the high clouds at a place of the land, given from the camera. */
  readonly sunlit = (place: Node<'vec2'>): Node<'float'> => {
    const { air, over } = this
    const { toSun: to } = air
    // From the ground up along the light to the clouds
    const at = place
      .add(to.xz.div(to.y).mul(1500))
      .mul(2 / PERIOD)
      .add(over)
    const seen = texture(this.high, at).level(float(0)).r
    const thick = seen.sub(air.cover.x.oneMinus()).mul(6).clamp(0, 1)
    return thick.mul(air.cover.y).oneMinus()
  }

  /** The picture, texel by texel. */
  private paint(): Node<'vec4'> {
    const { air, first, drift, sun, over } = this
    return Fn(() => {
      const pixel = floor(screenCoordinate.xy).toVar()
      const column = pixel.x.add(first).toVar()
      const row = float(TALL - 1 - BELOW)
        .sub(pixel.y)
        .toVar()
      const dither = bayer(pixel.x, pixel.y).toVar()
      /** In whole steps, with both colours beside each other between two. */
      const stepped = (value: Node<'float'>, steps: number) =>
        floor(value.clamp(0, 1).mul(steps).add(dither)).div(steps)

      const height = stepped(max(row, 0).div(RISE), STEPS).toVar()
      const colour = mix(
        mix(air.low, air.middle, height.mul(2.6).min(1)),
        air.high,
        height.sub(0.3).mul(1.45).clamp(0, 1)
      ).toVar()

      const aside = mod(column.sub(sun.x).add(AROUND * 1.5), AROUND)
        .sub(AROUND / 2)
        .toVar()
      const far = vec2(aside, row.sub(sun.y)).length().toVar()
      // Around the sun the sky is brighter, in rings
      const shine = stepped(far.div(150).oneMinus(), 9).toVar()
      colour.addAssign(air.light.mul(shine.mul(shine).mul(0.2)))

      const seed = sin(column.mul(12.9898).add(row.mul(78.233)))
        .mul(43758.5453)
        .fract()
        .toVar()
      const star = seed.greaterThan(0.9965).and(row.greaterThan(24))
      colour.addAssign(
        vec3(1, 0.95, 0.85).mul(select(star, seed.mul(4000).fract(), 0).mul(air.stars))
      )

      const isMoon = air.stars.greaterThan(0.6)
      const disc = select(isMoon, far.lessThan(MOON), far.lessThan(SUN))
      const spot = vec2(aside.add(2), row.sub(sun.y).sub(2)).length().lessThan(2.5)
      const pale = vec3(1, 1, 1.1).mul(select(spot, 1.4, 2.2))
      const face = select(isMoon, pale, air.light.mul(0.25).add(vec3(4, 3.9, 3.2)))
      colour.assign(select(disc, face, colour))

      // High clouds lie flat over the world, so they get narrow toward the horizon
      const angle = column.div(TEXELS)
      const rise = row.div(TEXELS).add(0.022)
      const flat = vec2(angle.sin(), angle.cos()).mul(ABOVE).div(rise).add(over).toVar()
      const high = (at: Node<'vec2'>) => texture(this.high, at).level(float(0)).r
      const cover = high(flat).sub(air.cover.x.oneMinus()).toVar()
      const beside = high(flat.add(air.toSun.xz.mul(0.02))).sub(air.cover.x.oneMinus())
      const thick = stepped(cover.mul(3.2).add(0.05), 4)
      const lit = stepped(cover.sub(beside).mul(3).add(0.55), 4)
      const flock = mix(air.body, air.bright, lit)
      const shown = thick.mul(row.sub(8).div(50).clamp(0, 1)).mul(0.8)
      colour.assign(mix(colour, flock, shown))

      /** Which way the light comes on the picture: right, up, toward us. */
      const turn = aside.div(TEXELS).toVar()
      const flatSun = sun.z.cos()
      const light = vec3(
        turn.sin().negate().mul(flatSun),
        sun.z.sin(),
        turn.cos().negate().mul(flatSun)
      ).toVar()
      const heap = (shift: Node<'float'>, from: number, rows: number, haze: number) => {
        const read = (right: Node<'float'>, up: Node<'float'>) => {
          const at = ivec2(
            int(mod(column.add(shift).add(right), HEAPS.width)),
            int(
              row
                .add(up)
                .clamp(0, rows - 1)
                .add(from)
            )
          )
          return textureLoad(this.heaps, at, int(0))
        }
        const here = read(float(0), float(0)).toVar()
        const inside = here.a.greaterThan(0.1).and(row.greaterThanEqual(0)).and(row.lessThan(rows))
        const facing = here.xyz.mul(2).sub(1).dot(light)
        // The edge on the side of the sun shines, most of all if the sun is behind
        const rim = read(light.x.sign().mul(1.6), float(1.6)).a.lessThan(0.1)
        const tone = stepped(facing.mul(0.42).add(here.a.mul(0.5)).add(0.12), 5).toVar()
        const body = mix(
          mix(air.dark, air.body, tone.mul(2).min(1)),
          air.bright,
          tone.mul(2).sub(1).max(0)
        )
        const bright = air.bright.add(
          air.light.mul(light.z.negate().max(0).mul(shine).mul(0.6).add(0.12))
        )
        const seen = select(rim, bright, body)
        // Toward the horizon there is more air before them
        const near = row.div(60).oneMinus().clamp(0, 1).mul(0.55).add(haze)
        colour.assign(select(inside, mix(seen, air.low, near.min(1)), colour))
      }
      heap(drift.y, HEAPS.near, HEAPS.far, 0.35)
      heap(drift.x, 0, HEAPS.near, 0)

      // The haze over the land is the haze at the foot of the sky
      const ground = row.div(14).oneMinus().clamp(0, 1).mul(air.hazy)
      return vec4(mix(colour, air.haze, stepped(ground, 6)), 1)
    })()
  }
}

/** 0 to 1 in a square of 4 x 4 texels, each number once. */
const bayer = Fn(([x, y]: [Node<'float'>, Node<'float'>]) => {
  const [column, row] = [mod(x, 4), mod(y, 4)]
  const place = row.mul(4).add(column).toVar()
  const sum = float(0).toVar()
  MIXED.forEach((number, i) => {
    sum.addAssign(select(place.sub(i).abs().lessThan(0.5), (number + 0.5) / 16, 0))
  })
  return sum
})
