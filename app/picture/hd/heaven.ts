/**
 * The sky: a small picture of the directions around the camera, shown large and soft behind the world. A
 * texel keeps its direction while the camera turns, and the lowest row lies on the horizon of the round
 * land. From back to front: the colours of the hour, stars, sun or moon, clouds.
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
  property,
  screenCoordinate,
  select,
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
  type VarNode,
  Vector2,
  Vector3,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import type { Camera, HdLevel } from '../../parts.ts'
import { ramp, type View } from '../view.ts'
import { standing } from './disc.ts'
import { brightness, type Hues, ROWS } from './hues.ts'
import { compile, covering, STARLESS } from './light.ts'
import { type Air, PLAIN } from './moods.ts'
import { FACE, faceOfMoon } from './moon.ts'
import type { Pictures } from './pictures-worker.ts'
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
/** So high the sand of a storm hides the sky, in radians over the edge of the land. */
const WALL = 0.45
/** Radians from the horizon to the top of the original's picture. */
const HIGH = 0.13
/** Octaves farther than in the normal view: between them the sky turns into space. */
const OUT = [1, 2.3] as const
/** The air over the edge of the whole world loses a third of its light in so many radians: near and far. */
const GLOW = [0.0055, 0.03] as const
/** `Mood.cover` where the original has one closed layer. Its land is as bright as any other. */
const CLOSED = [0, 0.15]
/** Stars are where the sky is darker: none of them from the second number on. */
const DARK = [0.06, 0.15] as const
/** At this height, in radians, the disc is all there. */
const RISES = 0.05
/** Radius of the sun and of the moon, in radians, and so much larger they are when they are low. */
const [SUN, MOON, LARGER] = [0.0105, 0.0125, [0.75, 0.45]] as const
/** The light around the sun, and around the moon: how strong it is, and how fast it falls with each radian. */
const [AROUND_SUN, AROUND_MOON] = [
  [
    [0.12, 6],
    [0.4, 22],
    [1.1, 80],
  ],
  [
    [0.04, 7],
    [0.13, 24],
    [0.3, 80],
  ],
] as const
/**
 * Colours of the moon: high in the sky, low over the land, and so much of its side in the shade is seen, by the light
 * that the land throws back.
 */
const [HIGH_MOON, LOW_MOON, SHADED] = [
  vec3(1.32, 1.42, 1.55),
  vec3(1.5, 1.08, 0.62),
  vec3(0.03, 0.04, 0.062),
]
/**
 * The sun in its middle and at its edge, high in the sky and low over the land. The last step makes all that is
 * very bright white (`developed`), so a low sun is only as bright as its colour allows, and its glow does the rest.
 */
const [HIGH_SUN, LOW_SUN] = [
  [vec3(6, 5.8, 5.2), vec3(6, 5.1, 3.4)],
  [vec3(1.75, 1.32, 0.48), vec3(1.15, 0.46, 0.05)],
] as const
/** The colour of the glow around it, high and low. */
const [HIGH_GLOW, LOW_GLOW] = [vec3(1, 0.88, 0.66), vec3(1, 0.42, 0.1)]
/** The sky around a low sun is already so bright that more light would only make it pale. So it turns golden there, and how far. */
const [GOLDEN, GOLD] = [vec3(1, 0.84, 0.5), 11]
/** What the thick air over the edge of the land leaves of both, and up to which height it does that, in radians. */
const [REDDENED, THICK] = [vec3(0.95, 0.5, 0.3), 0.05]
/** A low disc is so much wider than high, because that air bends the light. */
const PRESSED = 0.1
/** Steps of light from the bright to the dark side of the moon, and how deep its craters are. */
const [STEPS, RELIEF] = [6, 0.8]
/** The shade of the moon never goes farther around it than this, in radians: more than two thirds are always lit. */
const PHASE = 1.15

/** Two sizes that differ by less than a hundredth of a pixel anywhere in the picture. */
const alike = (one: number, two: number) => Math.abs(one - two) <= 2e-6 * Math.abs(two)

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
  /** `Hues.rows`. */
  private readonly rows: DataTexture
  /** The direction of the first texel, and texels in a radian. */
  private readonly from = uniform(new Vector2())
  /** The same for the picture that was painted last, and its size: it may be older. */
  private readonly shown = uniform(new Vector2())
  /** Columns and rows that were painted in it. */
  private readonly painted = uniform(new Vector2(1, 1))
  /** Where the camera looks: around, in radians. */
  private readonly ahead = uniform(0)
  /** The disc of sun or moon: its direction in the world, where that is around, and 1 when it is low. */
  readonly disc = uniform(new Vector3(0, 1, 0))
  private readonly around = uniform(0)
  private readonly low = uniform(0)
  /** Right and up on the disc, as directions in the world, and where the light on the moon comes from. */
  private readonly right = uniform(new Vector3(1, 0, 0))
  private readonly top = uniform(new Vector3(0, 1, 0))
  private readonly lights = uniform(new Vector3(0, 0, 1))
  private readonly face = faceOfMoon()
  /** 0 while neither sun nor moon has light: they have no glow then, and in space no disc. Or the one would jump into the place of the other. */
  private readonly risen = uniform(0)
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
    output: (colour: Node<'vec3'>, sky: Node<'float'>) => Node<'vec4'>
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
    /** Written by the same shader: 1 where a star can be, and STARLESS on the disc of sun and moon. */
    const sky = property('float')
    const seen = Fn(() => {
      // Less than a step of the screen, so that no edges show in a calm sky
      const grain = hash(floor(screenCoordinate.xy).dot(vec2(1, 4001))).sub(0.5)
      const colour = vec3(0).toVar()
      const { out } = this
      const pixel = slope.y.fwidth().toVar()
      const above = this.region.heightOf(slope).toVar()
      If(out.lessThan(1), () => void colour.assign(this.colour(slope)))
      If(out.greaterThan(0), () => void colour.assign(mix(colour, this.space(slope, above), out)))
      const behind = colour.toVar()
      // Stars are where it is dark, and fade in the bright air low down
      const dark = smoothstep(...DARK, colour.dot(vec3(0.3, 0.6, 0.1)))
        .oneMinus()
        .mul(smoothstep(0, mix(0.09, 0.03, out), above))
        .mul(this.air.dull.x.oneMinus())
        .toVar()
      If(dark.greaterThan(0), () => {
        const low = above.div(0.3).oneMinus().clamp(0, 1)
        colour.addAssign(this.stars.points(this.direction(slope), low, pixel).mul(dark))
      })
      const isDisc = this.shine(colour, behind, slope, above, pixel)
      sky.assign(mix(1, STARLESS, isDisc))
      return colour.mul(grain.mul(0.012).add(1))
    })()
    material.fragmentNode = output(seen, sky)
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

  /** How far a direction of the view is from sun or moon, in radians. */
  toSun(slope: Node<'vec2'>): Node<'float'> {
    // Of half the angle, which is the same for all that is near
    return this.direction(slope).sub(this.disc).length()
  }

  /**
   * Sun or moon, and the calm glow around them. `behind`: the sky without stars, `pixel`: how large one is, in
   * radians. Answers 1 where the disc is.
   */
  private shine(
    colour: VarNode<'vec3', Node<'vec3'>>,
    behind: Node<'vec3'>,
    slope: Node<'vec2'>,
    above: Node<'float'>,
    pixel: Node<'float'>
  ): Node<'float'> {
    const { air, low } = this
    /** The disc, also where bad weather lets only some of it through. */
    const shape = float(0).toVar()
    const { isMoon } = air
    const from = this.direction(slope).sub(this.disc).toVar()
    const away = from.length().toVar()
    If(away.lessThan(0.7), () => {
      const free = air.dull.x.oneMinus().mul(this.risen).toVar()
      const light = air.light.div(max(air.light.r, air.light.g, air.light.b, 0.001))
      const around = (rings: typeof AROUND_SUN | typeof AROUND_MOON) =>
        rings
          .map(([strong, falls]) => exp(away.mul(-falls)).mul(strong))
          .reduce((one, two) => one.add(two))
      const glow = select(
        isMoon.greaterThan(0.5),
        light.mul(around(AROUND_MOON)),
        mix(light, mix(HIGH_GLOW, LOW_GLOW, low), 0.75)
          .mul(around(AROUND_SUN))
          .mul(low.mul(0.15).add(1))
      )
      const golden = exp(away.mul(-GOLD)).mul(low).mul(isMoon.oneMinus()).mul(free)
      colour.mulAssign(mix(vec3(1), GOLDEN, golden))
      colour.addAssign(air.glow().mul(glow).mul(free))
      const size = mix(
        low.mul(LARGER[0]).add(1).mul(SUN),
        low.mul(LARGER[1]).add(1).mul(MOON),
        isMoon
      ).toVar()
      If(away.lessThan(size.add(pixel.mul(2))), () => {
        // The middle of the disc is 0, its edge 1
        const place = vec2(
          dot(from, this.right),
          dot(from, this.top).mul(low.mul(low).mul(PRESSED).add(1))
        )
          .div(size)
          .toVar()
        const border = pixel.div(size).max(0.02)
        shape.assign(smoothstep(border.oneMinus(), border.add(1), place.length()).oneMinus())
        // It sinks into the sea by itself. Only in space it has to fade where sun and moon change places
        const isThere = air.dull.x.oneMinus().mul(mix(1, this.risen, this.out))
        const front = place.dot(place).oneMinus().max(0).sqrt().toVar()
        const own = select(
          isMoon.greaterThan(0.5),
          this.moon(behind, place, front, pixel.div(size)),
          this.sun(front)
        )
        // In the haze over the edge of the land
        const red = mix(REDDENED, vec3(1), above.div(THICK).smoothstep(0, 1))
        const veiled = mix(own.mul(red), air.haze, exp(above.max(0).div(-0.01)).mul(0.25))
        colour.assign(mix(colour, veiled, shape.mul(isThere)))
      })
    })
    return shape.greaterThan(0.6).select(1, 0)
  }

  /** Bright in the middle, and in a deeper colour at the edge. High it is nearly white, low it is gold and red. */
  private sun(front: Node<'float'>): Node<'vec3'> {
    // It has its colour soon after it begins to sink
    const low = this.low.smoothstep(0, 0.65)
    const [core, edge] = [0, 1].map(i => mix(HIGH_SUN[i]!, LOW_SUN[i]!, low))
    return mix(edge!, core!, front.smoothstep(0, 1)).div(this.air.exposure)
  }

  /** Its face in whole texels, lit from one side. `place`: from its middle to its edge, `pixel`: how large one is there. */
  private moon(
    sky: Node<'vec3'>,
    place: Node<'vec2'>,
    front: Node<'float'>,
    pixel: Node<'float'>
  ): Node<'vec3'> {
    const at = place.mul(0.5).add(0.5).mul(FACE).toVar()
    const seam = floor(at.add(0.5))
    // Blends only within a pixel at the edge of each texel
    const sharp = seam.add(
      at
        .sub(seam)
        .div(pixel.mul(FACE / 2).max(0.0001))
        .clamp(-0.5, 0.5)
    )
    const seen = texture(this.face, sharp.div(FACE)).level(float(0)).toVar()
    const whole = floor(at)
      .add(0.5)
      .div(FACE / 2)
      .sub(1)
    const slopes = seen.yz.sub(0.5).mul(RELIEF)
    const ball = whole.dot(whole).oneMinus().max(0).sqrt()
    const lit = dot(vec3(whole.add(slopes), ball).normalize(), this.lights)
      .mul(2.6)
      .add(0.3)
      .clamp(0, 1)
      .mul(STEPS)
      .round()
      .div(STEPS)
    const own = mix(HIGH_MOON, LOW_MOON, this.low).mul(seen.r.mul(seen.r)).div(this.air.exposure)
    return sky.add(own.mul(SHADED)).max(own.mul(front.mul(0.3).add(0.7)).mul(lit))
  }

  /** Light of far lightning, around in radians. */
  private lit(around: Node<'float'>): Node<'vec3'> {
    const { x: struck, y: flash } = this.air.strike
    const near = smoothstep(0, 0.55, aside(around, struck).abs()).oneMinus()
    return vec3(0.24, 0.27, 0.36).mul(near).mul(flash)
  }

  /** The same in a direction of the view, right and up from ahead. */
  flash(slope: Node<'vec2'>): Node<'vec3'> {
    return this.lit(atan(slope.x).add(this.ahead))
  }

  /** The colour of the sky in a direction of the view, right and up from ahead. One read. */
  colour(slope: Node<'vec2'>): Node<'vec3'> {
    const { own, painted } = this
    // The water also asks for directions beside the picture
    const last = painted.sub(0.5).div(vec2(own.wide, own.tall))
    const place = this.placeOf(slope)
      .max(vec2(0.5 / own.wide, 0))
      .min(last)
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

  /** Takes the colours of the sky. All that has light of the sky reads them. */
  dye({ rows, clouds, isClosed }: Hues): void {
    const { air } = this
    const texels = this.rows.image.data as unknown as Uint16Array
    for (let i = 0; i < 8 * ROWS; i++) {
      texels[i] = DataUtils.toHalfFloat(i % 4 === 3 ? 1 : rows[(i >> 2) * 3 + (i % 4)]!)
    }
    this.rows.needsUpdate = true
    this.darkest = Infinity
    for (let i = 0; i < 6 * ROWS; i += 3) {
      this.darkest = Math.min(this.darkest, brightness(this.row.fromArray(rows, i)))
    }
    const beside = (row: number, colour: Color) => colour.fromArray(rows, 6 * row)
    beside(0, air.low.value)
    beside(ROWS >> 1, air.middle.value)
    beside(ROWS - 1, air.high.value)
    air.haze.value.copy(air.low.value)
    air.closed.value = Number(isClosed)
    air.cover.value.fromArray(isClosed ? CLOSED : PLAIN.cover)
    const [bright, body, dark] = clouds
    air.bright.value.copy(bright).multiplyScalar(1.15)
    // Their shade has light of the sky, and is never as bright as the rest
    const shade = air.dark.value.copy(dark).lerp(air.middle.value, 0.4)
    shade.multiplyScalar(Math.min((0.36 * brightness(bright)) / brightness(shade), 1))
    air.body.value.copy(body).lerp(shade, 0.25)
  }

  /** How bright the darkest row of the sky is. */
  private darkest = 0
  private readonly row = new Color()
  /** Some of the sky can be dark enough for stars. A bit more, because weather changes its colours. */
  get isStarry(): boolean {
    const { x: dull, y: bright } = this.air.dull.value
    return dull < 1 && this.darkest * bright < 1.1 * DARK[1]
  }

  fill({ face }: Pictures): void {
    this.face.image.data = face
    this.face.needsUpdate = true
  }

  dispose(): void {
    this.target.dispose()
    this.rows.dispose()
    this.face.dispose()
    ;(this.painting.material as NodeMaterial).dispose()
    ;(this.mesh.material as NodeMaterial).dispose()
    this.mesh.geometry.dispose()
  }

  /** A new picture, `dt` seconds after the last. `sharpest`: texels in a radian are never more. */
  look(camera: Camera, dt: number, sharpest = Infinity): void {
    const { own, used, from, view, region } = this
    this.out.value = ramp(OUT, view.out)
    const { around, rise: high } = this.air
    this.stars.look(around, view.camera.value, view.radius.value, dt)
    standing(this.disc.value, around, high, this.out.value, view, region)
    this.around.value = around
    const { x, y, z } = this.disc.value
    const flat = Math.max(Math.hypot(x, z), 0.001)
    this.right.value.set(z / flat, 0, -x / flat)
    this.top.value.set((-x * y) / flat, flat, (-z * y) / flat)
    this.risen.value = Math.min(Math.max(high / RISES, 0), 1)
    this.low.value = 1 - Math.min(Math.max((high - 0.05) / 0.3, 0), 1)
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
    const isSame = seen[0] === mapX && seen[1] === mapY && seen[2] === turned
    // The view comes to rest ever more slowly, long after anybody could see that it moves
    this.stands = isSame && alike(seen[3]!, size) && alike(seen[4]!, top)
    seen[0] = mapX
    seen[1] = mapY
    seen[2] = turned
    seen[3] = size
    seen[4] = top
  }
  /** The camera is where it was in the picture before. */
  stands = false
  private turned = 0

  /** The sky of the last one is not shown. Each mission has a moon of its own. */
  mission(number: number): void {
    this.age = Infinity
    const phase = ((number * 0.382) % 1) * 2 * PHASE - PHASE
    this.lights.value.set(Math.sin(phase), 0.25 * Math.sin(phase), Math.cos(phase)).normalize()
  }

  prepare(camera: OrthographicCamera): Promise<void> {
    return compile(this.renderer, this.painting, camera, this.target)
  }

  /** `counts`: this is one of the pictures that `Level.rests` counts. */
  draw(camera: OrthographicCamera, counts: boolean): void {
    const { renderer, target, used, from, shown } = this
    if (counts) this.age++
    // It reaches a little beyond what is seen, and the camera can turn farther than that at once
    const isBeside = Math.abs(from.value.x - this.first) * from.value.y > BESIDE
    const isDue = isBeside || this.age >= this.own.rests[this.stands ? 1 : 0]
    if (isDue && this.out.value < 1) {
      this.age = 0
      target.scissorTest = true
      target.scissor.copy(used)
      renderer.setRenderTarget(target)
      renderer.render(this.painting, camera)
      this.first = from.value.x
      shown.value.y = from.value.y
      this.painted.value.set(used.z, used.w)
    }
    shown.value.x = this.first - this.turned
  }
  private first = 0

  /** The picture, texel by texel. */
  private paint(): Node<'vec4'> {
    const { air, from } = this
    return Fn(() => {
      const pixel = screenCoordinate.xy.toVar()
      const around = pixel.x.div(from.y).add(from.x).toVar()
      const height = pixel.y.sub(BELOW).div(from.y).toVar()
      const beside = aside(around, this.around)

      // The glow at the foot of the sky stands under the sun, so wide that nobody sees it turn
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

      // The air over the edge of the land. A sandstorm stands high over it, or far hills would be lighter than their sky
      const { w: sandy } = air.sandy
      const low = height
        .div(mix(0.03, WALL, sandy))
        .oneMinus()
        .clamp(0, 1)
      const thick = mix(low.mul(low), low.smoothstep(0, 0.6), sandy)
      colour.assign(
        mix(colour, mix(air.haze, behind, sandy.oneMinus().mul(0.5)), thick.mul(air.hazy))
      )
      return vec4(colour, 1)
    })()
  }
}

/** The short way around from one direction to another, in radians. */
const aside = (to: Node<'float'>, from: Node<'float'>): Node<'float'> => {
  const turns = to.sub(from).div(2 * Math.PI)
  return turns.sub(turns.add(0.5).floor()).mul(2 * Math.PI)
}
