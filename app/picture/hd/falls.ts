/**
 * What falls in bad weather: rain, snow, ash, and dust that the wind drives, and the splashes of the rain.
 * All of them are small shapes that the card places by itself: each has its own place in boxes of the world that
 * repeat, so they keep it while the camera moves. They are drawn over the finished picture, and each
 * pixel of them asks the distances of the world if something stands before it.
 */
import {
  floor,
  float,
  Fn,
  hash,
  If,
  instanceIndex,
  max,
  min,
  mix,
  mod,
  pow,
  screenUV,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  varyingProperty,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  AddEquation,
  BufferAttribute,
  Color,
  CustomBlending,
  DoubleSide,
  InstancedBufferGeometry,
  Mesh,
  type Node,
  NodeMaterial,
  OneMinusSrcAlphaFactor,
  SrcAlphaFactor,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from 'three/webgpu'
import type { HdLevel, Screen } from '../../parts.ts'
import { SHOWN, type Stage } from '../stage.ts'
import { EYE } from '../view.ts'
import { SPAN } from './clouds.ts'
import type { Air } from './moods.ts'
import type { Weather } from './weather.ts'
import { WAY, type Wind } from './wind.ts'

/** How many there are of each kind at the most. */
const LEVELS: Record<HdLevel, Record<Shape, number>> = {
  high: { lines: 9000, flakes: 14_000, splashes: 4800, veils: 16 },
  medium: { lines: 5000, flakes: 7000, splashes: 1800, veils: 9 },
  low: { lines: 2200, flakes: 2600, splashes: 0, veils: 0 },
}
/**
 * Three boxes behind each other: how long their sides are, where their middle is on the way of the look, from
 * and up to which distances what is in them shows, and the share of all that they hold. In camera units.
 */
const BOXES = [
  { side: 2048, middle: 2700, from: [900, 1900], to: [2900, 3500], share: 0.1 },
  { side: 4096, middle: 4900, from: [2900, 3500], to: [5900, 6800], share: 0.4 },
  { side: 8192, middle: 9200, from: [5900, 6800], to: [11_000, 13_000], share: 0.5 },
] as const
type Box = (typeof BOXES)[number]
/** Nothing is seen of it from an eye that is so many times farther away than usual: it fades from the first on. */
const FARTHEST = [1.5, 2.6] as const
/** So much of it is left over the middle of the picture, where the people are. */
const MIDDLE = 0.55
/** A line of rain: how long and wide it is, in camera units, and never thinner than so many pixels. */
const [LONG, WIDE, THINNEST] = [150, 3.4, 1.15]
/** The same for a line of dust. */
const DUST = [15, 5] as const
/** And for snow in a storm. */
const DRIVEN = [110, 6] as const
/** Flakes have sides of so many camera units, from and to, and swing so far. */
const [SMALL, LARGE, SWINGS] = [9, 30, 90]
/** Splashes: how many in a second at one place, and how large. */
const [OFTEN, SPLASH] = [1.3, 42]
/**
 * They lie in three boxes in each other, each twice as large as the one before. This is the side of the smallest
 * in the normal view. From twice as far away each is twice as large, up to so many times: that is the whole map.
 * So the edges of the picture have them in every view.
 */
const [FIELD, DOUBLED] = [4096, 3]
/** The middle of a box is this part of its side before the camera, but not farther. */
const [FORWARD, FORWARD_MOST] = [0.25, 4096]
/**
 * Veils of mist, dust or driven snow: half their width and height, the side of their box, how fast they drift
 * beside the wind in units a second, and how large their billows are.
 */
const [BROAD, TALL, LAND, DRIFTS, BILLOWS] = [1500, 260, 8192, 120, 1900]
/** In a sandstorm they are clouds of dust that roll over the land: so much wider and higher, and never less in the middle than this. */
const ROLLS = { broad: 1.7, tall: 2, middle: 0.3 } as const
/** From and up to which difference in height a veil falls apart, to a place so far beside it, in units. */
const [DROPS, BESIDE] = [[70, 230], 400] as const
/** So much shorter its billows are along the wind than the card is. */
const DRAWN = 0.3

/** This share of them is enough. */
const FEWER = 0.7
/** At night dust is so much darker, or it would shine. */
const NIGHTLY = 0.86
/** Its billows are so much lighter and darker than its colour. */
const [LIT, SHADED] = [1.07, 0.84]
/** They take their height from places so many cells apart, and each has so many columns. */
const [APART, COLUMNS] = [4, 14]
/** They end softly so far before what stands in them. */
const SOFTLY = 900
/** They are nothing where they are thinner than this. */
const EDGE = 0.05
/** Something so much nearer hides them, in camera units. */
const BEFORE = 50
/** Each falls so many quarters faster than the slowest, so that all come back together, see `Weather`. */
const QUARTERS = 4
/** Nearer than this to the eye nothing is drawn. */
const EYES = 500

type Shape = 'lines' | 'flakes' | 'splashes' | 'veils'
const SHAPES: Shape[] = ['veils', 'lines', 'flakes', 'splashes']

export class Falls {
  private readonly stage: Stage
  private readonly weather: Weather
  private readonly air: Air
  private readonly wind: Wind
  private readonly own: Record<Shape, number>
  private readonly meshes: Record<Shape, Mesh>
  private readonly distances: Texture
  /** Half the pixels of the window. */
  private readonly half = uniform(new Vector2(1, 1))
  /** How far each kind has fallen, seconds of the game, and how far aside it falls for each unit down. */
  private readonly fallen = { lines: uniform(0), flakes: uniform(0) }
  private readonly seconds = uniform(0)
  private readonly slant = uniform(0)
  private readonly swings = uniform(1)
  /** How much is left between two gusts, 0 to 1. */
  private readonly between = uniform(0.4)
  /** Opacity of each kind, 0 to 1. */
  private readonly strong = {
    lines: uniform(0),
    flakes: uniform(0),
    splashes: uniform(0),
    veils: uniform(0),
  }
  /** Colours of the screen: lines, flakes, and the share of the ash that glows with its colour. */
  private readonly line = tone()
  private readonly flake = tone()
  private readonly veil = tone()
  /** How far the wind has taken the veils. */
  private readonly drift = uniform(0)
  /** How far their billows have turned into others. They repeat after 1. */
  private readonly churns = uniform(0)
  /** Beside their usual size: how wide and how high they are, and how much of them stays in the middle of the picture. */
  private readonly rolls = uniform(new Vector3(1, 1, 0))
  /** Holes in the veils, 0 to 1, at a place where the pattern repeats after 1. */
  private readonly billow: (place: Node<'vec3'>) => Node<'float'>
  private readonly ember = uniform(new Vector4(1, 0.45, 0.12, 0))
  /** The length of a line, and its width. */
  private readonly size = uniform(new Vector2(LONG, WIDE))

  constructor(
    stage: Stage,
    weather: Weather,
    air: Air,
    wind: Wind,
    distances: Texture,
    billow: (place: Node<'vec3'>) => Node<'float'>,
    level: HdLevel
  ) {
    this.billow = billow
    this.stage = stage
    this.weather = weather
    this.air = air
    this.wind = wind
    this.distances = distances
    this.own = LEVELS[level]
    this.meshes = {
      lines: this.made('lines', this.lines()),
      flakes: this.made('flakes', this.flakes()),
      splashes: this.made('splashes', this.splashes()),
      veils: this.made('veils', this.veils()),
    }
  }

  private made(shape: Shape, material: NodeMaterial): Mesh {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(3 * 6 * (shape === 'veils' ? COLUMNS : 1)), 3)
    )
    geometry.instanceCount = this.own[shape]
    Object.assign(material, {
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
      // Not `transparent`, or it would come after the interface
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.layers.set(SHOWN)
    mesh.renderOrder = -0.5
    mesh.name = 'falls'
    this.stage.scene.add(mesh)
    return mesh
  }

  dispose(): void {
    for (const mesh of Object.values(this.meshes)) {
      this.stage.scene.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as NodeMaterial).dispose()
    }
  }

  /** A new picture. `seconds`: of the game. */
  look({ width, height, scale }: Screen, seconds: number): void {
    const { weather, meshes, own, strong } = this
    const { rain, dust, snow, ash, mist, slant } = weather.now
    this.half.value.set(width, height).multiplyScalar(scale / 2)
    this.fallen.lines.value = weather.lines
    this.fallen.flakes.value = weather.flakes
    this.seconds.value = seconds % 3600
    this.slant.value = slant * weather.gust
    this.between.value = Math.max(0.6 - 0.22 * weather.wind, 0.1)
    this.drift.value = (weather.rolled * DRIFTS) % SPAN
    this.churns.value = weather.churned % 1
    const more = (most: number) => 1 + (most - 1) * dust
    this.rolls.value.set(more(ROLLS.broad), more(ROLLS.tall), ROLLS.middle * dust)
    this.swings.value = 1 / (0.6 + weather.wind)
    const isDust = dust > rain
    // Snow that a storm drives also flies as lines
    const drives = Math.max(snow - 0.55, 0) * 2
    if (isDust) this.size.value.set(...DUST)
    else if (drives > rain) this.size.value.set(...DRIVEN)
    else this.size.value.set(LONG * (0.7 + 0.6 * rain), WIDE * (0.8 + 0.4 * rain))
    // Few shapes for a little rain, all of them for a storm
    // Mist, sand and snow that the wind drives, and sheets of heavy rain
    const veils = Math.max(mist * 1.5, dust * 1.5, (snow - 0.55) * 2.6, (rain - 0.5) * 0.9, 0)
    const share = {
      lines: Math.max(rain, dust, drives),
      flakes: Math.max(snow, ash),
      splashes: rain,
      // Clouds of dust are so large that fewer do. As many from the first to the last, or one would pop up
      veils: veils && (dust > 0 ? FEWER : 1),
    }
    const most = {
      lines: isDust ? 0.5 : drives > rain ? 0.9 : 0.4 + 0.35 * rain,
      flakes: 0.9,
      splashes: 0.7,
      veils: 0.5 * veils,
    }
    for (const shape of SHAPES) {
      strong[shape].value = Math.min(share[shape] * 2, 1) * most[shape]
      const count = Math.round(own[shape] * Math.min(share[shape], 1))
      meshes[shape].visible = count > 0
      ;(meshes[shape].geometry as InstancedBufferGeometry).instanceCount = count
    }
    this.dye(isDust, ash > snow, Math.max(snow, mist))
    if (drives > rain) this.line.value.copy(this.flake.value)
  }

  /** Drops show the sky behind them, a little brighter. Flakes and dust have the light of the day. */
  private dye(isDust: boolean, isAsh: boolean, white: number): void {
    const { line, flake, veil, ember, weather } = this
    const { r, g, b } = this.air.low.value
    const sky = 0.3 * r + 0.6 * g + 0.1 * b
    const day = Math.min(0.5 + 0.8 * sky, 1)
    const dusty = day * (1 - NIGHTLY * this.air.night.value)
    if (isDust) line.value.set('#f2d3a0').multiplyScalar(dusty)
    else line.value.setRGB(r + sky, g + sky, b + 1.2 * sky).multiplyScalar(0.9)
    if (isDust) onScreen(veil.value.set('#cf9a5c').multiplyScalar(dusty))
    else onScreen(veil.value.setRGB(r + sky, g + sky, b + sky).multiplyScalar(0.55 + 0.2 * white))
    const more = (isDust ? 0 : 0.1) + 0.5 * weather.flash
    onScreen(line.value.setRGB(line.value.r + more, line.value.g + more, line.value.b + more))
    onScreen(flake.value.set(isAsh ? '#77706c' : '#f4f8ff').multiplyScalar(day))
    ember.value.w = isAsh ? 0.22 : 0
  }

  /** The box of an instance. */
  private boxOf(luck: Node<'float'>) {
    const [near, middle, far] = BOXES
    const pick = (of: (box: Box) => number): Node<'float'> => {
      const two = select(luck.lessThan(near.share + middle.share), of(middle), of(far))
      return select(luck.lessThan(near.share), of(near), two).toVar()
    }
    return {
      side: pick(box => box.side),
      middle: pick(box => box.middle),
      begins: vec2(
        pick(box => box.from[0]),
        pick(box => box.from[1])
      ).toVar(),
      ends: vec2(
        pick(box => box.to[0]),
        pick(box => box.to[1])
      ).toVar(),
    }
  }

  /** The flat place, from the camera, of something that falls. `fallen`: how far all of them have come. */
  private falling(fallen: Node<'float'>, own: Luck) {
    const { view } = this.stage
    const box = this.boxOf(own(0))
    const { side } = box
    const from = view.ahead.mul(box.middle.sub(view.back)).sub(side.div(2)).toVar()
    // Some fall faster than others
    const falls = fallen.mul(own(1).mul(QUARTERS).floor().div(QUARTERS).add(1))
    const high = mod(own(2).mul(side).sub(falls).sub(from.y), side).add(from.y).toVar()
    // It goes aside by its height, so it falls on the same place of the ground whatever the wind does
    const aside = vec2(...WAY).mul(high.mul(this.slant))
    const at = vec2(own(3), own(4)).mul(side).sub(aside).sub(view.camera.div(2))
    const flat = mod(at.sub(from.xz), side).add(from.xz).toVar()
    return { point: vec3(flat.x, high, flat.y).toVar(), box }
  }

  /** How much is seen of something at this distance from the eye, by the box it is in. */
  private seenAt(away: Node<'float'>, { begins, ends }: ReturnType<Falls['boxOf']>): Node<'float'> {
    // If the eye comes near, all of the way before it is short
    const near = min(this.stage.view.back.div(EYE), 1)
    return smoothstep(begins.x.mul(near), begins.y.mul(near), away)
      .mul(smoothstep(ends.x, ends.y, away).oneMinus())
      .mul(this.low)
  }

  /** 1 from a usual height, 0 from far above. */
  private get low(): Node<'float'> {
    const { back } = this.stage.view
    return smoothstep(FARTHEST[0] * EYE, FARTHEST[1] * EYE, back).oneMinus()
  }

  /** Less over the middle of the picture. `place`: -1 to 1. */
  private thinned(place: Node<'vec2'>): Node<'float'> {
    return mix(MIDDLE, 1, smoothstep(0.15, 0.85, place.mul(vec2(1, 1.15)).length()))
  }

  /** Gusts drive it over the land in sheets: how much is at a flat place, 0 to 1. */
  private sheets(point: Node<'vec3'>): Node<'float'> {
    const cells = point.xz.div(256).add(this.stage.view.camera.div(512))
    return this.wind
      .gust(cells)
      .div(this.wind.strength.max(0.1))
      .mul(this.between.oneMinus())
      .add(this.between)
  }

  /** 1 where nothing of the world stands before this distance. */
  private free(away: Node<'float'>): Node<'float'> {
    const { x: distance, y: sky } = this.behind()
    return mix(smoothstep(-BEFORE, 0, distance.sub(away)), 1, sky)
  }

  /**
   * How far away the world is at this pixel, and how much of it is sky, 0 to 1. At the edge of a tree before the sky
   * it is a mixture, and the sky counts there as 1 far and -1 bright, see `isSky`. Taken as one distance it would be
   * very near, and the edge would have no mist before what is behind it: dark dots that jump with every movement.
   */
  private behind(): Node<'vec2'> {
    const second = texture(this.distances, screenUV).level(float(0)).toVar()
    const sky = select(second.y.greaterThan(-1.02), second.y.negate().clamp(0, 1), 0).toVar()
    const distance = second.x.sub(sky).div(sky.oneMinus().max(0.02))
    return vec2(distance.mul(this.stage.view.back), sky).toVar()
  }

  /** The place in the picture, -1 to 1, of a bent one at this distance. */
  private placeOf(bent: Node<'vec3'>, away: Node<'float'>): Node<'vec2'> {
    const { view } = this.stage
    return bent.xy.mul(view.zoom).div(away.max(1)).add(view.middle)
  }

  /** Pixels of the window for one unit at a distance. */
  private pixels(away: Node<'float'>): Node<'float'> {
    return this.stage.view.zoom.y.mul(this.half.y).div(away.max(1))
  }

  /** Corners of a square, -1 to 1. */
  private readonly corner = vec2(
    vertexIndex.mod(2).toFloat().mul(2).sub(1),
    vertexIndex.add(1).mod(6).greaterThan(2).select(1, -1)
  )

  /** Lines that lie the way they fall: rain, and dust that flies over the ground. */
  private lines(): NodeMaterial {
    const { view } = this.stage
    const { corner, size, half, slant } = this
    const at = varyingProperty('vec3', 'lineAt')
    const seen = varyingProperty('float', 'lineSeen')
    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const own = lucky(1)
      const { point, box } = this.falling(this.fallen.lines, own)
      // Up and against the wind, as long whatever its slope is
      const back = vec3(slant.mul(-WAY[0]), 1, slant.mul(-WAY[1])).normalize()
      const one = view.bend(point).toVar()
      const two = view.bend(point.add(back.mul(size.x))).toVar()
      const away = one.z.add(view.back).toVar()
      const low = this.placeOf(one, away).toVar()
      const high = this.placeOf(two, two.z.add(view.back)).toVar()
      const along = high.sub(low).mul(half).toVar()
      const beside = vec2(along.y.negate(), along.x).div(along.length().max(0.001))
      // Where it would be thinner than a pixel it is fainter in place of that
      const real = size.y.mul(this.pixels(away)).toVar()
      const wide = real.max(THINNEST).toVar()
      const all = this.seenAt(away, box)
        .mul(this.thinned(low))
        .mul(real.div(wide).sqrt())
        .mul(this.sheets(point))
        .mul(this.strong.lines)
        .mul(own(5).mul(0.6).add(0.4))
        .toVar()
      at.assign(vec3(corner, away))
      seen.assign(all)
      const middle = mix(low, high, corner.y.mul(0.5).add(0.5))
      const place = middle.add(beside.mul(corner.x).mul(wide).div(half))
      return select(all.greaterThan(0.01).and(away.greaterThan(EYES)), vec4(place, 0, 1), GONE)
    })()
    material.fragmentNode = Fn(() => {
      // Sharp at its lower end, and lost at the upper one
      const across = at.x.mul(at.x).oneMinus()
      const along = at.y.oneMinus().mul(0.5)
      return vec4(this.line, seen.mul(across).mul(along).mul(this.free(at.z)))
    })()
    return material
  }

  /** Flakes of snow or ash, of a few squares each like all pictures of the game. */
  private flakes(): NodeMaterial {
    const { view } = this.stage
    const { corner, half, ember } = this
    const at = varyingProperty('vec3', 'flakeAt')
    const kind = varyingProperty('vec3', 'flakeKind')
    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const own = lucky(2)
      const { point, box } = this.falling(this.fallen.flakes, own)
      const [turn, speed] = [own(6).mul(2 * Math.PI), own(7).add(0.6)]
      const swing = (often: number, more: number) =>
        sin(this.seconds.mul(speed).mul(often).add(turn).add(more))
      point.addAssign(vec3(swing(1.1, 0), 0, swing(0.9, 2)).mul(this.swings).mul(SWINGS))
      const bent = view.bend(point).toVar()
      const away = bent.z.add(view.back).toVar()
      const middle = this.placeOf(bent, away).toVar()
      // Many small ones, few large ones
      const real = mix(SMALL, LARGE, own(5).pow(3)).mul(this.pixels(away)).mul(0.5).toVar()
      const wide = real.max(THINNEST / 2).toVar()
      const all = this.seenAt(away, box)
        .mul(this.thinned(middle))
        .mul(real.div(wide))
        .mul(this.sheets(point))
        .mul(this.strong.flakes)
        .toVar()
      at.assign(vec3(corner, away))
      kind.assign(vec3(all, wide, own(8)))
      const place = middle.add(corner.mul(wide).div(half))
      return select(all.greaterThan(0.01).and(away.greaterThan(EYES)), vec4(place, 0, 1), GONE)
    })()
    material.fragmentNode = Fn(() => {
      // Small ones are a square of the picture, large ones near the eye are soft
      const soft = smoothstep(0.25, 1, at.xy.length()).oneMinus()
      const shape = mix(1, soft, smoothstep(1.2, 2.2, kind.y))
      const flicker = sin(this.seconds.mul(5).add(kind.z.mul(400)))
        .mul(0.25)
        .add(0.75)
      const colour = select(kind.z.lessThan(ember.w), ember.xyz.mul(flicker), this.flake)
      return vec4(colour, kind.x.mul(shape).mul(this.free(at.z)))
    })()
    return material
  }

  /** The height of the land at a place of the map, in units, without its edges and corners: over about 3 x 3 places. */
  private landAt(place: Node<'vec2'>): Node<'float'> {
    const at = place.div(256 * APART).toVar()
    const middle = at.add(0.5).floor().toVar()
    const off = at.sub(middle).toVar()
    // A curve through them that has no bend anywhere
    const shares = [
      off.sub(0.5).mul(off.sub(0.5)).mul(0.5),
      off.mul(off).oneMinus().sub(0.25),
      off.add(0.5).mul(off.add(0.5)).mul(0.5),
    ].map(share => share.toVar())
    const { ground } = this.stage
    const row = (y: number) =>
      [0, 1, 2]
        .map(x => ground.cell(middle.add(vec2(x - 1, y - 1)).mul(APART)).y.mul(shares[x]!.x))
        .reduce((one, two) => one.add(two))
        .mul(shares[y]!.y)
    return row(0).add(row(1)).add(row(2))
  }

  /** Large soft veils that stand on the land and drift with the wind. */
  private veils(): NodeMaterial {
    const { view } = this.stage
    const { corner, drift, rolls } = this

    const at = varyingProperty('vec4', 'veilAt')
    const kind = varyingProperty('vec3', 'veilKind')
    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const own = lucky(5)
      const camera = view.camera.div(2)
      const from = view.ahead.xz.mul(1800).sub(LAND / 2)
      // Whole times around the map while the wind goes once around it, so that none jumps
      const way = vec2(1, 0.5).mul(drift).mul(own(0).mul(2).floor().add(1))
      const luck = vec2(own(1), own(2)).mul(LAND).add(way)
      const flat = mod(luck.sub(camera).sub(from), LAND).add(from).toVar()
      // It is a ribbon that lies on the land: each of its columns stands on the height there. In one piece it would
      // ride over hills like a balloon
      const column = floor(vertexIndex.toFloat().div(6))
      const across = column.add(corner.x.mul(0.5).add(0.5)).div(COLUMNS).mul(2).sub(1).toVar()
      const size = own(3).mul(0.7).add(0.65).toVar()
      const right = view.right.xz.normalize().toVar()
      const stands = flat.add(right.mul(across.mul(BROAD).mul(rolls.x).mul(size))).toVar()
      const high = corner.y.add(0.55).mul(TALL).mul(rolls.y).mul(size)
      const land = this.landAt(stands.add(camera)).toVar()
      const bent = view.bend(vec3(stands.x, land.add(high), stands.y)).toVar()
      const away = bent.z.add(view.back).toVar()
      const beside = flat.sub(from).div(LAND).mul(2).sub(1).abs()
      // For all of its columns alike, or it would be torn
      const whole = view.bend(vec3(flat.x, 0, flat.y)).z.add(view.back)
      const all = this.strong.veils
        .mul(smoothstep(0.7, 1, max(beside.x, beside.y)).oneMinus())
        .mul(smoothstep(2200, 4800, whole))
        .mul(this.low)
        .toVar()
      const place = this.placeOf(bent, away).toVar()
      // Where the land drops it falls apart. As a ribbon down a cliff it would look like a beam
      const drop = land.sub(this.landAt(stands.add(camera).add(right.mul(BESIDE)))).abs()
      at.assign(vec4(across, corner.y, away, all.mul(drop.smoothstep(...DROPS).oneMinus())))
      kind.assign(vec3(place, own(4)))
      return select(all.greaterThan(0.005), vec4(place, 0, 1), GONE)
    })()
    material.fragmentNode = Fn(() => {
      const { x: across, y: up, z: away, w: all } = at
      const round = vec2(across, up).length().oneMinus().toVar()
      const strong = float(0).toVar()
      const lit = float(1).toVar()
      // Beyond its edge and in its holes there is nothing to ask for: that is half of each
      If(round.greaterThan(EDGE / 1.6), () => {
        // The wind draws it out
        const long = mix(1, DRAWN, rolls.z.div(ROLLS.middle))
        const inside = vec2(
          across.mul(BROAD).mul(rolls.x).mul(long),
          up.mul(TALL * 1.6).mul(rolls.y)
        ).div(BILLOWS)
        const place = vec3(inside.add(kind.z.mul(7)), this.churns.add(kind.z))
        const hole = this.billow(place).toVar()
        const thick = smoothstep(EDGE, 0.75, round.mul(1.6).sub(hole.mul(0.55))).toVar()
        If(thick.greaterThan(0.004), () => {
          const { x: distance, y: sky } = this.behind()
          const soft = mix(distance.sub(away).div(SOFTLY).clamp(0, 1), 1, sky)
          strong.assign(all.mul(thick).mul(soft).mul(this.thinned(kind.xy).pow(2).max(rolls.z)))
          // Dust has a lit side on each billow, and a shade between them
          const side = mix(LIT, SHADED, hole.smoothstep(0.1, 0.9))
          lit.assign(mix(1, side, rolls.z.div(ROLLS.middle)))
        })
      })
      return vec4(this.veil.mul(lit), strong)
    })()
    return material
  }

  /** Where rain hits: drops that spring up from the ground, and rings on the water. */
  private splashes(): NodeMaterial {
    const { view, ground } = this.stage
    const { corner } = this
    const at = varyingProperty('vec4', 'splashAt')
    const kind = varyingProperty('vec2', 'splashKind')
    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const time = this.seconds.mul(OFTEN).add(lucky(3)(0).mul(64)).toVar()
      const age = time.fract().mul(2.2).toVar()
      // Each time at another place
      const own = lucky(4, floor(time).toUint())
      const camera = view.camera.div(2)
      // The larger boxes have more of them, so none is seen to end. In the free zoom one after the other changes
      // to the next box, and each keeps its place in between
      const farther = view.back.div(EYE).max(1).log2()
      const doubled = lucky(6)(0).mul(7).add(1).log2().add(farther).floor().min(DOUBLED)
      const side = pow(2, doubled).mul(FIELD).toVar()
      const from = view.ahead.xz
        .normalize()
        .mul(side.mul(FORWARD).min(FORWARD_MOST))
        .sub(side.div(2))
        .toVar()
      const flat = mod(vec2(own(1), own(2)).mul(side).sub(camera).sub(from), side)
        .add(from)
        .toVar()
      const beside = flat.sub(from).div(side).mul(2).sub(1).abs()
      const cells = flat.add(camera).div(256).toVar()
      const cell = floor(cells).toVar()
      const part = cells.sub(cell).toVar()
      const high = (x: number, y: number) => ground.corner(cell.add(vec2(x, y))).x
      const level = (x: number, y: number) => ground.cell(cell.add(vec2(x, y))).y
      const [above, below] = [
        mix(high(0, 0), high(1, 0), part.x),
        mix(high(0, 1), high(1, 1), part.x),
      ]
      const highest = max(level(0, 0), level(1, 0), level(0, 1), level(1, 1))
      const isSea = highest.lessThan(1).toVar()
      // A ring lies on the water, drops stand up
      const lies = corner.mul(SPLASH * 1.2)
      const point = vec3(flat.x, mix(above, below, part.y).add(3), flat.y).toVar()
      point.addAssign(select(isSea, vec3(lies.x, 0, lies.y), vec3(0)))
      const bent = view.bend(point).toVar()
      const stands = vec3(corner.x.mul(0.5), corner.y.add(1).mul(0.42), 0).mul(SPLASH)
      bent.addAssign(select(isSea, vec3(0), stands))
      const away = bent.z.add(view.back).toVar()
      const all = this.strong.splashes
        .mul(smoothstep(3, 8, this.pixels(away).mul(SPLASH)))
        .mul(smoothstep(0.4, 1, age).oneMinus())
        .mul(smoothstep(0.8, 1, max(beside.x, beside.y)).oneMinus())
        .mul(this.low)
        .toVar()
      at.assign(vec4(corner, away, age))
      kind.assign(vec2(all, select(isSea, 1, 0)))
      const place = this.placeOf(bent, away)
      return select(all.greaterThan(0.01).and(away.greaterThan(EYES)), vec4(place, 0, 1), GONE)
    })()
    material.fragmentNode = Fn(() => {
      const { x: across, y: up, z: away, w: age } = at
      // In squares like all water of 2D-HD
      const block = floor(vec2(across, up).mul(6)).add(0.5).div(6)
      const ring = block.length().sub(age.mul(0.75).add(0.15)).abs().lessThan(0.13)
      // Two drops fly apart in a bow, and one stands between them at first
      const far = age.mul(0.75).add(0.1)
      const rises = age.mul(age.oneMinus()).mul(3.6).sub(0.8)
      const sides = max(across.abs().sub(far).abs(), up.sub(rises).abs()).lessThan(0.17)
      const foot = across
        .abs()
        .lessThan(0.17)
        .and(up.lessThan(age.mul(-2).add(0.1)))
      const drops = select(sides.or(foot), 1, 0)
      const shape = select(kind.y.greaterThan(0.5), select(ring, 0.75, 0), drops)
      return vec4(this.line, kind.x.mul(shape).mul(this.free(away.sub(BEFORE))))
    })()
    return material
  }
}

/** Outside of the picture. */
const GONE = vec4(2, 2, 0, 1)

/** Chance numbers of an instance, always the same, 0 to 1. */
type Luck = (which: number) => Node<'float'>
/** `more`: other ones for each whole number. */
const lucky =
  (kind: number, more?: Node<'uint'>): Luck =>
  which => {
    const seed = instanceIndex.mul(16).add(which + kind * 7_000_003)
    return hash(more ? seed.add(more.mul(1_000_003)) : seed)
  }

const tone = () => uniform(new Color()) as unknown as Node<'vec3'> & { value: Color }
/** Light as a colour of the screen. */
const onScreen = (light: Color): Color =>
  light
    .setRGB(Math.min(light.r, 1), Math.min(light.g, 1), Math.min(light.b, 1))
    .convertLinearToSRGB()
