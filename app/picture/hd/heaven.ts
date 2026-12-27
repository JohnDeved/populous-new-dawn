/**
 * The sky: a small picture of the directions around the camera, shown large and soft behind the world. A
 * texel keeps its direction while the camera turns, and the lowest row lies on the horizon of the round
 * land. From back to front: the colours of the original's sky, stars, sun or moon, clouds.
 */
import {
  atan,
  dot,
  exp,
  float,
  floor,
  Fn,
  hash,
  If,
  max,
  mix,
  positionGeometry,
  screenCoordinate,
  smoothstep,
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
import { ramp, type View } from '../view.ts'
import { type Hues, ROWS } from './hues.ts'
import { compile, covering } from './light.ts'
import { type Air, PLAIN } from './moods.ts'
import type { Region } from './region.ts'
import { Stars } from './stars.ts'

/**
 * Size of the picture. A new one comes with every so many
 * pictures of the world: while the camera moves, and while it stands.
 */
const LEVELS = {
  high: {
    wide: 1024,
    tall: 288,
    rests: [1, 2],
  },
  medium: {
    wide: 768,
    tall: 216,
    rests: [1, 3],
  },
  low: { wide: 512, tall: 144, rests: [2, 4] },
} satisfies Record<HdLevel, Level>
interface Level {
  wide: number
  tall: number
  rests: [moving: number, standing: number]
}
/** Texels below the horizon and at each side of what is seen, which is room to turn. */
const [BELOW, BESIDE] = [4, 16]
/** Radians from the horizon to the top of the original's picture. */
const HIGH = 0.13
/** A sky is that of a night if the brightest of its colours at the horizon is darker, in linear light. */
const NIGHT = 0.15
/** Octaves farther than in the normal view: between them the sky turns into space. */
const OUT = [1, 2.3] as const
/** The air over the edge of the whole world loses a third of its light in so many radians: near and far. */
const GLOW = [0.0055, 0.03] as const
/** `Mood.cover` where the original has one closed layer. Its land is as bright as any other. */
const CLOSED = [0, 0.15]
/** Radius of the sun and of the moon, in radians. */
const [SUN, MOON] = [0.009, 0.008]

export class Heaven {
  readonly mesh: Mesh
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  private readonly view: View
  private readonly region: Region
  private readonly stars = new Stars()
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
  /** Where the camera looks: around, in radians. */
  private readonly ahead = uniform(0)
  /** The sun in the sky: around, above the horizon. */
  private readonly sun = uniform(new Vector2())
  /** On the way out to the whole world, 0 to 1. There is no sky then, but space. */
  private readonly out = uniform(0)
  /** The part of the picture that is seen, in texels. */
  private readonly used = new Vector4()
  /** Pictures since the last one was painted. The camera of the one before: place, angle and size. */
  private age = Infinity
  private readonly seen = new Float64Array(5)

  constructor(
    renderer: WebGPURenderer,
    air: Air,
    view: View,
    region: Region,
    level: HdLevel,
    output: (colour: Node<'vec3'>) => Node<'vec4'>
  ) {
    this.renderer = renderer
    this.air = air
    this.view = view
    this.region = region
    this.own = LEVELS[level]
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
      const colour = vec3(0).toVar()
      const { out } = this
      const pixel = slope.y.fwidth().toVar()
      const above = this.region.heightOf(slope).toVar()
      If(out.lessThan(1), () => void colour.assign(this.colour(slope)))
      If(out.greaterThan(0), () => void colour.assign(mix(colour, this.space(slope, above), out)))
      // Stars are where it is dark, and fade in the bright air low down
      const dark = smoothstep(0.06, 0.15, colour.dot(vec3(0.3, 0.6, 0.1)))
        .oneMinus()
        .mul(smoothstep(0, mix(0.09, 0.03, out), above))
        .mul(this.air.dull.x.oneMinus())
        .toVar()
      If(dark.greaterThan(0), () => {
        const low = above.div(0.3).oneMinus().clamp(0, 1)
        colour.addAssign(this.stars.points(this.direction(slope), low, pixel).mul(dark))
      })
      return colour.mul(grain.mul(0.012).add(1))
    })()
    material.fragmentNode = output(seen)
    this.mesh = new Mesh(new PlaneGeometry(2, 2), material)
    this.mesh.frustumCulled = false
  }

  /** What is around the whole world: dark, and the light of its air over its edge. */
  private space(slope: Node<'vec2'>, above: Node<'float'>): Node<'vec3'> {
    const { air, view } = this
    const height = above.max(0)
    const glow = exp(height.div(-GLOW[0])).add(exp(height.div(-GLOW[1])).mul(0.15))
    // Bright on the side of the sun
    const out = slope.add(vec2(0, view.core.x.div(view.core.y))).normalize()
    const toSun = vec2(dot(air.toSun, view.right), dot(air.toSun, view.up)).normalize()
    const lit = mix(0.08, 0.75, smoothstep(-0.9, 0.9, dot(out, toSun)))
    const deep = air.high.mul(0.05).add(vec3(0.002, 0.003, 0.008))
    return deep.add(mix(air.haze, air.middle, 0.3).mul(glow.mul(lit)))
  }

  /** How far a direction of the view is around from that of the sun, in radians. */
  toSun(slope: Node<'vec2'>): Node<'float'> {
    return aside(atan(slope.x).add(this.ahead), this.sun.x).abs()
  }

  /** Light of far lightning, around in radians. */
  private lit(around: Node<'float'>): Node<'vec3'> {
    const { x: struck, y: flash } = this.air.strike
    const near = smoothstep(0, 0.9, aside(around, struck).abs()).oneMinus()
    return vec3(0.42, 0.47, 0.6).mul(near).mul(flash)
  }

  /** The same in a direction of the view, right and up from ahead. */
  flash(slope: Node<'vec2'>): Node<'vec3'> {
    return this.lit(atan(slope.x).add(this.ahead))
  }

  /** The colour of the sky in a direction of the view, right and up from ahead. One read. */
  colour(slope: Node<'vec2'>): Node<'vec3'> {
    const { own, painted } = this
    const { x, y } = this.placeOf(slope)
    const place = vec2(x, y.min(painted.sub(0.5).div(own.tall)))
    return texture(this.target.texture, place).level(float(0)).rgb
  }

  /** The direction in the world of one of the view, right and up from ahead. */
  private direction({ x, y }: Node<'vec2'>): Node<'vec3'> {
    const { right, up, ahead } = this.view
    return right.mul(x).add(up.mul(y)).add(ahead).normalize()
  }

  /** Where a direction of the view lies in the picture, 0 to 1. `slope`: right and up from ahead. */
  private placeOf(slope: Node<'vec2'>, lowest = 0.5): Node<'vec2'> {
    const { shown, own, region } = this
    const column = atan(slope.x).sub(shown.x).mul(shown.y)
    const row = region.heightOf(slope).mul(shown.y).add(BELOW)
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
    air.closed.value = Number(isClosed)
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

  /** A new picture, `dt` seconds after the last. `sharpest`: texels in a radian are never more. */
  look(camera: Camera, dt: number, sharpest = Infinity): void {
    const { own, used, from, view, region } = this
    this.out.value = ramp(OUT, view.back.value)
    this.stars.look(view.camera.value, dt)
    const { around, rise: high } = this.air
    this.sun.value.set(around, high)
    const { middle, zoom } = view
    const left = Math.atan((-1 - middle.value.x) / zoom.value.x)
    const right = Math.atan((1 - middle.value.x) / zoom.value.x)
    const side = Math.max(-left, right)
    const upper = (1 - middle.value.y) / zoom.value.y
    const top = Math.max(region.height(0, upper), region.height(Math.tan(side), upper))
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
  private turned = 0

  prepare(camera: OrthographicCamera): Promise<void> {
    return compile(this.renderer, this.painting, camera, this.target)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, target, used, from, shown } = this
    const isDue = ++this.age >= this.own.rests[this.stands ? 1 : 0]
    if (isDue && this.out.value < 1) {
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
  }
  private first = 0

  /** The picture, texel by texel. */
  private paint(): Node<'vec4'> {
    const { air, from, sun } = this
    return Fn(() => {
      const pixel = screenCoordinate.xy.toVar()
      const around = pixel.x.div(from.y).add(from.x).toVar()
      const height = pixel.y.sub(BELOW).div(from.y).toVar()
      const beside = aside(around, sun.x).toVar()
      const away = vec2(beside, height.sub(sun.y)).length().toVar()

      // The glow at the foot of the original's sky stands under the sun, so wide that nobody sees it turn
      const under = smoothstep(0, 1.6, beside.abs()).oneMinus().toVar()
      const row = height
        .div(HIGH)
        .clamp(0, 1)
        .mul((ROWS - 1) / ROWS)
        .add(0.5 / ROWS)
      const painted = texture(this.rows, vec2(under.mul(0.5).add(0.25), row)).level(float(0)).rgb
      const behind = air.veiled(painted.toVar()).toVar()
      const colour = behind.toVar()
      // Far lightning lights a part of the sky, most of all low down
      colour.addAssign(this.lit(around).mul(exp(height.max(0).mul(-4))))
      const free = air.dull.x.oneMinus().toVar()

      const { night } = air

      const most = max(air.light.r, air.light.g, air.light.b).max(0.001)
      const light = air.light.div(most).toVar()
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
          .mul(free)
      )
      const bright = mix(light, vec3(1), 0.6).mul(mix(5, 1.6, night))
      colour.assign(mix(colour, bright, disc.mul(free)))

      // The air over the edge of the land
      const low = height.div(0.03).oneMinus().clamp(0, 1)
      colour.assign(mix(colour, mix(air.haze, behind, 0.5), low.mul(low).mul(air.hazy)))
      return vec4(colour, 1)
    })()
  }
}

/** The short way around from one direction to another, in radians. */
const aside = (to: Node<'float'>, from: Node<'float'>): Node<'float'> => {
  const turns = to.sub(from).div(2 * Math.PI)
  return turns.sub(turns.add(0.5).floor()).mul(2 * Math.PI)
}

const brightness = ({ r, g, b }: Color) => 0.3 * r + 0.6 * g + 0.1 * b
