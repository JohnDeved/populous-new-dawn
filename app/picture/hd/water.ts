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
import { Color, DataTexture, type Node, RepeatWrapping, type Texture, Vector2 } from 'three/webgpu'
import type { HdLevel } from '../../parts.ts'
import type { Colours } from '../colours.ts'
import { crisp, Slope, withCopies } from '../crisp.ts'
import { MAP } from '../ground.ts'
import { toLight } from './light.ts'
import { mirrors } from './mirror.ts'
import type { Air } from './moods.ts'
import { Shore } from './shore.ts'

/** What each level leaves out: the second layer of small waves, glints of the sun, and waves that roll in. */
const LEVELS = {
  high: { layers: 2, glints: true, rolls: true },
  medium: { layers: 1, glints: true, rolls: true },
  low: { layers: 1, glints: false, rolls: false },
} satisfies Record<HdLevel, object>
/** Texels of the land along each side of a cell. */
const TEXELS = 32
/** The ground at the shore rises so many rows with each texel. */
const RISES = 2.5
/** Waves follow so much of the painted edge, or each of its small islands would have foam. */
const CALMER = 0.2
/** How the detail moves the rows, as in `Painter`: per row, and the least and most of it. */
const DETAIL = { grows: 3, less: 64, least: 320, most: 1024 }
/** The sand shows through the water up to so many texels from the shore. */
const SHALLOW = 80
/** Turns of the game between two waves, the texels between them, and how far they run up. */
const [EVERY, APART, RUNS] = [66, 88, 10]
/** A wave begins as a low swell so many texels from the shore, and there it has its first foam. */
const [SWELL, CRESTED, COAST] = [230, 104, 40]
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
/** Grids of places for dashes over each other, places along a cell in each, and how many of them shine. */
const [LAYERS, PLACES, MANY] = [5, 5, 0.42]
/** Dashes that the sun makes: so many would lie over each other in a cell, and how much longer than high each is. */
const [ROWS, LONGER] = [30, 5]
/** In the normal view, which is flatter, only this much of their length is seen, or they look stretched. */
const SHORT = 0.6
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
  /** The ground as it is painted, with its fog. */
  painted: Node<'vec3'>
  /** How much of the pixel is water, 0 to 1. Without it the height of the ground decides. */
  wet?: Node<'float'>
  /** All light on it, and its flat place. */
  light: Node<'vec3'>
  point: Node<'vec3'>
  /** Place on the map, in cells. */
  cells: Node<'vec2'>
  /** What the land there says in its shine: it stays where no water is. */
  shine: Node<'float'>
}

/** What is known of a pixel once the pictures are read. */
interface Place extends Pixel {
  wet: Node<'float'>
  /** How far `cells` goes from one pixel to the next. */
  slope: Slope
  /** The middle of its texel, in cells. */
  at: Node<'vec2'>
  /**
   * Texels to the shore, less than 0 on land: to the edge that is painted there, to a calmer line in it that
   * the waves follow, and to the smooth shore of the heights.
   */
  away: Node<'float'>
  line: Node<'float'>
  far: Node<'float'>
  /** 0 where the sand shows through, 1 where it is too deep for that. */
  deep: Node<'float'>
  /** How open the beach is to the waves, 0 to 1. */
  beach: Node<'float'>
  /** The small waves: how steep across and down, holes in foam, height. */
  first: Node<'vec4'>
  second: Node<'vec4'>
}

export class Water {
  readonly shore = new Shore()
  private readonly air: Air
  private readonly level
  readonly waves = withCopies(new DataTexture(paintWaves(), WAVES, WAVES))
  private readonly eye: Node<'vec3'>
  private readonly horizon: Node<'float'>
  /** Counts the waves that have come, with the part of the next one. */
  private readonly tide = uniform(0)
  private readonly drift = DRIFT.map(() => uniform(new Vector2()))
  /** Dashes change with it, and so much of their length is seen. */
  private readonly beat = uniform(0)
  private readonly long = uniform(1)
  /** To the right on the map. */
  private readonly across = uniform(new Vector2())
  /** On the map, toward the sun. */
  private readonly sunward = uniform(new Vector2())
  /** The sea of the landscape, and where the sand shows through. */
  private readonly sea = tone()
  private readonly shallow = tone()
  /** The sea, as bright as it can be. */
  private readonly hue = tone()
  /** The first row of the ground that is land. */
  private readonly land = uniform(0)
  /** 1 where the sea is of lava. */
  private readonly molten = uniform(0)
  private readonly foam = tone()
  /** 1 in a mission that hides what nobody has seen. */
  private readonly foggy = uniform(0)

  /** `eye`: from the eye to the point that the camera looks at. `horizon`: how far it is, in the same units. */
  constructor(air: Air, level: HdLevel, eye: Node<'vec3'>, horizon: Node<'float'>) {
    this.air = air
    this.level = LEVELS[level]
    this.eye = eye
    this.horizon = horizon
    this.waves.wrapS = this.waves.wrapT = RepeatWrapping
    this.waves.anisotropy = 2
    this.waves.needsUpdate = true
  }

  dispose(): void {
    this.waves.dispose()
    this.shore.map.dispose()
  }

  /** Another landscape. `land`: the first row of the ground that is land. */
  load(colours: Colours, land: number, fog: boolean): void {
    this.land.value = land
    this.foggy.value = Number(fog)
    meanOf(colours, SEA, this.sea.value)
    const { r, g, b } = this.sea.value
    this.molten.value = Number(r > REDDER * g)
    // Foam takes a little of the hue of the water. That of lava is its hottest part
    const most = Math.max(r, g, b, 0.001)
    this.hue.value.setRGB(r / most, g / most, b / most)
    const sand = meanOf(colours, SAND, this.shallow.value).multiply(this.hue.value)
    sand.lerp(this.foam.value.copy(this.sea.value).multiplyScalar(2.3), 0.7)
    if (this.molten.value) this.foam.value.setRGB(...HOT)
    else this.foam.value.set('#f4f8fa').lerp(this.hue.value, 0.12)
  }

  /** A new picture. `turns`: of the game, with the part of the next one. `close`: 0 in the normal view, up to 1. */
  look(turns: number, right: { x: number; z: number }, close: number): void {
    const now = turns % PERIOD
    this.tide.value = now / EVERY
    this.beat.value = now / 7
    this.long.value = SHORT + (1 - SHORT) * close
    this.across.value.set(right.x, right.z)
    this.sunward.value.set(Math.sin(this.air.around), Math.cos(this.air.around))
    for (let i = 0; i < DRIFT.length; i++) {
      const [x, y] = DRIFT[i]!
      this.drift[i]!.value.set((now * x) % MAP, (now * y) % MAP)
    }
  }

  /** More than 0 where waves can reach this corner. For the vertices. */
  near(corner: Node<'vec2'>): Node<'float'> {
    return texture(this.shore.map, corner.add(0.5).div(MAP)).level(float(0)).y.add(1.2)
  }

  /** For foam on the open water: 0 on land, and the net of foam. `at`: the middle of a texel, in cells. */
  at(at: Node<'vec2'>): { shore: Node<'float'>; net: Node<'float'> } {
    const away = texture(this.shore.map, at.add(0.5).div(MAP)).level(float(0)).y
    const net = texture(this.waves, at.div(WAVE_CELLS)).level(float(0)).z
    return { shore: away.mul(6).sub(0.5).clamp(0, 1), net }
  }

  /** The finished light of a pixel at the shore or in the water, and how much it shines by itself. `picture`: of the sea. */
  over(pixel: Pixel, picture: Texture, pixels: boolean): Node<'vec4'> {
    const { cells, land, light, painted, point } = pixel
    const { level, waves, drift } = this
    const slope = new Slope(cells)
    const at = (pixels ? crisp(cells.mul(TEXELS)).div(TEXELS) : cells).toVar()
    type Way = (cells: Node<'vec2'>) => Node<'vec2'>
    const read = (from: Texture, way: Way, moved: Node<'vec2'> = vec2(0)) =>
      texture(from, way(at.add(moved))).grad(way(slope.across), way(slope.down))
    return Fn(() => {
      const own = read(picture, place => place.div(8)).toVar()
      const first = read(waves, place => place.div(WAVE_CELLS), drift[0]).toVar()
      const turned: Way = place => vec2(place.y, place.x.negate()).mul(WIDER)
      const second = level.layers > 1 ? read(waves, turned, drift[1]).toVar() : first.wxzy
      const shore = texture(this.shore.map, at.add(0.5).div(MAP)).level(float(0)).toVar()

      const far = shore.y.mul(TEXELS).toVar()
      const [away, line] = [far.toVar(), far.toVar()]
      const wet = (pixel.wet ?? float(1)).toVar()
      const [beach, deep, foam] = [float(0).toVar(), float(1).toVar(), float(0).toVar()]
      // Most of the sea is too far out for all this
      If(far.lessThan(SWELL + 8), () => {
        const { grows, less, least, most } = DETAIL
        const rough = shore.x.mul(grows).sub(less).clamp(least, most).div(1024)
        const above = this.land.sub(shore.x).div(RISES).toVar()
        const uneven = own.a.mul(255).sub(128).mul(rough).div(RISES).toVar()
        const smooth = smoothstep(6, 44, far).toVar()
        away.assign(mix(above.sub(uneven.mul(CALMER)), far, smooth))
        line.assign(mix(above.sub(uneven.mul(CALMER)), far, smooth))
        if (!pixel.wet) wet.assign(away.add(0.5).clamp(0, 1))
        // Where it is shallow the sand shows through, less and less with no step
        deep.assign(smoothstep(-6, SHALLOW, far.add(first.z.sub(0.5).mul(10))))
        // Pools behind the beach have no waves
        const open = smoothstep(0.2, 0.46, shore.w)
          .mul(smoothstep(-16, -5, far))
          .toVar()
        beach.assign(open.mul(shore.z))
        // Cliffs, and beaches between two waves: a thin restless line
        const restless = first.x.add(second.y).sub(1).mul(1.5).add(first.z)
        const strength = mix(-2, mix(0.75, level.rolls ? 0.05 : 0.5, shore.z), open)
        const thin = restless.add(strength).sub(away.div(2.4)).mul(4).clamp(0, 1)
        foam.assign(thin.mul(away.add(1).clamp(0, 1)).mul(0.9))
      })
      const place: Place = { ...pixel, wet, slope, at, away, line, far, deep, beach, first, second }
      const seen = this.surface(place, toLight(own.rgb)).toVar()
      const all = mix(land, seen, wet).toVar()
      if (level.rolls) If(beach.greaterThan(0.02), () => this.roll(place, seen, all, foam))
      const { molten } = this
      const white = this.foam.mul(mix(light, vec3(1), molten))
      const shown = mix(all, white, foam.min(0.94))
      const glows = foam.max(wet.mul(0.5)).mul(molten).mul(0.5)
      // A clear mirror at a flat angle, less when looking down. It begins at the shore, not under foam
      const look = point.add(this.eye).toVar()
      const down = look.y.abs().div(look.length()).oneMinus()
      const flat = down.div(this.eye.y.abs().div(this.horizon).oneMinus()).clamp(0, 1)
      const share = mix(0.28, 0.58, flat.pow(4))
        .mul(wet)
        .mul(foam.oneMinus())
        .mul(
          smoothstep(-1, 110, away)
            .mul(0.5)
            .add(0.5)
            .mul(smoothstep(-1, 12, away))
        )
      const said = select(molten.add(this.foggy).greaterThan(0), glows, mirrors(share))
      const shine = select(wet.max(foam).greaterThan(0.5), said, pixel.shine)
      // In the fog the painted ground knows how dark it is
      const dim = dot(painted, vec3(1))
        .div(dot(this.sea, vec3(1)).max(0.001))
        .clamp(0, 1)
      return vec4(shown.mul(mix(1, dim, this.foggy)), shine)
    })()
  }

  /** Water without its foam. `picture`: the original's. */
  private surface(place: Place, picture: Node<'vec3'>): Node<'vec3'> {
    const { air, eye, horizon, level, hue, shallow, molten } = this
    const { light, point, at, away, far, deep, first, second } = place
    const darker = far.sub(90).div(140).clamp(0, 1).mul(-0.14).add(1)
    const water = mix(shallow, picture.mul(darker), deep.mul(0.75).add(0.25))
    // Three steps of light on the small waves
    const slope = first.x.add(second.x).sub(1).toVar()
    const steps = floor(slope.mul(4.4).add(0.5)).clamp(-2, 2).toVar()
    const lit = water.mul(light).mul(steps.mul(0.075).add(0.92))
    const glows = picture.mul(steps.mul(0.14).add(1)).mul(SHINES)
    // The sky in it: a hint far away and on the crests, bright more than coloured
    const seen = point.add(eye).toVar()
    const distance = seen.length().div(horizon).toVar()
    const flat = distance.sub(0.55).div(0.45).clamp(0, 1).toVar()
    const sky = mix(air.middle, air.low, flat.add(slope.mul(0.5)).clamp(0, 1)).toVar()
    const mirrored = mix(hue.mul(dot(sky, vec3(0.2126, 0.7152, 0.0722))), sky, HUE)
    const share = flat.mul(flat).mul(0.14).add(0.02).add(steps.max(0).mul(0.03))
    const shown = mix(mix(lit, mirrored, share), glows, molten).toVar()
    if (level.glints) {
      const toward = dot(seen.xz.normalize(), this.sunward).max(0)
      // None at the horizon, where they would join into a white band
      const path = toward
        .pow(90)
        .mul(distance)
        .mul(distance)
        .mul(away.sub(10).div(50).clamp(0, 1))
        .mul(smoothstep(0.45, 0.95, flat).oneMinus())
        .toVar()
      If(path.mul(molten.oneMinus()).greaterThan(0.01), () => {
        shown.addAssign(this.dashes(at, path.mul(slope.mul(1.4).add(0.8))).mul(air.light))
      })
    }
    return shown
  }

  /**
   * Short flat dashes that lie level in the picture. Each has a place of its own on the map, in one of several
   * grids over each other, and only turns around its middle with the view.
   */
  private dashes(cells: Node<'vec2'>, path: Node<'float'>): Node<'float'> {
    const { across, beat, long } = this
    const share = path.mul(MANY).max(0.0001).toVar()
    const all = float(0).toVar()
    for (let layer = 0; layer < LAYERS; layer++) {
      const grid = cells
        .mul(PLACES)
        .add(vec2(layer * 0.37, layer * 0.71))
        .toVar()
      const at = grid.floor().toVar()
      const number = at.x
        .mul(12.9898)
        .add(at.y.mul(78.233))
        .add(layer * 31.7)
        .toVar()
      const time = beat.add(number.sin().mul(43.7).fract()).toVar()
      const seed = sin(number.add(time.floor().mul(3.7)))
        .mul(43758.5453)
        .fract()
      const off = grid.sub(at).sub(0.5).div(PLACES).toVar()
      const aside = dot(off, across)
        .abs()
        .mul(ROWS / LONGER)
      const above = off.x.mul(across.y).sub(off.y.mul(across.x)).abs().mul(ROWS)
      const isIn = aside.lessThan(long.mul(0.5)).and(above.lessThan(0.5))
      // They come and go softly. The more there are, the more of them are weak
      const part = time.fract().toVar()
      const fades = smoothstep(0, 0.3, part).mul(smoothstep(0.7, 1, part).oneMinus())
      const bright = seed.sub(share.oneMinus()).div(share).max(0).mul(fades)
      all.assign(all.max(select(isIn, bright, 0)))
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
      const shore = texture(this.shore.map, at.add(0.5).div(MAP)).level(float(0)).toVar()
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
  private roll(place: Place, seen: Node<'vec3'>, all: Node<'vec3'>, foam: Node<'float'>): void {
    const { land, line, wet, beach, at, first, second } = place
    const { part, wave, strong } = this.wavesAt(at, beach)
    const shore = line.add(second.z.sub(0.5).mul(6)).toVar()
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
    // Far out a soft line of light and shade, no more than a swell
    const near = smoothstep(COAST, CRESTED, from).oneMinus().toVar()
    const soft = (middle: number, wide: number) =>
      behind.sub(middle).div(wide).pow(2).mul(-0.5).exp()
    const swell = soft(4, 8).mul(0.34).sub(soft(-11, 9).mul(0.26)).mul(near.mul(0.6).oneMinus())
    // Then it rises: a dark hollow, the bright crest with its first foam, and at last it breaks
    const passed = behind.add(0.5).clamp(0, 1).toVar()
    const crest = passed.mul(near.mul(3).add(2.5).sub(behind).clamp(0, 1))
    const hollow = passed.oneMinus().mul(smoothstep(-5, -1, behind))
    const steep = crest.mul(0.55).sub(hollow.mul(0.22)).mul(near)
    all.mulAssign(steep.add(swell).mul(comes).mul(wet).add(1))
    const thin = crest.mul(lace.add(near.mul(0.6)).sub(1.1).mul(8).clamp(0, 1))
    foam.assign(foam.max(thin.mul(comes.mul(2).min(1)).mul(wet).mul(0.9)))
    const breaks = smoothstep(0.5, 0.82, from.div(APART).oneMinus()).mul(comes).toVar()
    // Where a wave is weak it has more holes
    const gaps = smoothstep(0.05, 0.4, breaks).oneMinus().add(0.12)
    const trail = lace.sub(behind.div(breaks.mul(27).add(4))).sub(gaps)
    const breaking = passed.mul(trail.mul(8).add(0.5).clamp(0, 1))
    foam.assign(foam.max(breaking.mul(wet).mul(0.9)))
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
