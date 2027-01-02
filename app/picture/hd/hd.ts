/**
 * The look 2D-HD: hard pixels in modern light. Loaded and built only while it is chosen. The layers
 * draw what they always draw, and ask here for the light on it. app/docs/2d-hd.md says what and why.
 *
 * One picture is: the shadow of the sun, the map of lamps, the sky, the world, soft distance and glow.
 */
import { NETWORK } from '../../../bridge/situation.ts'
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
  screenUV,
  select,
  uniform,
  vec3,
  vec4,
} from 'three/tsl'
import {
  type BufferGeometry,
  HalfFloatType,
  LinearFilter,
  type Mesh,
  type Node,
  type NodeMaterial,
  OrthographicCamera,
  RenderTarget,
  RGFormat,
  Vector2,
} from 'three/webgpu'
import type { HdLevel, Looks, Moment } from '../../parts.ts'
import { AS_IT_IS, DARK, SHINES, SIDE, SOUL, STANDS } from '../sorted.ts'
import { PASS, type Stage } from '../stage.ts'
import { upAt } from '../ball.ts'
import { EYE, ramp } from '../view.ts'
import { Depth, type Skin } from './depth.ts'
import { Daytime } from './daytime.ts'
import { Film } from './film.ts'
import { warmth } from './heat.ts'
import { Grass } from './grass.ts'
import { Falls } from './falls.ts'
import { Forces } from './forces.ts'
import { Trails } from './trails.ts'
import { Digs } from './digs.ts'
import { Dirt } from './dirt.ts'
import { type Ground, Materials } from './ground.ts'
import { Clouds } from './clouds.ts'
import { Flock } from './flock.ts'
import { Heaven } from './heaven.ts'
import { Lamps } from './lamps.ts'
import { both, lightFormat, toLight } from './light.ts'
import { huesOf } from './hues.ts'
import { Mirror } from './mirror.ts'
import { Mist } from './mist.ts'
import { Air, PLAIN } from './moods.ts'
import { Painters } from './painters.ts'
import { paintPictures } from './painted.ts'
import { pictures } from './pictures.ts'
import { Rays } from './rays.ts'
import { type Land, Region } from './region.ts'
import { Rests } from './rests.ts'
import { Sight } from './sight.ts'
import { Smoke } from './smoke.ts'
import { SunShadow } from './sun.ts'
import { Wakes } from './wakes.ts'
import { Water } from './water.ts'
import { Weather } from './weather.ts'
import { weatheredRoof } from './wet.ts'
import { Wind } from './wind.ts'

export { rowsFile } from './painters.ts'
export { picturesFile } from './pictures.ts'

/** What each level leaves out. */
const LEVELS = {
  /**
   * The shadows, see `Shadows`, relief on the tiles of models, lamps, how many sizes the glow has, if there
   * is soft distance, groups of tufts in a cell full of grass, and steps of the rays.
   */
  high: {
    shadow: 1536,
    soft: 768,
    sharp: 3,
    relief: true,
    lamps: 48,
    glow: 4,
    blur: 2,
    grass: 9,
    rays: 12,
  },
  medium: {
    shadow: 1024,
    soft: 512,
    sharp: 1,
    relief: false,
    lamps: 32,
    glow: 3,
    blur: 4,
    grass: 4,
    rays: 8,
  },
  low: {
    shadow: 512,
    soft: 256,
    sharp: 0,
    relief: false,
    lamps: 16,
    glow: 2,
    blur: 0,
    grass: 0,
    rays: 0,
  },
} satisfies Record<HdLevel, object>
/** Radius of soft distance as a part of the height: in the normal view, and close up. */
const [FAR, CLOSE] = [0.003, 0.018]
/** Higher up it gets less, and is gone where all is so many octaves smaller than in the normal view. */
const GONE = 0.52
/** So far behind what the camera looks at all is sharp, as parts of the way from the eye: in the normal view, and close up. */
const SHARP = [1.1, 1.05] as const
/** On this way of the eye, in octaves, the ball gets its day and its night, and so dark is the night. */
const WHOLE = [1, 2.2] as const
const SHADY = 0.72
/** On this way a closed layer of clouds opens. */
const OPENS = [0.4, 1.3] as const
/** On this way the water stops to mirror. */
const MIRRORS = [0.1, 0.7] as const
/** The maps of the land stay until the camera has gone so far, as a part of what they show. */
const LEAVES = 0.02
/** On this way the sea becomes one surface, without waves that one sees one by one. */
const SMOOTH = [0.1, 1] as const
/** Haze begins so many cells behind the point that the camera looks at, and is full at the last. */
const HAZE = [6, 13.5] as const
/** The light of a soul that rises. */
const SPIRIT = vec3(0.62, 0.82, 1)
/** No building or tree fades more than this in the haze. */
const SOLID = 0.6
/** But in a sandstorm, where all land does. What keeps its own light there would shine on dark land at night. */
const SANDED = 0.92
/**
 * Light on models: so far the sun reaches around them, how strong it is on them, and so much of the light
 * from all sides they get.
 */
const [AROUND, GAIN, ALL] = [0.15, 1.5, 0.8]
/** How much the relief changes the sun on it, and in the shade the light from above. */
const [ROUGH, UPWARD] = [0.8, 0.45]
/**
 * Where a side of a model turns away from the sun the smooth light alone makes its shade, or the map of
 * shadows would show the few faces that it has: from this cosine on the map counts, and fully from the
 * second. It always counts below things that are higher than this, up to the second height.
 */
const [TURNED, STRAIGHT, OWN, OTHER] = [0.12, 0.5, 60, 160]
/** How steep the relief of the tiles is: in the normal view, and close up. */
const RELIEF = [6, 4] as const
/** The sky is so much darker where parts of a model meet, and in the cracks of its relief. */
const [HIDDEN, CRACKS] = [0.65, 0.6]
/** Weaker light of lamps does not run over a relief. */
const LAMP = 0.05
/** With less sun than this people have no edge of light. */
const SHADE = 0.004
/** Leaves: so much of the light on them does not ask for their side, and so bright this is. */
const [THIN, THROUGH] = [0.5, 0.7]

/** What the light has to know of an entry of the sorted list. */
interface Entry {
  /** The colour of a face of a model multiplied by its opacity, and that of all else. */
  side: Node<'vec4'>
  seen: Node<'vec4'>
  /** A face of a model: its normal, rounded, and how open it lies there. All 0 if it has none. */
  turned: Node<'vec4'>
  skin: () => Skin
  /** A face of a model under the pointer gets so much of its own colour as light, see `GLOWS`. */
  pointed: Node<'float'>
  /** Its flat place. */
  point: Node<'vec3'>
  /** A face of a model: its place in `Digs.dirt`, counted from 1, or 0 if it is clean. */
  dirt: Node<'float'>
  /** For people and effects: `Hd.onCard`, and how much sun there is, 0 to 1. */
  light: Node<'vec4'>
  sun: Node<'float'>
  /** Texels of its picture above the foot. */
  high: Node<'float'>
  /** From the eye, 1 where the camera looks. */
  distance: Node<'float'>
  /** 1 at an edge on the side of the sun. */
  rim: () => Node<'float'>
  isSmoke: Node<'bool'>
}

export class Hd {
  readonly level: HdLevel
  readonly lamps: Lamps
  readonly shadow: SunShadow
  readonly water: Water
  /** Foam behind boats. Not in Low. */
  readonly wakes: Wakes | undefined
  readonly depth: Depth
  readonly wind = new Wind()
  readonly smoke: Smoke
  readonly weather = new Weather()
  private readonly stage: Stage
  private readonly air = new Air()
  private readonly day = new Daytime()
  /** Pictures since the camera or the size has changed. */
  private still = 0
  private readonly rests = new Rests()
  /** The land in the maps of shadows and lamps: its middle on the map, in camera units, and from the camera. */
  private readonly mapped = { x: 0, y: 0 }
  private readonly land: Land = { middleX: 0, middleZ: 0, reach: 0 }
  private pixels = 0
  private readonly region = new Region()
  private readonly clouds: Clouds
  private readonly sight: Sight
  private readonly heaven: Heaven
  /** What the ground is made of, and what grows on it. */
  readonly materials: Materials
  readonly painters: Painters
  /** What other threads make for a mission. No picture comes before it is there. */
  readonly others: Promise<void>[] = []
  readonly digs: Digs
  readonly view: Stage['view']
  private readonly grass: Grass | undefined
  /** Where people have been. */
  private readonly trails: Trails | undefined
  /** What pushes grass and leaves besides the wind. */
  readonly forces: Forces | undefined
  private film: Film | undefined
  private falls: Falls | undefined
  private flock: Flock | undefined
  private rays: Rays | undefined
  private mirror: Mirror | undefined
  /** Only in a mission that hides what nobody has seen. */
  mist: Mist | undefined
  /** No shader uses it. */
  private readonly camera = new OrthographicCamera()
  private readonly horizon = uniform(1)
  /** The whole world is seen, 0 to 1. */
  private readonly whole = uniform(0)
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
    this.depth = new Depth(own.relief)
    this.smoke = new Smoke(this.wind, this.side)
    this.shadow = new SunShadow(renderer, this.air, own)
    this.water = new Water(
      this.air,
      level,
      point => view.toward(point),
      this.horizon.mul(view.back)
    )
    this.clouds = new Clouds(this.air)
    this.sight = new Sight(this.air, view, this.region, this.clouds)
    this.heaven = new Heaven(renderer, this.air, view, this.region, level, (colour, sky) =>
      // As sharp as what the camera looks at, and see `isSky`
      both(vec4(colour, 1), vec4(1, sky.negate(), 0, 1))
    )
    this.heaven.mesh.renderOrder = PASS.behind
    if (level !== 'low') this.wakes = new Wakes(stage, this.water, this.air)
    this.lamps = new Lamps(renderer, own.lamps, this.clouds.sunlit)
    this.materials = new Materials(stage, this.air)
    this.painters = new Painters(this.materials, error => game.complain(error, '2D-HD'))
    this.water.materials = this.materials
    this.view = stage.view
    this.digs = new Digs(stage, this.air, this.materials, this.smoke)
    this.materials.digs = this.materials.making.digs = this.digs
    this.water.light = this.light
    this.materials.weather = this.weather
    this.materials.gust = place => this.wind.gust(place).div(this.wind.strength.max(0.1))
    if (own.grass) {
      this.trails = new Trails(stage)
      this.forces = new Forces(stage)
      this.wind.forces = this.forces
      const { air, materials, trails, forces } = this
      this.grass = new Grass(stage, this, air, materials, trails, forces, own.grass)
    }
    const { clouds, heaven, water, materials } = this
    const paint = (error: unknown) => {
      game.complain(error, '2D-HD')
      return paintPictures()
    }
    this.others.push(
      pictures()
        .catch(paint)
        .then(painted => {
          for (const one of [clouds, heaven, water, materials]) one.fill(painted)
        })
    )
    this.normal = game.view('view_settings', game.engine.address('vconfig_dat_mem'))
    this.air.show(PLAIN)
  }

  /**
   * Another mission begins, or this look is new in one. The landscape is known. `goesOn`: only the level is another,
   * so the hour stays.
   */
  async mission(goesOn = false): Promise<void> {
    this.still = this.land.reach = 0
    this.heaven.mission(this.stage.game.globals.level_number)
    this.digs.mission()
    this.trails?.mission()
    this.forces?.mission()
    this.hides(this.stage.ground.fog)
    this.mist?.mission()
    const { game, files, colours } = this.stage
    this.clouds.mission(game.globals.level_number + 1)
    const hues = await huesOf(files, colours)
    this.air.show(PLAIN)
    this.heaven.dye(hues)
    this.day.mission(hues, game.state.turn, this.stage.sky, goesOn)
    const { level_number } = game.globals
    this.weather.mission(level_number, colours.bank, this.stage.looks.hdWeather, this.air)
  }

  /** This mission hides what nobody has seen, or not. Shaders with mist are built after that. */
  hides(what: boolean): void {
    if (what === Boolean(this.mist)) return
    this.mist?.dispose()
    this.mist = what
      ? new Mist(this, this.air, this.level, place => this.clouds.billow(place))
      : undefined
  }

  /** What draws passes of its own, by the names of the files. For measuring. */
  get drawers(): Record<string, object | undefined> {
    const { trails, forces, shadow: sun, lamps, heaven, flock, rays, film } = this
    return { trails, forces, sun, lamps, heaven, flock, rays, film }
  }

  /** The mesh of the sky, for the scene of the world. */
  get sky(): Mesh {
    return this.heaven.mesh
  }

  dispose(): void {
    this.shadow.dispose()
    this.depth.dispose()
    this.smoke.dispose()
    this.lamps.dispose()
    this.heaven.dispose()
    this.water.dispose()
    this.wakes?.dispose()
    this.painters.stop()
    this.materials.dispose()
    this.grass?.dispose()
    this.trails?.dispose()
    this.forces?.dispose()
    this.clouds.dispose()
    this.flock?.dispose()
    this.film?.dispose()
    this.rays?.dispose()
    this.falls?.dispose()
    this.mist?.dispose()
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
    this.still = 0
    this.film?.dispose()
    this.flock?.dispose()
    this.rays?.dispose()
    this.falls?.dispose()
    const { renderer, view } = this.stage
    const { air, region, sight, heaven } = this
    const distances = world.textures[1]!
    const flock = new Flock(renderer, view, sight, heaven, region, distances, this.level)
    this.flock = flock
    const own = LEVELS[this.level]
    this.rays = own.rays
      ? new Rays(renderer, air, view, this.clouds, heaven, distances, own.rays)
      : undefined
    this.mirror = new Mirror(view, world, this.level, this.water.waves, (slope, place) =>
      flock.before(heaven.colour(region.mirrored(slope).toVar()), place)
    )
    this.falls = new Falls(
      this.stage,
      this.weather,
      air,
      this.wind,
      distances,
      place => this.clouds.billow(place),
      this.level
    )
    this.film = new Film(renderer, air, world, own, this.mirror, flock, this.rays)
    return world
  }

  /** The finished colours, for the last step: in one shader, or in three that are quicker together. After `target`. */
  get finished(): Pick<Film, 'shown' | 'sets' | 'fits' | 'split'> {
    return this.film!
  }

  /** The land that water can come to, as the world has it. The last step finds the pixels there that mirror. */
  shores: { geometry: BufferGeometry; vertexNode: Node<'vec4'> } | undefined

  /** `isEnlarged`: the window has more pixels, and the last step reads between those of the world. */
  setSize(width: number, height: number, isEnlarged: boolean): void {
    if (this.pixels !== width * height) this.still = 0
    this.pixels = width * height
    this.film?.setSize(width, height, isEnlarged)
    this.flock?.setSize(width, height)
    this.rays?.setSize(width, height)
  }

  /** A new picture begins, after `View.look` and before the layers. */
  look(moment: Moment, { hdBlur, hdGlow, hdWeather }: Looks): void {
    const { camera, screen, dt, turnPart } = moment
    const { stage, air, region, shadow, lamps, heaven, film, depth } = this
    const { view, game } = stage
    const { frame_counter: tick } = game.globals
    const seconds = (tick + moment.tickPart) / 40
    const { weather, rests, land } = this
    region.look(view)
    const { x, y } = view.camera.value
    this.find(x / 2, y / 2, dt)
    const { shownTurn, stands } = stage.things
    // The clock runs on in a pause
    const turns = shownTurn + (stands ? 1 : turnPart)
    const match = game.globals.session_flags & NETWORK ? turns / 12 : undefined
    // A map of shadows that stays must meet the same sun as before
    const isNew =
      rests.hasShadows && this.day.look(seconds, game.state.turn, stage.sky, air, heaven, match)
    if (isNew) weather.takes(air)
    weather.strength = stage.sky.wind
    this.digs.look(turnPart)
    this.mirror?.look(screen.panel / screen.width, screen.width * screen.scale, turns)
    shadow.look(land, x / 2, y / 2, view.right.value)
    lamps.look(land, x / 2, y / 2)
    lamps.begin(x, y, tick)
    // Seen from far above a closed layer would hide the land
    const open = ramp(OPENS, view.out)
    weather.look(turns / 12, hdWeather, air, open)
    this.falls?.look(screen, seconds)
    this.wind.look(weather.blown, view.right.value, weather.wind)
    /** How large all is, beside the normal view. */
    const size = ((camera.scale / this.normal.scale) * EYE) / view.back.value
    // How close the camera is: 0 in the normal view, 1 twice as close
    const close = Math.min(Math.max(size - 1, 0), 1)
    this.water.look(turns, view.right.value, close)
    this.water.mirrors.value = 1 - ramp(MIRRORS, view.out)
    this.water.high.value = ramp(SMOOTH, view.out)
    this.clouds.look(view.camera.value, dt)
    heaven.look(camera, dt, (view.zoom.value.y * screen.height * screen.scale) / 5)
    this.still = heaven.stands ? this.still + 1 : 0
    this.rays?.look(region, view, rests.hasRays)
    const { value: sun } = air.toSun
    const [right, up] = [view.right.value, view.up.value]
    this.front.value = sun.x * right.z - sun.z * right.x
    this.side.value.set(sun.dot(right), Math.max(sun.dot(up), 0.3)).normalize()

    this.mist?.look(game, seconds, dt, ramp(MIRRORS, view.out))
    this.grass?.look(moment, size)

    const back = view.back.value
    const horizon = region.horizon / back
    this.horizon.value = horizon
    this.whole.value = ramp(WHOLE, view.out)
    if (!film) return
    const from = SHARP[0] + (SHARP[1] - SHARP[0]) * close
    film.sharp.value.set(0.3 * close, 0.8 * close, from, Math.max(horizon, from + 0.1))
    // Nothing above this row of the picture is so far away
    film.top = close ? 1 : region.rowOf(view, from * back)
    film.left = screen.panel / screen.width
    const high = Math.max(-Math.log2(size) / GONE, 0)
    const less = Math.max(1 - high, 0) ** 2
    film.soft.value = (FAR + (CLOSE - FAR) * close) * less * hdBlur
    film.glow.value = 0.75 * hdGlow
    film.stars = heaven.isStarry
    const { overcast, heat } = weather.now
    film.heat.value = warmth(this.materials.isDesert, stage.sky.hour, overcast, heat)
    // All its waves fit into this time, so nothing jumps when it begins anew
    film.time.value = seconds % (200 * Math.PI)
    depth.steep.value = RELIEF[0] + (RELIEF[1] - RELIEF[0]) * close
    this.solid.value = SOLID + (SANDED - SOLID) * weather.now.dust * (1 - open)
    const last = Math.max(HAZE[1], ((horizon - 1) * back) / 256)
    this.haze.value.set((HAZE[0] * last * (1 - weather.now.near * (1 - open))) / HAZE[1], last)
  }

  /** Builds the shaders of all but the world, which the scene of the world does. */
  async prepare(): Promise<void> {
    await this.trails?.prepare(this.camera)
    await this.forces?.prepare(this.camera)
    await this.shadow.prepare(this.camera)
    await this.lamps.prepare(this.camera)
    await this.heaven.prepare(this.camera)
    await this.flock?.prepare(this.camera)
    await this.rays?.prepare(this.camera)
    await this.film?.prepare(this.camera)
  }

  /**
   * The land in the maps of shadows and lamps stays while nearly all that is seen is in it, and only what has changed
   * needs them anew. `x` and `y`: the camera, in camera units.
   */
  private find(x: number, y: number, dt: number): void {
    const { region, rests, land, mapped } = this
    const [middleX, middleY] = [x + region.middleX, y + region.middleZ]
    const gone = Math.hypot(middleX - mapped.x, middleY - mapped.y)
    rests.begin(dt, land.reach === region.reach && gone < LEAVES * region.reach)
    if (rests.hasShadows) {
      mapped.x = middleX
      mapped.y = middleY
      land.reach = region.reach
    }
    land.middleX = mapped.x - x
    land.middleZ = mapped.y - y
  }

  /** While the camera stands a picture has a part of the clouds, the one of this number. But a flash is not slow. */
  private get part(): number | undefined {
    return this.still < 2 || this.air.strike.value.y > 0 ? undefined : this.rests.count
  }

  /** What the world needs before it is drawn. After the layers. */
  before(): void {
    const { camera, rests, part } = this
    const { isDue, hasShadows } = rests
    if (isDue) {
      this.trails?.draw(camera)
      this.forces?.draw(camera)
    }
    if (hasShadows) this.shadow.draw(camera)
    if (isDue || hasShadows) this.lamps.draw(camera)
    this.heaven.draw(camera, isDue)
    if (isDue || part === undefined) this.flock?.find(camera, part)
  }

  /** What is worked out from the world. */
  after(): void {
    const { camera, rests, part } = this
    const { left } = this.film!
    const mirrors = this.water.mirrors.value > 0
    if (rests.isDue || part === undefined) this.flock?.draw(camera, left, mirrors, part)
    this.rays?.draw(camera, left, this.still < 2)
    this.film!.draw(camera)
    rests.end()
  }

  /** From the eye to a flat place, see `View.toward`. */
  readonly toward = (point: Node<'vec3'>): Node<'vec3'> => this.stage.view.toward(point)

  /** What the engine has just shown comes softly, in place of all at once. */
  private comes(shown: Node<'vec3'>, point: Node<'vec3'>): Node<'vec3'> {
    if (!this.mist) return shown
    return this.mist.out(shown, point.xz.div(256).add(this.stage.view.camera.div(512)))
  }

  /** How light it is there: far out the world has a side toward the sun and one in the shade. */
  private sided(point: Node<'vec3'>): Node<'float'> {
    const up = upAt(point, this.stage.view.radius)
    const lit = dot(up, this.air.toSun)
      .smoothstep(-0.25, 0.5)
      .mul(1 - SHADY)
      .add(SHADY)
    return mix(1, lit, this.whole)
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
    // Under a cloud the sky gives less light as well
    const open = this.open(normal).mul(near.a.mul(0.4).add(0.6))
    return air.light.mul(sun).add(open).mul(this.sided(point)).add(this.tamed(near.rgb))
  })

  /** The light that comes back from the ground, and how much of it shines. */
  fromLand(
    own: Node<'vec3'>,
    light: Node<'vec3'>,
    ground: Ground,
    point: Node<'vec3'>,
    distance: Node<'float'>
  ): Node<'vec4'> {
    const dense = this.grass?.density(distance) ?? float(0)
    return this.materials.shown(own, light, ground, this.stage.view.toward(point), dense)
  }

  /**
   * A place on a model in all its light. `own` is its colour, `normal` is rounded toward its neighbours, `skin` and `relief` are what is painted
   * on it, and `free` is how much of the sky it sees past the other parts of its model.
   */
  readonly onModel = (
    own: Node<'vec3'>,
    point: Node<'vec3'>,
    normal: Node<'vec3'>,
    free: Node<'float'>,
    skin: Skin
  ): Node<'vec3'> => {
    const { air, shadow, lamps } = this
    const relief = skin.relief().toVar()
    const bent = skin.bent(normal, relief).toVar()
    const near = lamps.light(point, bent).toVar()
    /** How the relief leans out of its form. */
    const tilt = bent.sub(normal.mul(dot(bent, normal))).toVar()
    // A fire runs over the relief like the sun
    If(near.r.max(near.b).greaterThan(LAMP), () => {
      const to = lamps.way(point).toVar()
      const lit = dot(tilt, to.normalize()).mul(ROUGH).add(1).clamp(0.3, 1.7)
      near.rgb.mulAssign(lit)
    })
    const toSun = dot(normal, air.toSun).toVar()
    const cast = shadow.softLight(point, normal).toVar()
    const counts = max(toSun.smoothstep(TURNED, STRAIGHT), cast.y.smoothstep(OWN, OTHER))
    // Leaves are thin: light from behind comes through
    const thin = relief.w.mul(THIN).toVar()
    const reached = mix(1, cast.x, counts).max(thin).mul(near.a)
    // It fades without a step where the shade begins
    const facing = toSun
      .add(AROUND)
      .max(0)
      .div(1 + AROUND)
      .pow(1.5)
    // The relief makes a side lighter and darker in places, but not as a whole: the form comes first
    const rough = dot(tilt, air.toSun).mul(ROUGH).add(1).clamp(0.3, 1.7)
    const open = mix(1 - HIDDEN, 1, free)
      .mul(mix(1 - CRACKS, 1, relief.z))
      .mul(tilt.y.mul(UPWARD).add(1).max(0.3))
      .mul(ALL)
    const sun = mix(facing, THROUGH, thin).mul(reached).mul(rough).mul(GAIN)
    const all = air.light.mul(sun).add(this.open(normal).mul(open)).mul(this.sided(point))
    const light = all.add(this.tamed(near.rgb)).toVar()
    const seen = own.mul(light).toVar()
    weatheredRoof(this.weather, air, seen, light, bent.y, relief.z, free, near.rgb)
    return this.comes(seen, point)
  }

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
  /** Buildings, trees and people fade no more than this in it. */
  private readonly solid = uniform(SOLID)

  /** Far things take the colour of the air, up to `most`. `distance`: see `Entry`. */
  hazed(
    colour: Node<'vec3'>,
    distance: Node<'float'>,
    most: Node<'float'> | number = 1
  ): Node<'vec3'> {
    return mix(colour, this.air.haze, this.hazeAt(distance, most))
  }

  /** How much of it that is. */
  private hazeAt(distance: Node<'float'>, most: Node<'float'> | number): Node<'float'> {
    const { air, haze } = this
    const cells = distance.sub(1).mul(this.stage.view.back.div(256))
    const far = cells.sub(haze.x).div(haze.y.sub(haze.x)).clamp(0, 1).toVar()
    return far.mul(far).mul(air.hazy).min(most)
  }

  /** Ends a shader of something closed. `shine`: so much of its light it gives itself. */
  readonly closed = (
    colour: Node<'vec3'>,
    distance: Node<'float'>,
    shine: Node<'float'> = float(0),
    stands = false
  ): Node<'vec4'> => {
    const most = stands ? this.solid : 1
    const hazed = Fn(() => vec4(this.hazed(colour.toVar(), distance, most), 1))()
    return both(hazed, vec4(distance, shine, 0, 1))
  }

  /** The same for what a mod draws. `adds`: its light comes on top of what is there, and the distance stays. */
  ofMod(
    light: Node<'vec3'>,
    alpha: Node<'float'>,
    distance: Node<'float'>,
    adds: boolean,
    isMultiplied: boolean
  ): Node<'vec4'> {
    const haze = this.hazeAt(distance, this.solid)
    const hazed = mix(light, adds ? vec3(0) : this.air.haze, haze)
    const cover = isMultiplied ? alpha : 1
    const far = adds ? vec4(0) : vec4(distance.mul(cover), 0, 0, alpha)
    return both(vec4(hazed.mul(cover), alpha), far)
  }

  /**
   * For the vertices: all light on a person or an effect but that of its edge, and how much of the haze is
   * before it. `stood` is what `standing` says, `distance`: see `Entry`.
   */
  onCard(stood: Node<'vec4'>, distance: Node<'float'>): Node<'vec4'> {
    const { air, front } = this
    const light = air.light
      .mul(stood.a)
      .mul(front.mul(0.4).add(0.52))
      .add(mix(air.below, air.above, 0.6).mul(1.7))
      .add(stood.rgb)
    return vec4(light, this.hazeAt(distance, this.solid))
  }

  /** A face of a model in the sorted list. */
  private readonly onFace = (entry: Entry): Node<'vec4'> => {
    const { point, distance, pointed } = entry
    return Fn(() => {
      // Faces of models are flat, so their places say which way they look
      const across = vec3(dFdx(point)).toVar()
      const down = vec3(dFdy(point)).toVar()
      const skin = entry.skin()
      const turned = skin.once(entry.turned).toVar()
      const plain = entry.side.toVar()
      const { home, height, much, size } = this.digs.dirtAt(entry.dirt)
      const clings = new Dirt(this, point, home, height, much, size)
      const shown = vec3(0).toVar()
      // The rest of its picture is empty
      If(plain.a.greaterThan(0), () => {
        const colour = toLight(plain.rgb.div(plain.a.max(0.001))).toVar()
        const flat = cross(across, down).toVar()
        const side = flat.div(flat.length().max(0.000001)).toVar()
        side.mulAssign(select(dot(side, this.stage.view.toward(point)).greaterThan(0), -1, 1))
        const free = float(1).toVar()
        If(dot(turned.xyz, turned.xyz).greaterThan(0.2), () => {
          // The back of a leaf or a fence is seen as well
          const own = turned.xyz.normalize().toVar()
          side.assign(own.mul(select(dot(own, side).lessThan(0), -1, 1)))
          free.assign(turned.w)
        })
        const lit = this.onModel(colour, point, side, free, skin).add(colour.mul(pointed))
        const all = lit.toVar()
        If(entry.dirt.greaterThan(0.5), () => {
          const earth = clings.on(side, point.y.sub(home.y).max(0)).toVar()
          all.assign(mix(all, earth.rgb, earth.a))
        })
        shown.assign(this.hazed(all, distance, this.solid))
      })
      return vec4(shown, 1).mul(plain.a)
    })()
  }

  /** All else there: people, effects, marks. */
  private readonly card = (kind: Node<'float'>, entry: Entry): Node<'vec4'> => {
    const { air } = this
    const { point, light, sun, high, isSmoke } = entry
    const strength = kind.sub(SHINES)
    return Fn(() => {
      const plain = entry.seen.toVar()
      const shown = vec3(0).toVar()
      // Half of what is painted are empty texels. They need no light
      If(plain.a.greaterThan(0), () => {
        const colour = toLight(plain.rgb.div(plain.a.max(0.001))).toVar()
        shown.assign(colour)
        If(kind.greaterThanEqual(SHINES), () => {
          // Fire keeps its own colours, only the glow around it is strong. A bolt is brighter than all else
          const strong = colour.mul(mix(colour, vec3(1), 0.3)).mul(strength)
          shown.assign(mix(colour, strong, strength.smoothstep(2.4, 4)))
        })
          // A soul glows a little by itself, in a paler and cooler light than the person had
          .ElseIf(kind.equal(SOUL), () => {
            const bright = dot(colour, vec3(0.3, 0.6, 0.1))
            shown.assign(mix(colour, SPIRIT.mul(bright), 0.45).mul(1.5).add(SPIRIT.mul(0.12)))
          })
          .ElseIf(kind.greaterThan(AS_IT_IS).and(kind.lessThan(DARK)), () => {
            // Smoke is darker below. The feet of people are in the shadow of the ground
            const smoke = high.div(40).clamp(0, 1).mul(0.6).add(0.55)
            const feet = select(kind.equal(STANDS), high.div(4).clamp(0, 1).mul(0.35).add(0.65), 1)
            shown.assign(colour.mul(light.rgb).mul(select(isSmoke, smoke, feet)))
            // The edge toward the sun has light of its own, so that dark hair and cloth have it too
            If(kind.equal(STANDS).and(sun.greaterThan(SHADE)), () => {
              const edge = air.light.mul(sun).mul(entry.rim())
              shown.addAssign(edge.mul(colour.mul(0.6).add(0.08)))
            })
          })
        If(kind.greaterThan(AS_IT_IS).and(kind.equal(SOUL).not()), () => {
          shown.assign(mix(shown, air.haze, light.a))
          if (this.mist) shown.assign(this.comes(shown, point))
        })
      })
      return vec4(shown, 1)
        .mul(plain.a)
        .mul(select(isSmoke, 0.72, 1))
    })()
  }

  /** As `sorted`, for a person who is only his picture. */
  readonly person = (kind: Node<'float'>, entry: Entry): Node<'vec4'> => {
    const all = this.card(kind, entry).toVar()
    return both(all, vec4(entry.distance, 0, 0, 1).mul(all.a))
  }

  /** People, effects and all else in the sorted list. */
  readonly sorted = (kind: Node<'float'>, entry: Entry): Node<'vec4'> => {
    const all = Fn(() => {
      const shown = vec4(0).toVar()
      // A branch, because `select` would work out both. The whole entry is of one kind
      If(kind.equal(SIDE), () => void shown.assign(this.onFace(entry))).Else(() => {
        shown.assign(this.card(kind, entry))
      })
      return shown
    })().toVar()
    const isSoul = kind.equal(SOUL)
    const shine = select(
      kind.greaterThanEqual(SHINES),
      kind.sub(SHINES).mul(0.35).min(1),
      select(isSoul, 0.2, 0)
    )
    // A soul is as sharp as its own place, not as the sky that one sees through it. So is a sail before the water,
    // or a part of the water's number would be left there: then the sail would mirror, or be sky with clouds
    const isBefore = kind
      .equal(SIDE)
      .and(this.region.isOver(this.stage.view.slopeAt(screenUV), this.region.waves).not())
    const cover = select(isSoul.or(isBefore), all.a.mul(4).min(1), all.a)
    return both(all, vec4(entry.distance, shine, 0, 1).mul(cover))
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
