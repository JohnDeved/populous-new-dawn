/**
 * The sky: a small picture of the directions around the camera, shown large and soft behind the world. A
 * texel keeps its direction while the camera turns, and the lowest row lies on the horizon of the round
 * land. From back to front: the colours of the original's sky, stars, sun or moon, clouds.
 */
import {
  atan,
  exp,
  float,
  floor,
  Fn,
  hash,
  max,
  mix,
  positionGeometry,
  screenCoordinate,
  smoothstep,
  sqrt,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LessEqualDepth,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  type OrthographicCamera,
  PlaneGeometry,
  type QuadMesh,
  RenderTarget,
  Vector2,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Camera, HdLevel } from '../../parts.ts'
import type { View } from '../view.ts'
import { type Hues, ROWS } from './hues.ts'
import { compile, covering } from './light.ts'
import { type Air, PLAIN } from './moods.ts'
import type { Region } from './region.ts'
import type { Care, Sight } from './sight.ts'

/**
 * Size of the picture, and how exactly it looks through the clouds. A new one comes with every so many
 * pictures of the world: while the camera moves, and while it stands.
 */
const LEVELS = {
  high: {
    wide: 1024,
    tall: 288,
    steps: 40,
    finest: 0.0035,
    toSun: [170, 480, 1100],
    fine: true,
    rests: [1, 2],
  },
  medium: {
    wide: 768,
    tall: 216,
    steps: 24,
    finest: 0.006,
    toSun: [280, 900],
    fine: true,
    rests: [1, 3],
  },
  low: { wide: 512, tall: 144, steps: 14, finest: 0.011, toSun: [600], fine: false, rests: [2, 4] },
} satisfies Record<HdLevel, Level>
interface Level extends Care {
  wide: number
  tall: number
  rests: [moving: number, standing: number]
}
/** Texels below the horizon and at each side of what is seen, which is room to turn. */
const [BELOW, BESIDE] = [4, 16]
/** Radians from the horizon to the top of the original's picture. */
const HIGH = 0.13
/** The sun stands lower in the sky than its light comes from, or nobody would ever see it. */
const LOWER = 0.12
/** A sky is that of a night if the brightest of its colours at the horizon is darker, in linear light. */
const NIGHT = 0.15
/** `Mood.cover` where the original has one closed layer. Its land is as bright as any other. */
const CLOSED = [1.5, 0.15]
/** Radius of the sun and of the moon, and room of a star, in radians. */
const [SUN, MOON, STAR] = [0.009, 0.008, 0.009]

export class Heaven {
  readonly mesh: Mesh
  private readonly sight: Sight
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  private readonly own: Level
  private readonly target: RenderTarget
  private readonly painting: QuadMesh
  /** Rows of the original's sky, `Hues.rows`. */
  private readonly rows: DataTexture
  /** The direction of the first texel, and texels in a radian. */
  private readonly from = uniform(new Vector2())
  /** The same for the picture that was painted last, and its size: it may be older. */
  private readonly shown = uniform(new Vector2())
  /** Rows that were painted in it. */
  private readonly painted = uniform(1)
  /** The sun in the picture that is shown, in texels. */
  private readonly sunAt = uniform(new Vector2())
  /** Where the camera looks: around, in radians. */
  private readonly ahead = uniform(0)
  /** The sun in the sky: around, above the horizon. */
  private readonly sun = uniform(new Vector2())
  /** `Region.rise` and `fall`. */
  private readonly horizon = uniform(new Vector2())
  /** The part of the picture that is seen, in texels. */
  private readonly used = new Vector4()
  /** Pictures since the last one was painted. The camera of the one before: place, angle and size. */
  private age = Infinity
  private readonly seen = new Float64Array(5)

  constructor(
    renderer: WebGPURenderer,
    air: Air,
    view: View,
    sight: Sight,
    level: HdLevel,
    output: (colour: Node<'vec3'>) => Node<'vec4'>
  ) {
    this.renderer = renderer
    this.air = air
    this.own = LEVELS[level]
    this.sight = sight
    this.rows = new DataTexture(new Uint16Array(ROWS * 8), 2, ROWS, undefined, HalfFloatType)
    this.rows.magFilter = this.rows.minFilter = LinearFilter
    const { wide, tall } = this.own
    this.target = new RenderTarget(wide, tall, {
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
      // Less than a step of the screen, so that no edges show in a calm sky
      const grain = hash(floor(screenCoordinate.xy).dot(vec2(1, 4001))).sub(0.5)
      return this.colour(slope).mul(grain.mul(0.012).add(1))
    })()
    material.fragmentNode = output(seen)
    this.mesh = new Mesh(new PlaneGeometry(2, 2), material)
    this.mesh.frustumCulled = false
  }

  /** How high the horizon is so far to the side. */
  private edgeAt(side: Node<'float'>): Node<'float'> {
    const { x: rise, y: fall } = this.horizon
    return rise.sub(fall.mul(sqrt(side.mul(side).add(1))))
  }

  /** From a direction of the view to the sun, in radians. */
  toSun(slope: Node<'vec2'>): Node<'float'> {
    const { own, sunAt, shown } = this
    const at = this.placeOf(slope, -9 * own.tall).mul(vec2(own.wide, own.tall))
    return sunAt.sub(at).length().div(shown.y)
  }

  /**
   * The colour of the sky with its clouds in a direction of the view, right and up from ahead. One read.
   * `isWater`: as it is seen in the water, as far below the horizon as it is above it.
   */
  colour({ x, y }: Node<'vec2'>, isWater = false): Node<'vec3'> {
    const { own, painted } = this
    const slope = vec2(x, isWater ? this.edgeAt(x).mul(2).sub(y) : y)
    const { x: right, y: up } = this.placeOf(slope)
    const place = vec2(right, up.min(painted.sub(0.5).div(own.tall)))
    return texture(this.target.texture, place).level(float(0)).rgb
  }

  /** Where a direction of the view lies in the picture, 0 to 1. `slope`: right and up from ahead. */
  private placeOf({ x, y }: Node<'vec2'>, lowest = 0.5): Node<'vec2'> {
    const { shown, own } = this
    const column = atan(x).sub(shown.x).mul(shown.y)
    const row = atan(y.sub(this.edgeAt(x)))
      .mul(shown.y)
      .add(BELOW)
    return vec2(column, row.clamp(lowest, own.tall - 0.5)).div(vec2(own.wide, own.tall))
  }

  /** Takes the colours of the landscape's sky in the original. All that has light of the sky reads them. */
  dye({ rows, clouds, isClosed }: Hues): void {
    const { air } = this
    const texels = this.rows.image.data as unknown as Uint16Array
    for (let i = 0; i < 8 * ROWS; i++) {
      texels[i] = DataUtils.toHalfFloat(i % 4 === 3 ? 1 : rows[(i >> 2) * 3 + (i % 4)]!)
    }
    this.rows.needsUpdate = true
    const beside = (row: number, colour: Color) => colour.fromArray(rows, 6 * row)
    beside(0, air.low.value)
    beside(ROWS >> 1, air.middle.value)
    beside(ROWS - 1, air.high.value)
    air.haze.value.copy(air.low.value)
    const { r, g, b } = air.low.value
    air.night.value = Math.max(r, g, b) < NIGHT ? 1 : 0
    air.cover.value.fromArray(isClosed ? CLOSED : PLAIN.cover)
    const [bright, body, dark] = clouds
    air.bright.value.copy(bright).multiplyScalar(1.15)
    // Their shade has light of the sky, and is never as bright as the rest
    const shade = air.dark.value.copy(dark).lerp(air.middle.value, 0.4)
    shade.multiplyScalar(Math.min((0.36 * brightness(bright)) / brightness(shade), 1))
    air.body.value.copy(body).lerp(shade, 0.25)
  }

  dispose(): void {
    this.target.dispose()
    this.rows.dispose()
    ;(this.painting.material as NodeMaterial).dispose()
    ;(this.mesh.material as NodeMaterial).dispose()
    this.mesh.geometry.dispose()
  }

  /** `sharpest`: texels in a radian are never more. */
  look(camera: Camera, { rise, fall }: Region, view: View, sharpest = Infinity): void {
    const { own, used, from } = this
    const { around, toSun } = this.air
    this.sun.value.set(around, Math.asin(toSun.value.y) * LOWER)
    this.horizon.value.set(rise, fall)
    const { middle, zoom } = view
    const left = Math.atan((-1 - middle.value.x) / zoom.value.x)
    const right = Math.atan((1 - middle.value.x) / zoom.value.x)
    const side = Math.max(-left, right)
    const top = Math.atan(
      (1 - middle.value.y) / zoom.value.y - rise + fall * Math.hypot(1, Math.tan(side))
    )
    const size = Math.min(
      (own.wide - 2 * BESIDE) / (right - left),
      (own.tall - BELOW - 1) / Math.max(top, 0.05),
      sharpest
    )
    const turned = (camera.angle * Math.PI) / 1024
    // Whole texels, counted from the north
    const first = Math.floor((turned + left) * size) - BESIDE
    from.value.set(first / size, size)
    used.set(
      0,
      0,
      Math.min(Math.ceil((right - left) * size) + 2 * BESIDE + 1, own.wide),
      Math.min(Math.max(Math.ceil(top * size), 0) + BELOW + 1, own.tall)
    )
    this.turned = this.ahead.value = turned
    const { seen } = this
    const { x: mapX, y: mapY } = view.camera.value
    const isSame = seen[0] === mapX && seen[1] === mapY && seen[2] === turned && seen[3] === size
    this.stands = isSame && seen[4] === top
    seen[0] = mapX
    seen[1] = mapY
    seen[2] = turned
    seen[3] = size
    seen[4] = top
  }
  private stands = false
  /** It has just been painted, and nothing moves: something else can wait until the next picture. */
  rests = false
  private turned = 0

  prepare(camera: OrthographicCamera): Promise<void> {
    return compile(this.renderer, this.painting, camera, this.target)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, target, used, from, shown } = this
    const isDue = ++this.age >= this.own.rests[this.stands ? 1 : 0]
    this.rests = isDue && this.stands
    if (isDue) {
      this.age = 0
      target.scissorTest = true
      target.scissor.copy(used)
      renderer.setRenderTarget(target)
      renderer.render(this.painting, camera)
      this.first = from.value.x
      shown.value.y = from.value.y
      this.painted.value = used.w
    }
    shown.value.x = this.first - this.turned
    const { x: around, y: high } = this.sun.value
    const aside = around - this.turned
    const near = aside - 2 * Math.PI * Math.round(aside / (2 * Math.PI))
    this.sunAt.value.set((near - shown.value.x) * shown.value.y, high * shown.value.y + BELOW)
  }
  private first = 0

  /** The picture, texel by texel. In its opacity: how much of the sky behind the clouds is seen. */
  private paint(): Node<'vec4'> {
    const { air, from, sun, ahead, own } = this
    return Fn(() => {
      const pixel = screenCoordinate.xy.toVar()
      const around = pixel.x.div(from.y).add(from.x).toVar()
      const height = pixel.y.sub(BELOW).div(from.y).toVar()
      const turn = around.sub(sun.x).add(Math.PI)
      const aside = turn
        .sub(
          turn
            .div(2 * Math.PI)
            .floor()
            .mul(2 * Math.PI)
        )
        .sub(Math.PI)
        .toVar()
      const away = vec2(aside, height.sub(sun.y)).length().toVar()

      // The glow at the foot of the original's sky stands under the sun
      const under = smoothstep(0, 0.75, aside.abs()).oneMinus().toVar()
      const row = height
        .div(HIGH)
        .clamp(0, 1)
        .mul((ROWS - 1) / ROWS)
        .add(0.5 / ROWS)
      const behind = texture(this.rows, vec2(under.mul(0.5).add(0.25), row))
        .level(float(0))
        .rgb.toVar()
      const colour = behind.toVar()

      const { night } = air
      const cell = vec2(around, height).div(STAR).toVar()
      const seed = floor(cell).dot(vec2(1, 811)).toVar()
      const spot = cell.fract().sub(
        vec2(hash(seed), hash(seed.add(0.5)))
          .mul(0.5)
          .add(0.25)
      )
      const star = smoothstep(0, 0.22, spot.length())
        .oneMinus()
        .mul(smoothstep(0.86, 1, hash(seed.add(7))))
      const dark = max(behind.r, behind.g, behind.b).mul(-10).add(1).max(0)
      colour.addAssign(star.mul(dark))

      const pale = max(air.light.r, air.light.g, air.light.b).max(0.001)
      const light = air.light.div(pale).toVar()
      const size = mix(SUN, MOON, night)
      const disc = smoothstep(size.mul(0.45), size.mul(1.35), away).oneMinus()
      const shine = exp(away.mul(-10))
        .mul(0.05)
        .add(exp(away.mul(-38)).mul(0.35))
        .toVar()
      colour.addAssign(
        light
          .mul(air.glow())
          .mul(shine)
          .mul(mix(1, 0.35, night))
      )
      colour.assign(mix(colour, mix(light, vec3(1), 0.6).mul(mix(5, 1.6, night)), disc))

      const right = around.sub(ahead).tan().toVar()
      const slope = vec2(right, this.edgeAt(right).add(height.tan())).toVar()
      const clouds = this.sight.over(slope, away, behind, own).toVar()
      colour.assign(colour.mul(clouds.a).add(clouds.rgb))
      // The air over the edge of the land
      const low = height.div(0.03).oneMinus().clamp(0, 1)
      colour.assign(mix(colour, mix(air.haze, behind, 0.5), low.mul(low).mul(air.hazy)))
      return vec4(colour, clouds.a)
    })()
  }
}

const brightness = ({ r, g, b }: Color) => 0.3 * r + 0.6 * g + 0.1 * b
