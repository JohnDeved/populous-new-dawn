/**
 * The look 2D-HD: hard pixels in modern light. Loaded and built only while it is chosen. The layers
 * draw what they always draw, and ask here for the light on it. app/docs/2d-hd.md says what and why.
 *
 * One picture is: the shadow of the sun, the map of lamps, the sky, the world, soft distance and glow.
 */
import {
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  Fn,
  If,
  max,
  mix,
  normalize,
  select,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  HalfFloatType,
  LinearFilter,
  type Mesh,
  type Node,
  type NodeMaterial,
  OrthographicCamera,
  RenderTarget,
  RGFormat,
  Vector2,
  Vector3,
} from 'three/webgpu'
import type { HdLevel, Looks, Moment } from '../../parts.ts'
import { AS_IT_IS, DARK, SHINES, SIDE, STANDS } from '../sorted.ts'
import type { Stage } from '../stage.ts'
import { EYE } from '../view.ts'
import { Film } from './film.ts'
import { Heaven } from './heaven.ts'
import { Lamps } from './lamps.ts'
import { both, lightFormat, toLight } from './light.ts'
import { Air, type Mood, moodOf, MOODS } from './moods.ts'
import { Region } from './region.ts'
import { SunShadow } from './sun.ts'

/** What each level leaves out. */
const LEVELS = {
  /**
   * Side of the map of shadows, soft edges of them, whether it rests every second picture, lamps, how
   * many sizes the glow has, and if there is soft distance.
   */
  high: { shadow: 2048, soft: true, rests: false, lamps: 48, glow: 4, blur: true },
  medium: { shadow: 2048, soft: false, rests: true, lamps: 32, glow: 3, blur: true },
  low: { shadow: 1024, soft: false, rests: true, lamps: 16, glow: 2, blur: false },
} satisfies Record<HdLevel, object>
/** Marks and bars keep their colour, as bright as a sheet of paper in the last step. */
const PAPER = 1.15
/** Radius of soft distance as a part of the height: in the normal view, and close up. */
const [FAR, CLOSE] = [0.003, 0.011]
/** In the normal view so much of the way to the horizon is sharp. */
const SHARP = 0.86
/** Haze begins so many cells behind the point that the camera looks at, and is full at the last. */
const HAZE = [6, 13.5] as const
/** No building or tree fades more than this in the haze. */
const SOLID = 0.6
/** Squares of a spark on the water along each side of a cell, and how much wider than high it is. */
const [SPARKS, FLAT] = [30, 5]

/** What the light has to know of an entry of the sorted list. */
interface Entry {
  /** Its flat place. */
  point: Node<'vec3'>
  /** `Hd.standing` for people and effects. */
  stood: Node<'vec4'>
  /** Texels of its picture above the foot. */
  high: Node<'float'>
  /** From the eye, in EYE. */
  distance: Node<'float'>
  /** 1 at an edge on the side of the sun. */
  rim: Node<'float'>
  isSmoke: Node<'bool'>
}

export class Hd {
  readonly level: HdLevel
  readonly lamps: Lamps
  readonly shadow: SunShadow
  private readonly stage: Stage
  private readonly air = new Air()
  private readonly region = new Region()
  private readonly heaven: Heaven
  private film: Film | undefined
  private mood: Mood | undefined
  /** No shader uses it. */
  private readonly camera = new OrthographicCamera()
  private readonly horizon = uniform(1)
  /** From the eye to the point that the camera looks at. */
  private readonly eye = uniform(new Vector3())
  /** How much the sun meets what faces the camera, and where it is on the screen: right and up. */
  private readonly front = uniform(0)
  private readonly side = uniform(new Vector2())
  /** The normal view is so large. */
  private readonly normal: { scale: number }

  constructor(stage: Stage, level: HdLevel) {
    const { renderer, view, game } = stage
    const own = LEVELS[level]
    this.stage = stage
    this.level = level
    this.camera.matrixWorldAutoUpdate = false
    this.shadow = new SunShadow(renderer, this.air, own)
    this.heaven = new Heaven(renderer, this.air, view, colour =>
      both(vec4(colour, 1), vec4(this.skyAt, 0, 0, 1))
    )
    this.lamps = new Lamps(renderer, own.lamps, this.heaven.sunlit)
    this.normal = game.view('view_settings', game.rules.address('vconfig_dat_mem'))
    this.mission()
  }

  /** Another mission begins. */
  mission(): void {
    this.heaven.mission(this.stage.game.globals.level_number + 1)
  }

  /** The sky counts as just behind the sharp land, so that its texels stay hard in the normal view. */
  private readonly skyAt = uniform(1)

  /** The mesh of the sky, for the scene of the world. */
  get sky(): Mesh {
    return this.heaven.mesh
  }

  dispose(): void {
    this.shadow.dispose()
    this.lamps.dispose()
    this.heaven.dispose()
    this.film?.dispose()
  }

  /** The light of the world, and beside it the distance and what shines. */
  target(samples: number): RenderTarget {
    const world = new RenderTarget(1, 1, {
      count: 2,
      samples,
      type: HalfFloatType,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
    })
    // A card that draws in tiles then never writes the samples into its memory
    world.storeMultisampledColorBuffer = false
    world.storeMultisampledDepthBuffer = false
    Object.assign(world.textures[0]!, lightFormat(this.stage.renderer))
    world.textures[1]!.format = RGFormat
    this.film?.dispose()
    this.film = new Film(this.stage.renderer, this.air, world, LEVELS[this.level])
    return world
  }

  /** The finished colours, for the last step. After `target`. */
  get shown(): Node<'vec4'> {
    return this.film!.shown
  }

  setSize(width: number, height: number): void {
    this.film?.setSize(width, height)
  }

  /** A new picture begins, after `View.look` and before the layers. */
  look({ camera, dt }: Moment, { hdHours, hdBlur, hdGlow }: Looks): void {
    const { stage, air, region, shadow, lamps, heaven, film } = this
    const { view, colours, game } = stage
    const mood = hdHours === 'automatic' ? moodOf(colours.bank) : MOODS[hdHours]
    if (mood !== this.mood) air.show((this.mood = mood))
    region.look(view)
    const { x, y } = view.camera.value
    shadow.look(region, x / 2, y / 2, view.right.value)
    lamps.look(region, x / 2, y / 2)
    const { frame_counter: tick } = game.globals
    lamps.begin(x, y, tick)
    this.beat.value = tick / 6
    heaven.look(camera, region, dt)
    const { value: sun } = air.toSun
    const [right, up, ahead] = [view.right.value, view.up.value, view.ahead.value]
    const flat = Math.hypot(ahead.x, ahead.z) || 1
    this.eye.value.copy(ahead).multiplyScalar(EYE)
    this.front.value = -(sun.x * ahead.x + sun.z * ahead.z) / flat
    this.across.value.set(right.x, right.z)
    this.side.value.set(sun.dot(right), Math.max(sun.dot(up), 0.3)).normalize()

    const horizon = region.horizon / EYE
    this.horizon.value = horizon
    if (!film) return
    // How close the camera is: 0 in the normal view, 1 twice as close
    const close = Math.min(Math.max(camera.scale / this.normal.scale - 1, 0), 1)
    const from = (1 + (horizon - 1) * SHARP) * (1 - close) + 1.14 * close
    film.sharp.value.set(0.64 * close, 0.86 * close, from, horizon + 0.03)
    // Nothing above this row of the picture is so far away
    film.top = close ? 1 : region.rowOf(view, from * EYE)
    film.soft.value = (FAR + (CLOSE - FAR) * close) * hdBlur
    film.glow.value = 0.75 * hdGlow
    this.skyAt.value = close > 0 ? horizon * (0.9 + 0.4 * close) : 0.5
    heaven.soft.value = close
    const last = Math.max(HAZE[1], ((horizon - 1) * EYE) / 256)
    this.haze.value.set((HAZE[0] * last) / HAZE[1], last)
  }

  /** Builds the shaders of all but the world, which the scene of the world does. */
  async prepare(): Promise<void> {
    await this.shadow.prepare(this.camera)
    await this.lamps.prepare(this.camera)
    await this.heaven.prepare(this.camera)
    await this.film?.prepare(this.camera)
  }

  /** What the world needs before it is drawn. After the layers. */
  before(): void {
    this.shadow.draw(this.camera)
    this.lamps.draw(this.camera)
    this.heaven.draw(this.camera)
  }

  /** What is worked out from the world. */
  after(): void {
    this.film!.draw(this.camera)
  }

  /** Between the sky above and the ground below. */
  private open(normal: Node<'vec3'>): Node<'vec3'> {
    return mix(this.air.below, this.air.above, normal.y.mul(0.5).add(0.5))
  }

  /** Many fires beside each other must not burn a hole into the picture. */
  private tamed(light: Node<'vec3'>): Node<'vec3'> {
    const all = light.mul(this.air.lamps).toVar()
    return all.div(max(all.r, all.g, all.b).mul(0.35).add(1))
  }

  /** All light that falls on a side at a flat place. */
  readonly light = Fn(([point, normal]: [Node<'vec3'>, Node<'vec3'>]) => {
    const { air, shadow, lamps } = this
    const near = lamps.light(point, normal).toVar()
    const facing = dot(normal, air.toSun).max(0).toVar()
    const sun = facing.mul(shadow.light(point, normal)).mul(near.a)
    return air.light.mul(sun).add(this.open(normal)).add(this.tamed(near.rgb))
  })

  /**
   * For people and effects: light of the lamps where they stand, and how much sun there is. For the
   * vertices, because it is the same for the whole card.
   */
  readonly standing = Fn(([point]: [Node<'vec3'>]) => {
    const { air, shadow, lamps } = this
    // Off the ground and toward the sun, out of their own shadow
    const above = point.add(air.toSun.mul(46)).add(vec3(0, 24, 0))
    const near = lamps.around(point.add(vec3(0, 60, 0))).toVar()
    return vec4(this.tamed(near.rgb), shadow.reaches(above).mul(near.a))
  })

  /** Cells behind the middle where the haze begins, and where it is full. The same in all views. */
  private readonly haze = uniform(new Vector2(...HAZE))

  /** Far things take the colour of the air, up to `most`. `distance` from the eye, in EYE. */
  private hazed(colour: Node<'vec3'>, distance: Node<'float'>, most = 1): Node<'vec3'> {
    const { air, haze } = this
    const cells = distance.sub(1).mul(EYE / 256)
    const far = cells.sub(haze.x).div(haze.y.sub(haze.x)).clamp(0, 1).toVar()
    return mix(colour, air.haze, far.mul(far).mul(air.hazy).min(most))
  }

  /** Ends a shader of something closed. `shine`: so much of its light it gives itself. */
  readonly closed = (
    colour: Node<'vec3'>,
    distance: Node<'float'>,
    shine: Node<'float'> = float(0),
    stands = false
  ): Node<'vec4'> => {
    const most = stands ? SOLID : 1
    const hazed = Fn(() => vec4(this.hazed(colour.toVar(), distance, most), 1))()
    return both(hazed, vec4(distance, shine, 0, 1))
  }

  /**
   * Water in this light: the sky in it, more so far away, and sparks of the sun. `colour` is that of the
   * ground, `cells` a place on the map in cells, and `wide` is 1 on the open sea, 0 at the shore.
   */
  readonly water = Fn(
    ([colour, light, point, normal, cells, wide]: [
      Node<'vec3'>,
      Node<'vec3'>,
      Node<'vec3'>,
      Node<'vec3'>,
      Node<'vec2'>,
      Node<'float'>,
    ]) => {
      const { air, eye, horizon } = this
      const seen = point.add(eye).toVar()
      const far = seen.length().div(horizon.mul(EYE)).toVar()
      const slope = normal.x.add(normal.z).mul(3).add(0.4).clamp(0, 1)
      const sky = mix(air.high, air.middle, slope)
      // Pools and the shore stay dark
      const share = mix(0.1, far.mul(far).mul(0.6).clamp(0.25, 0.6), wide)
      // The way of light on the water, from the eye toward the sun
      const flat = normalize(vec3(air.toSun.x, 0, air.toSun.z))
      const toward = dot(normalize(vec3(seen.x, 0, seen.z)), flat)
        .max(0)
        .toVar()
      const path = toward.pow(220).mul(far).mul(far).mul(wide).toVar()
      const sparks = path.mul(0.12).add(this.sparks(cells, path)).mul(air.light)
      return mix(colour.mul(light).mul(0.75), sky, share).add(sparks)
    }
  )

  /** Short flat dashes that lie across the view. */
  private sparks(cells: Node<'vec2'>, path: Node<'float'>): Node<'float'> {
    const { across } = this
    const right = dot(cells, across).mul(SPARKS / FLAT)
    const away = cells.x.mul(across.y).sub(cells.y.mul(across.x)).mul(SPARKS)
    const at = vec2(right, away).floor().toVar()
    const change = this.beat.add(at.x.mul(0.37)).add(at.y.mul(0.73)).floor()
    const seed = at.x
      .mul(12.9898)
      .add(at.y.mul(78.233))
      .add(change.mul(3.7))
      .sin()
      .mul(43758.5453)
      .fract()
    // The more there are, the more of them are weak
    const share = path.mul(0.34).add(0.0001)
    return seed.sub(share.oneMinus()).div(share).max(0).mul(path.mul(1.1).add(0.1))
  }
  /** Sparks change with it. */
  private readonly beat = uniform(0)
  /** To the right on the map. */
  private readonly across = uniform(new Vector2())

  /** People, effects and all else in the sorted list. `seen` is its colour multiplied by its opacity. */
  readonly sorted = (seen: Node<'vec4'>, kind: Node<'float'>, entry: Entry): Node<'vec4'> => {
    const { air, front } = this
    const { point, stood, high, distance, rim, isSmoke } = entry
    const strength = kind.sub(SHINES)
    // Faces of models are flat, so their places say which way they look
    const across = vec3(dFdx(point)).toVar()
    const down = vec3(dFdy(point)).toVar()
    const all = Fn(() => {
      const plain = seen.toVar()
      const colour = toLight(plain.rgb.div(plain.a.max(0.001))).toVar()
      const shown = colour.mul(PAPER).toVar()
      If(kind.greaterThanEqual(SHINES), () => {
        // Stronger colours, or all fire would be white
        shown.assign(colour.mul(mix(colour, vec3(1), 0.3)).mul(strength))
      })
        .ElseIf(kind.equal(DARK), () => void shown.assign(vec3(0)))
        .ElseIf(kind.equal(SIDE), () => {
          const flat = cross(across, down).toVar()
          const side = flat.div(flat.length().max(0.000001)).toVar()
          const away = dot(side, point.add(this.eye)).greaterThan(0)
          shown.assign(colour.mul(this.light(point, side.mul(select(away, -1, 1)))))
        })
        .ElseIf(kind.greaterThan(AS_IT_IS), () => {
          const sun = air.light.mul(stood.a).toVar()
          // Smoke is darker below. The feet of people are in the shadow of the ground
          const smoke = high.div(40).clamp(0, 1).mul(0.6).add(0.55)
          const feet = select(kind.equal(STANDS), high.div(4).clamp(0, 1).mul(0.35).add(0.65), 1)
          const light = sun
            .mul(front.mul(0.4).add(0.52))
            .add(mix(air.below, air.above, 0.6).mul(1.7))
            .add(stood.rgb)
            .mul(select(isSmoke, smoke, feet))
          // The edge toward the sun has light of its own, so that dark hair and cloth have it too
          const edge = sun.mul(rim).mul(colour.mul(0.6).add(0.08))
          shown.assign(colour.mul(light).add(edge))
        })
      If(kind.greaterThan(AS_IT_IS), () => void shown.assign(this.hazed(shown, distance, SOLID)))
      return vec4(shown, 1)
        .mul(plain.a)
        .mul(select(isSmoke, 0.72, 1))
    })().toVar()
    const shine = select(kind.greaterThanEqual(SHINES), strength.mul(0.35).min(1), 0)
    return both(all, vec4(distance, shine, 0, 1).mul(all.a))
  }

  /** On the screen: where the sun is, for the edges of people. */
  get toSide(): Node<'vec2'> {
    return this.side
  }

  /** The geometry of this mesh casts a shadow, placed by this material. */
  cast(from: Mesh, material: NodeMaterial): void {
    this.shadow.cast(from, material)
  }
}
