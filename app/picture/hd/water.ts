/**
 * The water of 2D-HD: the original's picture of the sea in modern light, and waves at the shore. All of it
 * is worked out for whole texels of the land, so foam, glints and wet sand are clean squares.
 */
import {
  dot,
  float,
  floor,
  Fn,
  If,
  max,
  mix,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  Color,
  DataTexture,
  type Node,
  RepeatWrapping,
  type Texture,
  type VarNode,
  Vector2,
} from 'three/webgpu'
import { INLAND } from '../bake.ts'
import type { HdLevel } from '../../parts.ts'
import type { Colours } from '../colours.ts'
import { crisp, Slope, withCopies } from '../crisp.ts'
import { MAP } from '../ground.ts'
import { toLight } from './light.ts'
import { type Materials, seenAlone } from './ground.ts'
import { mirrors } from './mirror.ts'
import type { Air } from './moods.ts'
import { Shore } from './shore.ts'
import { chancePicture } from './smoke.ts'

/** What each level leaves out: what lies on the floor of the sea and its colour by depth, the second layer of small waves, glints of the sun, and waves that roll in. */
const LEVELS = {
  high: { floor: 2, layers: 2, glints: true, rolls: true },
  medium: { floor: 1, layers: 1, glints: true, rolls: true },
  low: { floor: 0, layers: 1, glints: false, rolls: false },
} satisfies Record<HdLevel, object>
/** Texels of the land along each side of a cell. */
const TEXELS = 32
/** The ground at the shore rises so many rows with each texel. */
const RISES = 2.5
/** The sky lies fully in water that is seen more flatly than this: 1 less the sine of the angle. */
const STEEPEST = 0.86
/** Waves follow so much of the painted edge, or each of its small islands would have foam. */
const CALMER = 0.2
/** How the detail moves the rows, as in `Painter`: per row, and the least and most of it. */
const DETAIL = { grows: 3, less: 64, least: 320, most: 1024 }
/**
 * The floor of the sea, in cells from the shore: how wide the shelf is, where the sea is as deep as anywhere,
 * and how deep the shelf ends, 0 to 1. Its banks and hollows repeat after so many cells.
 */
const FLOOR = { shelf: 1.8, falls: 6.2, most: 0.2 }
const BROAD = 32
/**
 * How often the pictures of what lies on the floor cover the map: ripples, stones and weed, and the net of light.
 * Whole numbers, because places on the map begin again at its edge.
 */
const ON_FLOOR = { ripples: 67, weed: 7, light: 58 } as const
/** With less of its light left the floor is not seen. */
const UNSEEN = 0.001
/** A sea as bright as this is clear. */
const CLEAR = 0.034
/** Turns until a streak of water that runs off begins again. */
const FLOWS = 26
/** How steep flecks of foam are at their edges. */
const RELIEF = 2.4
/** New land looks as if it lay in this row while the sea has not run off. */
const UNDER = 75
/** The sand shows through the water up to so many texels from the shore. */
const SHALLOW = 80
/** Turns of the game between two waves, the texels between them, and how far they run up. */
const [EVERY, APART, RUNS] = [66, 88, 10]
/** A wave begins as a low swell so many texels from the shore, there it rises, and there it breaks. */
const [SWELL, CRESTED, COAST] = [236, 84, 40]
/** Turns of the game that count, so that numbers stay small. */
const PERIOD = EVERY * 1024
/** The picture of the small waves covers four cells. */
const [WAVES, WAVE_CELLS] = [128, 4]
/** How often it lies on the map in the second layer, which is larger and turned. */
const WIDER = 12 / MAP
/** Cells that each layer moves in a turn, across and down. */
const DRIFT = [
  [0.018, 0.006],
  [-0.011, 0.014],
] as const
/**
 * The glitter of the sun. The owner likes it as it is, so a test holds these numbers. Dashes: grids of places
 * over each other, places along a cell in each, how many of them shine, their width and length as parts of a
 * cell, how much shorter they are in the normal view, and turns between two flashes of a place. Between them so
 * many of the grains of sand.
 */
export const GLITTER = {
  layers: 5,
  places: 5,
  many: 0.42,
  rows: 30,
  longer: 5,
  short: 0.6,
  beat: 7,
  grains: 0.6,
} as const
/**
 * The sea from high above, where one sees no wave by itself. How much brighter it is where wind makes it rough, and
 * how much more of its own hue calm water has. The sun in it: a wide glow and its bright middle, each with how narrow
 * and how strong it is, and how narrow the place is where it glitters.
 */
const ABOVE = {
  rough: 0.9,
  hue: 0.45,
  glow: [40, 0.02],
  middle: [260, 0.12],
  glitters: 110,
} as const
/**
 * Soft chance lies on the map in these ways: so often, and turned, or its squares would show. Whole numbers, so
 * that it goes on at the edges of the map. And how much each counts.
 */
const PATCHES = [
  [1, 1, 0.55],
  [-2, 5, 0.3],
  [17, 9, 0.15],
] as const
/** Rows of the ground that are sea and sand, and the darkness of flat ground. */
const [SEA, SAND, EVEN] = [[68, 82], [150, 170], 128] as const
/** A sea with so much more red than green is lava. The colour of its hottest part, and how it shines. */
const [REDDER, HOT, SHINES] = [3, [1.3, 0.4, 0.04], 1.15] as const
/** So much of the sky's own hue is seen in the water. The rest is only its brightness. */
const HUE = 0.2

/** What the water has to know of a pixel. */
export interface Pixel {
  /** The land there, already in its light. */
  land: Node<'vec3'>
  /** How much of the pixel is water, 0 to 1. */
  wet: Node<'float'>
  /** All light on it, and its flat place. */
  light: Node<'vec3'>
  point: Node<'vec3'>
  /** Place on the map, in cells. */
  cells: Node<'vec2'>
  /** What the land there says in its shine: it stays where no water is. */
  shine: Node<'float'>
  /** 0 where nobody has been and mist lies on it, up to 1. */
  open: Node<'float'> | undefined
}

/** What is known of a pixel once the pictures are read. */
interface Place extends Pixel {
  /** How far `cells` goes from one pixel to the next. */
  slope: Slope
  /** The middle of its texel, in cells. */
  at: Node<'vec2'>
  /**
   * Texels to the shore, less than 0 on land: to a calm line in the edge that is painted there, and to the
   * smooth shore of the heights.
   */
  away: Node<'float'>
  far: Node<'float'>
  /** 0 where the sand shows through, 1 where it is too deep for that. */
  deep: Node<'float'>
  /** How open the beach is to the waves, 0 to 1. */
  beach: Node<'float'>
  /** From the eye to it, see `View.toward`. */
  look: Node<'vec3'>
  /** The small waves: how steep across and down, holes in foam, height. */
  first: Node<'vec4'>
  second: Node<'vec4'>
}

export class Water {
  readonly shore = new Shore()
  private readonly air: Air
  private readonly level
  readonly waves = withCopies(new DataTexture(paintWaves(), WAVES, WAVES))
  private readonly chance = withCopies(chancePicture(256, 5))
  private readonly toward: (point: Node<'vec3'>) => Node<'vec3'>
  private readonly horizon: Node<'float'>
  /** Counts the waves that have come, with the part of the next one. */
  private readonly tide = uniform(0)
  private readonly drift = DRIFT.map(() => uniform(new Vector2()))
  /** Dashes change with it, and so much of their length is seen. */
  private readonly beat = uniform(0)
  /** How far the grains that glitter are turned, in radians. */
  private readonly turn = uniform(0)
  /** Sand has the same grains. */
  materials: Pick<Materials, 'glitter'> | undefined
  private readonly long = uniform(1)
  /** To the right on the map. */
  private readonly across = uniform(new Vector2())
  /** On the map, toward the sun. */
  private readonly sunward = uniform(new Vector2())
  /** The sea of the landscape, and where the sand shows through. */
  private readonly sea = tone()
  private readonly shallow = tone()
  /** The sand on the floor of the sea. */
  private readonly floorSand = tone()
  /** The sea, as bright as it can be. */
  private readonly hue = tone()
  /** The first row of the ground that is land. */
  private readonly land = uniform(0)
  /** 1 where the sea is of lava. */
  private readonly molten = uniform(0)
  private readonly foam = tone()
  /** All light on a place with this normal. */
  light: ((point: Node<'vec3'>, up: Node<'vec3'>) => Node<'vec3'>) | undefined
  /** How fast light gets lost in the water. */
  private readonly murky = uniform(8)
  /** 1 while land has just come out of the sea or gone under. */
  private readonly floods = uniform(0)

  /** `toward`: from the eye to a place, as `View.toward`. `horizon`: how far it is, in the same units. */
  constructor(air: Air, level: HdLevel, toward: Water['toward'], horizon: Node<'float'>) {
    this.air = air
    this.level = LEVELS[level]
    this.toward = toward
    this.horizon = horizon
    this.waves.wrapS = this.waves.wrapT = RepeatWrapping
    this.waves.anisotropy = 2
    this.waves.needsUpdate = true
  }

  dispose(): void {
    this.waves.dispose()
    this.chance.dispose()
    this.shore.map.dispose()
  }

  /** Another landscape. `land`: the first row of the ground that is land. `sandy`: the sand of its beaches. */
  load(colours: Colours, land: number, sandy: readonly number[]): void {
    this.floorSand.value.set(sandy[0]! / 255, sandy[1]! / 255, sandy[2]! / 255)
    this.land.value = land
    meanOf(colours, SEA, this.sea.value)
    const { r, g, b } = this.sea.value
    // The darker the sea of a landscape, the less one sees in it
    const clear = Math.min(((0.21 * r + 0.72 * g + 0.07 * b) / CLEAR) ** 0.5, 1)
    this.murky.value = 8 / Math.max(clear, 0.2)
    this.molten.value = Number(r > REDDER * g)
    // Foam takes a little of the hue of the water. That of lava is its hottest part
    const most = Math.max(r, g, b, 0.001)
    this.hue.value.setRGB(r / most, g / most, b / most)
    const under = this.hue.value.clone().lerp(new Color(1, 1, 1), 0.55)
    this.floorSand.value.convertSRGBToLinear().multiply(under)
    this.floorSand.value.multiplyScalar(0.28 + 0.52 * clear)
    const sand = meanOf(colours, SAND, this.shallow.value).multiply(this.hue.value)
    sand.lerp(this.foam.value.copy(this.sea.value).multiplyScalar(2.3), 0.7)
    if (this.molten.value) this.foam.value.setRGB(...HOT)
    else this.foam.value.set('#f4f8fa').lerp(this.hue.value, 0.12)
  }

  /** So much is mirrored: from high above less and less, or it would only be blocks. */
  readonly mirrors = uniform(1)

  /** So high is the eye: 0 where one sees each wave, 1 where the sea is one surface. */
  readonly high = uniform(0)

  /** A new picture. `turns`: of the game, with the part of the next one. `close`: 0 in the normal view, up to 1. */
  look(turns: number, right: { x: number; z: number }, close: number): void {
    const now = turns % PERIOD
    this.tide.value = now / EVERY
    this.floods.value = Number(this.shore.active)
    this.beat.value = now / GLITTER.beat
    this.turn.value = now / 14
    this.long.value = GLITTER.short + (1 - GLITTER.short) * close
    this.across.value.set(right.x, right.z)
    this.sunward.value.set(Math.sin(this.air.around), Math.cos(this.air.around))
    for (let i = 0; i < DRIFT.length; i++) {
      const [x, y] = DRIFT[i]!
      this.drift[i]!.value.set((now * x) % MAP, (now * y) % MAP)
    }
  }

  /** More than 0 where waves can reach this corner. For the vertices. */
  near(corner: Node<'vec2'>): Node<'float'> {
    // Water comes on new land at once, and makes it wet from the next turn on
    const { x: flood, y: damp } = texture(this.shore.map, this.shore.placeOf(corner, 1)).level(
      float(0)
    )
    const away = texture(this.shore.map, this.shore.placeOf(corner)).level(float(0)).y
    return max(away.add(INLAND), damp, flood)
  }

  /** At the centre we read the mean of four dry flags. One wet corner brings it down to 0.75 or less. */
  wets(cell: Node<'vec2'>): Node<'bool'> {
    const middle = this.shore.placeOf(cell.add(0.5), 1)
    return texture(this.shore.map, middle).level(float(0)).z.lessThan(0.875)
  }

  /** For foam on the open water: 0 on land, and the net of foam. `at`: the middle of a texel, in cells. */
  at(at: Node<'vec2'>): { shore: Node<'float'>; net: Node<'float'> } {
    const away = texture(this.shore.map, this.shore.placeOf(at)).level(float(0)).y
    const net = texture(this.waves, at.div(WAVE_CELLS)).level(float(0)).z
    return { shore: away.mul(6).sub(0.5).clamp(0, 1), net }
  }

  /** For the vertex shader: 0 at a corner that is wet because it has just come out of the sea, 1 where it is dry. */
  drained(corner: Node<'vec2'>): Node<'float'> {
    const damp = texture(this.shore.map, this.shore.placeOf(corner, 1)).level(float(0)).y
    return smoothstep(0, 0.3, damp).oneMinus()
  }

  /** 0 where water still stands on new land, 1 on all other ground. */
  dry(cells: Node<'vec2'>): Node<'float'> {
    return smoothstep(0, 0.3, this.floodAt(cells).x).oneMinus()
  }

  /** Water that still stands on new land, how wet that is, and foam: see `Floods`. All 0 most of the time. */
  private floodAt(cells: Node<'vec2'>): Node<'vec4'> {
    return Fn(() => {
      const flood = vec4(0).toVar()
      If(this.floods.greaterThan(0), () => {
        const now = texture(this.shore.map, this.shore.placeOf(cells, 1)).level(float(0))
        flood.assign(now)
      })
      return flood
    })()
  }

  /** The finished light of a pixel at the shore or in the water, and how much it shines by itself. `picture`: of the sea. */
  over(pixel: Pixel, picture: Texture, pixels: boolean): Node<'vec4'> {
    const { cells, land, point } = pixel
    const { level, waves, drift } = this
    const slope = new Slope(cells)
    const at = (pixels ? crisp(cells.mul(TEXELS)).div(TEXELS) : cells).toVar()
    type Way = (cells: Node<'vec2'>) => Node<'vec2'>
    const read = (from: Texture, way: Way, moved: Node<'vec2'> = vec2(0)) =>
      texture(from, way(at.add(moved))).grad(way(slope.across), way(slope.down))
    return Fn(() => {
      const shown = vec4(land, pixel.shine).toVar()
      const own = read(picture, place => place.div(8)).toVar()
      const shore = texture(this.shore.map, this.shore.placeOf(at)).level(float(0)).toVar()
      const far = shore.y.mul(TEXELS).toVar()
      const away = far.toVar()
      const wet = pixel.wet.toVar()
      const [open, beach] = [float(0).toVar(), float(0).toVar()]
      const bump = own.a.mul(255).sub(128).toVar()
      const flood = this.floodAt(at).toVar()
      // So far out it is sea, also where the tile of new land is not painted yet
      wet.assign(wet.max(smoothstep(14, 26, far)))
      // Most of the sea is too far out for the shore
      const isNear = far.lessThan(SWELL + 8).toVar()
      If(isNear, () => {
        const { grows, less, least, most } = DETAIL
        const rough = shore.x.mul(grows).sub(less).clamp(least, most).div(1024)
        // The water on new land falls, so at last it only stands in the cracks
        const row = mix(shore.x, UNDER, flood.x)
        const above = this.land.sub(row).div(RISES)
        const follows = mix(CALMER, 1.6, flood.w)
        const uneven = bump.mul(rough).div(RISES).mul(follows)
        away.assign(mix(above.sub(uneven), far, smoothstep(6, 44, far)))
        const under = away.add(0.5).clamp(0, 1)
        wet.assign(wet.max(select(flood.x.greaterThan(0.01), under, 0)))
        // Pools behind the beach have no waves
        open.assign(smoothstep(0.2, 0.46, shore.w).mul(smoothstep(-16, -5, far)))
        beach.assign(open.mul(shore.z))
      })
      // All other land stays as it is
      const isReached = wet
        .greaterThan(0)
        .or(away.greaterThan(-1))
        .or(beach.greaterThan(0.02))
        .or(flood.y.greaterThan(0.01))
      If(isReached, () => {
        const first = read(waves, place => place.div(WAVE_CELLS), drift[0]).toVar()
        const turned: Way = place => vec2(place.y, place.x.negate()).mul(WIDER)
        const second = level.layers > 1 ? read(waves, turned, drift[1]).toVar() : first.wxzy
        const [deep, foam] = [float(1).toVar(), float(0).toVar()]
        If(isNear, () => {
          if (level.floor) deep.assign(this.depthAt(at, far.div(TEXELS), shore.z))
          // Where it is shallow the sand shows through, less and less with no step
          else deep.assign(smoothstep(-6, SHALLOW, far.add(first.z.sub(0.5).mul(10))))
          // Cliffs, and beaches between two waves: a thin restless line
          const restless = first.x.add(second.y).sub(1).mul(1.5).add(first.z)
          const strength = mix(-2, mix(0.75, level.rolls ? 0.05 : 0.5, shore.z), open)
          const thin = restless.add(strength).sub(away.div(2.4)).mul(4).clamp(0, 1)
          foam.assign(thin.mul(away.add(1).clamp(0, 1)).mul(0.9))
        })
        If(flood.w.greaterThan(0.01), () => {
          // It boils where land breaks through or goes under, most of all along the edge of the water
          const edge = away.abs().div(7).oneMinus().max(0).mul(0.45)
          const spots = first.z.mul(0.55).add(second.z.mul(0.45))
          const boils = spots.add(edge).add(flood.w.mul(0.42)).sub(0.98).mul(7).clamp(0, 1)
          foam.assign(foam.max(boils.mul(wet).mul(0.92)))
        })
        const look = this.toward(point).toVar()
        const waters = { slope, at, wet, away, far, deep, beach, look, first, second }
        const place: Place = { ...pixel, ...waters }
        const seen = this.surface(place, toLight(own.rgb)).toVar()
        const ground = land.toVar()
        If(flood.y.greaterThan(0.01), () => this.drains(place, picture, bump, flood, seen, ground))
        const all = mix(ground, seen, wet).toVar()
        const fold = float(0).toVar()
        const front = float(0).toVar()
        if (level.rolls)
          If(beach.greaterThan(0.02), () => this.roll(place, seen, all, foam, fold, front))
        shown.assign(this.finished(place, all, foam, fold, front))
      })
      return shown
    })()
  }

  /** `all`: water and land without foam. `fold`: see `roll`, and `front`: see `foamUp`. */
  private finished(
    place: Place,
    all: Node<'vec3'>,
    foam: VarNode<'float', Node<'float'>>,
    fold: Node<'float'>,
    front: Node<'float'>
  ): Node<'vec4'> {
    const { molten, level } = this
    const { wet, away, light, point, look, open } = place
    if (open) foam.mulAssign(open)
    const lit = light.toVar()
    if (level.floor > 1)
      If(foam.greaterThan(0.05), () => {
        lit.assign(this.light!(point, this.foamUp(place, front)))
      })
    const white = this.foam.mul(mix(lit, vec3(1), molten))
    const glows = foam.max(wet.mul(0.5)).mul(molten).mul(0.5)
    // A clear mirror at a flat angle, less when looking down. It begins at the shore, not under foam
    const down = look.y.abs().div(look.length()).oneMinus()
    const flat = down.div(STEEPEST).clamp(0, 1)
    const share = mix(0.28, 0.58, flat.pow(4))
      .mul(wet)
      .mul(this.mirrors)
      .mul(open ?? 1)
      .mul(foam.oneMinus())
      .mul(fold.mul(0.55).add(1))
      .mul(
        smoothstep(-1, 110, away)
          .mul(0.5)
          .add(0.5)
          .mul(smoothstep(-1, 12, away))
      )
    const said = select(molten.greaterThan(0), glows, mirrors(share))
    const shine = select(wet.max(foam).greaterThan(0.5), said, place.shine)
    return vec4(mix(all, white, foam.min(0.94)), shine)
  }

  /**
   * How foam lies at a texel: high in the middle of its flecks and low at their edges, from the same picture
   * that says where there is foam. `front`: how much it leans toward the beach there, as the front of a wave.
   */
  private foamUp({ at, first, far, slope }: Place, front: Node<'float'>): Node<'vec3'> {
    const besides = (x: number, y: number) => {
      const place = at.add(vec2(x, y).div(TEXELS)).add(this.drift[0]!)
      return texture(this.waves, place.div(WAVE_CELLS)).level(float(0)).z
    }
    const nearer = (x: number, y: number) =>
      texture(this.shore.map, this.shore.placeOf(at.add(vec2(x, y)))).level(float(0)).y
    const flecks = vec2(besides(1, 0), besides(0, 1)).sub(first.z).mul(seenAlone(slope)).mul(RELIEF)
    const leans = vec2(nearer(1, 0), nearer(0, 1)).sub(far.div(TEXELS)).clamp(-1, 1).mul(front)
    const out = leans.sub(flecks)
    return vec3(out.x, 1, out.y).normalize()
  }

  /**
   * New land from which the water runs off: dark and wet, first with a film of water on it, then with streams
   * in the low places of its picture, at last with threads in the cracks. It dries from the top down.
   */
  private drains(
    { at, away, light, point, first, wet }: Place,
    picture: Texture,
    bump: Node<'float'>,
    flood: Node<'vec4'>,
    seen: Node<'vec3'>,
    ground: Node<'vec3'>
  ): void {
    const damp = flood.y.toVar()
    const high = point.y.div(1100).add(bump.div(380)).mul(damp.oneMinus())
    const soaked = damp.mul(2.2).sub(high).clamp(0, 1).toVar()
    const dark = ground.mul(soaked.mul(0.6).oneMinus()).toVar()
    // The way down, from the heights over two cells
    const row = (x: number, y: number) =>
      texture(this.shore.map, this.shore.placeOf(at.add(vec2(x, y)))).level(float(0)).x
    const falls = vec2(row(-1, 0).sub(row(1, 0)), row(0, -1).sub(row(0, 1)))
      .div(512)
      .toVar()
    const steep = falls.length().toVar()
    const way = falls.div(steep.max(0.001)).div(TEXELS).toVar()
    const moves = smoothstep(0.004, 0.05, steep).toVar()
    // Low places, joined along that way: so a crack is a thread that leads down
    const besides = (texels: number) =>
      texture(picture, at.add(way.mul(texels)).div(8))
        .level(float(0))
        .a.mul(255)
        .sub(128)
    const low = bump.add(besides(3)).add(besides(-3)).add(besides(7)).add(besides(-7)).div(5)
    const film = smoothstep(0.55, 1, damp)
      .mul(smoothstep(0, 0.3, flood.x))
      .mul(26)
    const reach = mix(-70, 6, damp.mul(damp)).add(film).sub(point.y.div(60))
    const stream = smoothstep(-14, 10, reach.sub(low))
      .mul(damp.mul(6).min(1))
      .mul(wet.oneMinus())
      .toVar()
    // Streaks along it that run down: two of them take turns, so nothing is drawn out for long
    const fast = mix(3, 9, smoothstep(0.03, 0.4, steep)).mul(moves)
    const streaks = (turn: Node<'float'>, aside: number) => {
      const runs = turn.mul(fast).toVar()
      const [whole, part] = [runs.floor().toVar(), runs.fract().toVar()]
      const take = (back: number) =>
        texture(
          this.waves,
          at
            .add(aside)
            .add(way.mul(2).mul(float(back).sub(whole)))
            .div(WAVE_CELLS * 0.8)
        ).level(float(0)).z
      return take(-1).mul(part).add(take(0)).add(take(1)).add(take(2).mul(part.oneMinus())).div(3)
    }
    const turn = this.tide
      .mul(EVERY / FLOWS)
      .add(first.w.mul(0.3))
      .toVar()
    const [one, two] = [turn.fract().toVar(), turn.add(0.5).fract().toVar()]
    const share = two.mul(2).sub(1).abs()
    const streak = mix(streaks(two, 0.37), streaks(one, 0), share).toVar()
    // Thin water is clear: the ground is darker and richer in it, and only narrow glints are bright
    const water = dark
      .mul(mix(vec3(1), this.hue, 0.3))
      .mul(streak.mul(0.3).add(0.5))
      .add(seen.mul(0.06))
    const glint = smoothstep(0.74, 0.86, streak).mul(moves).mul(0.4)
    ground.assign(mix(dark, water.add(light.mul(glint)), stream))
    // A little foam where a stream comes into the sea
    const mouth = smoothstep(-9, -1, away)
      .mul(smoothstep(0.5, 0.78, streak))
      .mul(stream)
      .mul(moves)
    ground.assign(mix(ground, this.foam.mul(light), mouth.mul(0.6)))
  }

  /** Water without its foam. `picture`: the original's. */
  private surface(place: Place, picture: Node<'vec3'>): Node<'vec3'> {
    const { air, horizon, level, hue, shallow, molten } = this
    const { light, at, away, far, deep, first, second, look: seen } = place
    const above = this.fromAbove(place).toVar()
    const painted = mix(picture, this.sea, this.high).toVar()
    const darker = far.sub(90).div(140).clamp(0, 1).mul(-0.14).add(1)
    const near = this.high.oneMinus()
    // Three steps of light on the small waves
    const waves = first.x.add(second.x).sub(1).toVar()
    const slope = waves.mul(near).toVar()
    const steps = floor(slope.mul(4.4).add(0.5)).clamp(-2, 2).mul(near).toVar()
    const water = mix(shallow, painted.mul(darker), deep.mul(0.75).add(0.25)).toVar()
    if (level.floor) {
      water.assign(painted.mul(darker))
      If(deep.lessThan(0.97), () => void water.assign(this.through(place, slope, water)))
    }
    // Calm water is dark and deep in its hue
    const calm = mix(
      vec3(1),
      hue.mul(1.3),
      above.x.mul(-1.6).add(0.5).clamp(0, 1).mul(this.high).mul(ABOVE.hue)
    )
    water.mulAssign(calm.mul(above.x.mul(ABOVE.rough).add(1)))
    const lit = water.mul(light).mul(steps.mul(0.075).add(0.92))
    const glows = picture.mul(steps.mul(0.14).add(1)).mul(SHINES)
    // The sky in it: a hint far away and on the crests, bright more than coloured
    const distance = seen.length().div(horizon).toVar()
    const flat = distance.sub(0.55).div(0.45).clamp(0, 1).toVar()
    const sky = mix(air.middle, air.low, flat.add(slope.mul(0.5)).clamp(0, 1)).toVar()
    const mirrored = mix(hue.mul(dot(sky, vec3(0.2126, 0.7152, 0.0722))), sky, HUE)
    const share = flat.mul(flat).mul(0.14).add(0.02).add(steps.max(0).mul(0.03))
    const shown = mix(mix(lit, mirrored, share), glows, molten).toVar()
    shown.addAssign(air.light.mul(above.y.mul(this.sunIn(light)).mul(molten.oneMinus())))
    if (level.glints) {
      const toward = dot(seen.xz.normalize(), this.sunward).max(0)
      // None at the horizon, where they would join into a white band
      const along = toward
        .pow(90)
        .mul(distance)
        .mul(distance)
        .mul(away.sub(10).div(50).clamp(0, 1))
        .mul(smoothstep(0.45, 0.95, flat).oneMinus())
      const path = mix(along, above.z.mul(this.sunIn(light)), this.high).toVar()
      if (this.materials) {
        // Loose groups, where the small waves look toward the sun
        const tilt = vec3(first.y.add(second.x).sub(1), 0, first.x.add(second.y).sub(1))
        const half = air.toSun.sub(seen.normalize()).normalize()
        const many = seenAlone(place.slope).mul(away.sub(4).div(30).clamp(0, 1)).mul(GLITTER.grains)
        const up = vec3(0, 1, 0).sub(tilt.mul(0.5))
        const grain = this.materials.glitter(
          at,
          up,
          half,
          many.mul(molten.oneMinus()).mul(mix(1, above.z, this.high)),
          this.turn
        )
        shown.addAssign(air.light.mul(vec3(1, 0.85, 0.6)).mul(grain))
      }
      If(path.mul(molten.oneMinus()).greaterThan(0.01), () => {
        shown.addAssign(this.dashes(at, path.mul(waves.mul(1.4).add(0.8))).mul(air.light))
      })
    }
    return shown
  }

  /** The sea from high above: how rough it is there, -0.5 to 0.5, how much sun lies in it, and how much it glitters. */
  private fromAbove({ at, slope, look }: Place): Node<'vec3'> {
    return Fn(() => {
      const found = vec3(0).toVar()
      If(this.high.greaterThan(0), () => {
        const rough = PATCHES.map(([x, y, share], i) => {
          const way = (place: Node<'vec2'>) =>
            vec2(place.x.mul(x).sub(place.y.mul(y)), place.x.mul(y).add(place.y.mul(x))).div(MAP)
          const moved = at.add(this.drift[i % 2]!)
          return texture(this.chance, way(moved))
            .grad(way(slope.across), way(slope.down))
            .x.mul(share)
        })
          .reduce((one, two) => one.add(two))
          .sub(0.5)
          .toVar()
        // Where the water throws the sun into the eye. Where it is rough more of it looks there
        const half = this.air.toSun.sub(look.normalize()).normalize()
        const faces = half.y.max(0).toVar()
        const { glow, middle } = ABOVE
        const sun = faces
          .pow(glow[0])
          .mul(glow[1])
          .add(faces.pow(middle[0]).mul(middle[1]))
          .mul(rough.mul(2).add(1).max(0))
        found.assign(vec3(rough.mul(this.high), sun.mul(this.high), faces.pow(ABOVE.glitters)))
      })
      return found
    })()
  }

  /** How much of the sun is in this light, 0 to 1. */
  private sunIn(light: Node<'vec3'>): Node<'float'> {
    const { air } = this
    return light.b
      .sub(air.above.b)
      .div(air.light.b.mul(air.toSun.y).max(0.0001))
      .sub(0.4)
      .clamp(0, 1)
  }

  /**
   * How deep the sea is, 0 to 1, only for the picture: the engine knows no floor. A shelf before flat beaches,
   * then a fall, and broad banks and hollows. `far`: cells to the shore. `flat`: 1 before a beach, 0 at a cliff.
   */
  private depthAt(at: Node<'vec2'>, far: Node<'float'>, flat: Node<'float'>): Node<'float'> {
    const { shelf, falls, most } = FLOOR
    const broad = texture(this.waves, at.div(BROAD)).level(float(0)).w.sub(0.5).toVar()
    const cells = far
      .add(broad.mul(1.6).mul(far.mul(0.5).clamp(0, 1)))
      .max(0)
      .toVar()
    const beach = cells
      .div(shelf)
      .min(1)
      .mul(most)
      .add(smoothstep(shelf * 0.8, falls, cells).mul(1 - most))
    const cliff = smoothstep(0, 2.4, cells)
    return mix(cliff.max(beach), beach, flat)
  }

  /**
   * The floor seen through the water. Light loses the colours that the water has least of, the more the longer
   * its way: over sand it is pale and clear, and `deep` is all that is left out there.
   */
  private through(place: Place, slope: Node<'float'>, deep: Node<'vec3'>): Node<'vec3'> {
    const { hue, floorSand } = this
    const { look, deep: depth } = place
    const down = look.y.abs().div(look.length())
    const long = depth.mul(down.reciprocal().mul(0.35).add(0.65))
    const left = hue.mul(-0.85).add(1.15).mul(long).mul(this.murky).negate().exp().toVar()
    const sand = vec3(floorSand).toVar()
    if (this.level.floor > 1)
      If(max(left.r, left.g, left.b).greaterThan(UNSEEN), () => {
        sand.mulAssign(this.floorAt(place, slope))
      })
    return mix(deep, sand, left)
  }

  /** What lies on the floor of the sea makes its sand so much brighter and darker. */
  private floorAt({ at, light, look, deep, first, slope }: Place, wave: Node<'float'>) {
    // Where the look meets the floor, in whole texels. The small waves shake it a little
    const bends = look.xz.normalize().mul(deep).mul(1.1).add(wave.mul(deep).mul(0.12))
    const place = at.add(bends).mul(TEXELS).floor().add(0.5).div(TEXELS).toVar()
    const near = seenAlone(slope).toVar()
    const grain = texture(this.waves, place.mul(ON_FLOOR.ripples / MAP))
      .level(float(0))
      .toVar()
    const broad = texture(this.waves, place.mul(ON_FLOOR.weed / MAP))
      .level(float(0))
      .toVar()
    const ripples = grain.x
      .sub(0.5)
      .mul(0.55)
      .add(grain.w.sub(0.5).mul(0.3))
      .mul(near.mul(0.7).add(0.3))
    const all = vec3(ripples.add(1)).toVar()
    // Stones and weed in patches, none on the first sand
    const patch = broad.x
      .mul(0.7)
      .add(grain.w.mul(0.42))
      .sub(0.66)
      .mul(smoothstep(0.05, 0.16, deep))
    const weed = vec3(0.3, 0.42, 0.24).mul(grain.w.add(0.4))
    all.mulAssign(mix(vec3(1), weed, patch.mul(12).clamp(0, 0.85)))
    // A slow net of light, where the sun reaches the floor
    const bright = this.sunIn(light)
      .mul(near.mul(0.8).add(0.2))
      .mul(smoothstep(0.01, 0.06, deep))
      .mul(smoothstep(0.12, 0.5, deep).oneMinus())
      .toVar()
    If(bright.greaterThan(0), () => {
      const lines = texture(this.waves, place.mul(ON_FLOOR.light / MAP).add(this.drift[1]!)).level(
        float(0)
      )
      const net = lines.z
        .mul(0.62)
        .add(first.z.mul(0.38))
        .sub(broad.x.mul(0.3).add(0.46))
        .mul(7)
        .clamp(0, 1)
      all.mulAssign(net.mul(bright).mul(0.75).add(1))
    })
    return all
  }

  /**
   * Short flat dashes that lie level in the picture. Each has a place of its own on the map, in one of several
   * grids over each other, and only turns around its middle with the view.
   */
  private dashes(cells: Node<'vec2'>, path: Node<'float'>): Node<'float'> {
    const { across, beat, long } = this
    const share = path.mul(GLITTER.many).max(0.0001).toVar()
    const all = float(0).toVar()
    for (let layer = 0; layer < GLITTER.layers; layer++) {
      const grid = cells
        .mul(GLITTER.places)
        .add(vec2(layer * 0.37, layer * 0.71))
        .toVar()
      const at = grid.floor().toVar()
      const off = grid.sub(at).sub(0.5).div(GLITTER.places).toVar()
      const aside = dot(off, across)
        .abs()
        .mul(GLITTER.rows / GLITTER.longer)
      const above = off.x.mul(across.y).sub(off.y.mul(across.x)).abs().mul(GLITTER.rows)
      If(aside.lessThan(long.mul(0.5)).and(above.lessThan(0.5)), () => {
        const number = at.x
          .mul(12.9898)
          .add(at.y.mul(78.233))
          .add(layer * 31.7)
          .toVar()
        const time = beat.add(number.sin().mul(43.7).fract()).toVar()
        const seed = sin(number.add(time.floor().mul(3.7)))
          .mul(43758.5453)
          .fract()
        // They come and go softly. The more there are, the more of them are weak
        const part = time.fract().toVar()
        const fades = smoothstep(0, 0.3, part).mul(smoothstep(0.7, 1, part).oneMinus())
        all.assign(all.max(seed.sub(share.oneMinus()).div(share).mul(fades)))
      })
    }
    return all.mul(path.add(0.1)).mul(1.3)
  }

  /** The waves at a place: how far the present one has come, its number, and how strong each is there. */
  private wavesAt(at: Node<'vec2'>, beach: Node<'float'>) {
    const turn = at.mul((2 * Math.PI) / MAP).toVar()
    const stretch = sin(turn.x.mul(5).add(turn.y.mul(3)))
      .add(sin(turn.y.mul(6).sub(turn.x.mul(2)).add(1)))
      .mul(0.42)
    const time = this.tide.add(stretch).toVar()
    const strong = (number: Node<'float'>) =>
      sin(turn.x.mul(7).sub(turn.y.mul(4)).add(number.mul(2.4)))
        .add(sin(turn.y.mul(9).add(turn.x.mul(3)).add(number.mul(1.7))))
        .mul(0.4)
        .add(0.66)
        .clamp(0, 1)
        .mul(beach)
    return { part: time.fract().toVar(), wave: time.floor().toVar(), strong }
  }

  /**
   * How wet the sand is at the middle of a texel, in cells: x is 1 where the last wave has just been, less
   * while it dries, and never 0 at the water itself. y is the film of water that a wave leaves behind its edge
   * when it runs back, for some seconds. `uneven` moves the border, -1 to 1.
   */
  readonly wetness = (at: Node<'vec2'>, uneven: Node<'float'>): Node<'vec2'> =>
    Fn(() => {
      const shore = texture(this.shore.map, this.shore.placeOf(at)).level(float(0)).toVar()
      const damp = vec2(0).toVar()
      const far = shore.y.mul(TEXELS)
      If(far.greaterThan(-4 * RUNS).and(far.lessThan(RUNS)), () => {
        // From the smooth shore, so that the strip is as wide everywhere
        const line = far.add(uneven.mul(3)).toVar()
        damp.x.assign(smoothstep(-12, -5, line).mul(0.8))
        if (!this.level.rolls) return
        const open = smoothstep(0.2, 0.46, shore.w).mul(shore.z)
        const { part, wave, strong } = this.wavesAt(at, open)
        const upTo = (reach: Node<'float'>) =>
          smoothstep(-3, 3, line.add(reach.mul(2.2 * RUNS))).toVar()
        const up = part.div(0.24).oneMinus().max(0)
        const own = strong(wave.sub(1)).toVar()
        const now = upTo(own.mul(up.mul(up).oneMinus()))
        const before = upTo(strong(wave.sub(2)))
          .mul(up)
          .mul(0.35)
        const dries = smoothstep(0.35, 1, part).mul(0.5).oneMinus()
        damp.x.assign(damp.x.max(now.mul(dries)).max(before))
        // The film is left where the edge has just been
        const back = smoothstep(0.24, 0.8, part)
        const bare = line.add(own.mul(back.oneMinus()).mul(2.2 * RUNS)).negate()
        const fresh = smoothstep(-4, 1, bare).mul(smoothstep(4, 20, bare).oneMinus())
        damp.y.assign(now.mul(fresh).mul(smoothstep(0.75, 1, part).oneMinus()))
      })
      return damp
    })()

  /**
   * One wave comes to the beach while the one before it runs up the sand and back. Each stretch of the
   * coast has its own time, and waves are strong in some places and missing in others.
   */
  private roll(
    place: Place,
    seen: Node<'vec3'>,
    all: Node<'vec3'>,
    foam: Node<'float'>,
    fold: Node<'float'>,
    front: Node<'float'>
  ): void {
    const { land, away, wet, beach, at, first, second } = place
    const { part, wave, strong } = this.wavesAt(at, beach)
    const shore = away.add(second.z.sub(0.5).mul(6)).toVar()
    const lace = first.z

    // The nearest of the waves that come, one behind the other: how far it has passed this place, and how far
    // it still is from the shore
    const along = shore.div(APART).add(part).sub(1).toVar()
    const isNext = along.fract().greaterThan(0.5).toVar()
    const number = along
      .floor()
      .add(select(isNext, 1, 0))
      .toVar()
    const behind = along.sub(number).mul(APART).toVar()
    const from = shore.sub(behind).toVar()
    const comes = strong(wave.add(number))
      .mul(smoothstep(CRESTED, SWELL, from).oneMinus())
      .mul(select(number.lessThan(0), 0, 1))
      .toVar()
    // Far out only a swell: a wide soft fold with a light side and a dark one, that also bends the mirror
    const near = smoothstep(COAST, CRESTED, from).oneMinus().toVar()
    const side = (middle: number, wide: number) =>
      behind.sub(middle).div(wide).pow(2).mul(-0.5).exp()
    fold.assign(side(11, 11).sub(side(-12, 12)).mul(comes).mul(wet).mul(near.mul(0.8).oneMinus()))
    // Near the beach it rises: a dark hollow, the bright crest, and at last it breaks
    const passed = behind.add(0.5).clamp(0, 1).toVar()
    const crest = passed.mul(near.mul(2).add(4).sub(behind).clamp(0, 1))
    const hollow = passed.oneMinus().mul(smoothstep(-5, -1, behind))
    const steep = crest.mul(0.42).sub(hollow.mul(0.22)).mul(near)
    all.mulAssign(steep.mul(comes).mul(wet).add(fold.mul(0.36)).add(1))
    const breaks = smoothstep(0.5, 0.82, from.div(APART).oneMinus()).mul(comes).toVar()
    // Where a wave is weak it has more holes, and at its ends it is only flecks
    const weak = smoothstep(0.05, 0.5, breaks).oneMinus()
    const gaps = weak.mul(second.z.mul(0.7).add(0.65)).add(0.12)
    const trail = lace.sub(behind.div(breaks.mul(27).add(4))).sub(gaps)
    const breaking = passed.mul(trail.mul(8).add(0.5).clamp(0, 1))
    foam.assign(foam.max(breaking.mul(wet).mul(0.9)))
    // The front of the wave falls toward the beach, its back slowly the other way
    front.assign(passed.mul(behind.div(5).oneMinus().clamp(-0.25, 1)).mul(breaks))
    If(shore.lessThan(2 * RUNS + 24), () => {
      // The wave before it: up the sand and back
      const before = strong(wave.sub(1)).toVar()
      const up = part.div(0.24).oneMinus().max(0)
      const back = smoothstep(0.3, 0.85, part).toVar()
      const reach = up.mul(up).oneMinus().mul(back.oneMinus()).mul(before).mul(RUNS)
      const inside = shore.add(reach).toVar()
      const covered = inside.add(0.5).clamp(0, 1).toVar()
      const dry = wet.oneMinus().mul(before.mul(3).min(1)).toVar()
      const film = covered.mul(back.oneMinus()).mul(dry)
      all.assign(mix(all, seen.mul(0.55).add(land.mul(0.3)), film.mul(0.75)))
      // Its foam is a net at first. That tears while the water goes back, and the edge goes last
      const net = inside.div(15).add(part.mul(0.85)).sub(0.12)
      const rim = inside.div(2.6).add(back.mul(1.1)).sub(0.62)
      const most = lace.sub(net.min(rim)).sub(before.mul(3).oneMinus().max(0))
      foam.assign(foam.max(covered.mul(most.mul(8).add(0.5).clamp(0, 1)).mul(0.94)))
    })
  }
}

const tone = () => uniform(new Color()) as unknown as Node<'vec3'> & { value: Color }

/** The mean colour of these rows of the ground, as light. */
function meanOf(colours: Colours, [from, to]: readonly [number, number], out: Color): Color {
  const [heights, slopes] = [colours.file('bigf0'), colours.file('cliff0')]
  const sum = [0, 0, 0]
  for (let row = from; row < to; row++) {
    const pixel = colours.pixels[slopes[heights[(row << 8) + EVEN]!]!]!
    for (let part = 0; part < 3; part++) sum[part]! += (pixel >> (8 * part)) & 255
  }
  const [red, green, blue] = sum.map(part => part / (to - from) / 255)
  return out.set(red!, green!, blue!).convertSRGBToLinear()
}

/**
 * Small waves that go on at the edges of the picture: how steep they are across and down, spots for the
 * holes in foam, and the height.
 */
export function paintWaves(): Uint8Array {
  // The same numbers each time
  let number = 7
  const chance = () => (number = (number * 16807) % 2147483647) / 2147483647
  const waves = Array.from({ length: 26 }, () => {
    // Most go the same way, so their crests are long
    const [way, size] = [(chance() - 0.5) * 1.5, 4 + 11 * chance()]
    const [x, y] = [Math.round(size * Math.sin(way)), Math.round(size * Math.cos(way))]
    return { x, y, start: chance() * 2 * Math.PI, high: 1 / (3 + Math.hypot(x, y)) }
  })
  const spots = Array.from({ length: 90 }, () => [chance() * WAVES, chance() * WAVES] as const)
  /** Down, across, holes and height. */
  const parts = [0, 1, 2, 3].map(() => new Float32Array(WAVES * WAVES))
  const [down, across, holes, height] = parts as [
    Float32Array,
    Float32Array,
    Float32Array,
    Float32Array,
  ]
  for (let i = 0; i < WAVES * WAVES; i++) {
    const [column, line] = [i % WAVES, Math.floor(i / WAVES)]
    for (const { x, y, start, high } of waves) {
      const at = (2 * Math.PI * (x * column + y * line)) / WAVES + start
      across[i]! += x * high * Math.cos(at)
      down[i]! += y * high * Math.cos(at)
      height[i]! += high * Math.sin(at)
    }
    // Between two spots is foam, around each is a hole
    let [near, next] = [Infinity, Infinity]
    for (const [x, y] of spots) {
      const [wide, high] = [Math.abs(column - x), Math.abs(line - y)]
      const far = Math.hypot(Math.min(wide, WAVES - wide), Math.min(high, WAVES - high) * 1.4)
      if (far < near) [near, next] = [far, near]
      else if (far < next) next = far
    }
    holes[i] = 1 / (1 + (next - near) * 0.45)
  }
  const out = new Uint8Array(4 * WAVES * WAVES)
  parts.forEach((values, part) => {
    const mean = values.reduce((sum, value) => sum + value) / values.length
    const wide = Math.sqrt(
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
    )
    values.forEach((value, i) => {
      out[4 * i + part] = Math.min(Math.max(127.5 + ((value - mean) / wide) * 52, 0), 255)
    })
  })
  return out
}
