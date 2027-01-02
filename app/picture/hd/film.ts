/**
 * From the light of the world to the colours of the screen: soft distance, glow, exposure and the
 * colours of the mood. The first two are worked out on smaller pictures.
 *
 * Soft distance is that of a lens. All colours are gathered from the disc around a pixel. What shines is
 * far too bright and small for that: its light is thrown as a disc of its own, one for each small tile.
 */
import {
  Discard,
  dot,
  float,
  floor,
  Fn,
  If,
  instanceIndex,
  int,
  log2,
  Loop,
  max,
  min,
  mix,
  property,
  screenCoordinate,
  screenUV,
  select,
  sin,
  smoothstep,
  texture,
  textureSize,
  uniform,
  varyingProperty,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  AddEquation,
  Color,
  CustomBlending,
  DoubleSide,
  HalfFloatType,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  type Object3D,
  OneFactor,
  type OrthographicCamera,
  RenderTarget,
  Scene,
  type Texture,
  Vector2,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import { BESIDE, both, compile, covering, lightFormat, STARLESS } from './light.ts'
import { type Found, isThing, type Mirror, MIRRORS } from './mirror.ts'
import type { Air } from './moods.ts'
import type { Flock } from './flock.ts'
import type { Rays } from './rays.ts'

/** The largest glow is worked out on a quarter of the size each way. */
const SMALLER = 4
/**
 * The opacity of the glow, in the sizes up to this one, says what the water can mirror. The texels of this size are the
 * tiles of `Mirror.meets`, 32 pixels wide. Those before say where things are.
 */
const TOLD = 3
/** Places around a pixel for the soft distance: at most two rings, each with 7 places more. All count the same. */
const [RINGS, PLACES] = [2, 7]
/** The rings of a disc with one and with two of them are so far apart, as parts of its radius. So both are equally soft. */
const APART = [0.74, 0.415] as const
/** Discs up to so many pixels have no gaps between their places. */
const CLOSED = 3.5
/**
 * How small the copy is that a disc of so many pixels reads. Copies are only made when this is above 0 for the
 * largest disc. Whoever reads one at another time sees an old picture.
 */
export const levelOf = (pixels: number): number =>
  Math.log2(1 + Math.max(pixels - CLOSED, 0) * APART[1])
/** Height of a tile of the discs, as a part of the picture. */
const tileOf = (soft: number): number => Math.max(TILE[0] * soft, TILE[1])
/** Places evenly in the gap between the places, to fill it. */
const GAP = Array.from({ length: 7 }, (_, i) => {
  const angle = (i / 7) * 2 * Math.PI
  return [Math.cos(angle), Math.sin(angle)] as const
})
/** What shines by itself has so much more light than the picture shows. Its disc gets it. */
const LAMPS = 12
/** Light above this is too bright for the film, wherever it is from, and gets a disc as well. */
const BRIGHT = 2.2
/** Discs over each other come ever closer to this, so that fire keeps its colour. None fainter than the second is drawn. */
const [MOST_LIGHT, LEAST_LIGHT] = [0.95, 0.01]
/** Discs of light are larger than those of all else by this part of the height, or they were lost in the normal view. */
const LARGER = 0.005
/** Stars are points, never wider than this: in pixels, and as a part of the height. */
const [STAR, WIDE] = [4, 0.004]
/** What shines has no disc until its radius is so many tiles, and all of it from the second number on. */
const DISC = [0.6, 1.3] as const
/** The middle of a disc, and how much brighter its rim is. */
const [MIDDLE, RIM] = [0.8, 0.55]
/** So much of the light of the discs is in the glow. */
const GLOWS = 0.9
/**
 * Each tile of the picture throws one disc. A tile is so high, as a part of the largest radius, and at least
 * this part of the picture.
 */
const TILE = [0.4, 0.005] as const
/**
 * Red and blue lie at the sides so far from their place, as a part of the width: about half a pixel. All of it
 * from this radius on.
 */
const [FRINGE, APART_FROM] = [0.0006, 0.006]
/** At the sides of the picture the tube of the lens cuts so much of a disc. */
const CUT = 0.5
/** What stands close before the camera never has a larger disc than this part of the largest. */
const MOST_NEAR = 0.15
/**
 * The tiles of one flame draw their light together, so that it becomes one clear disc: so many times, from
 * so many tiles on each side, and no farther than this part of the largest disc.
 */
const [DRAWN, NEIGHBOURS, TOGETHER] = [3, 3, 1.4]
/** So much of the colour of what shines is taken from the soft picture, because its disc has it. */
const TAKEN = 0.75
/** What shines is so much stronger where it is only a little soft and has no disc yet. */
const SPREAD = 0.6
/** Hot air moves the picture so far, as a part of the height: over far ground, and over fire, which is so far below. */
const [OVER_GROUND, OVER_FIRE, RISES] = [0.0015, 0.0018, 0.02]
/** Hot air never moves the picture farther, and less than the second nobody sees. */
const [MOVES, STILL] = [0.006, 0.00005]
/** Discs in one instance. Cards are slow with many instances of only four corners. */
const EACH = 1024
/** The first passes: the small picture, its discs, their gaps filled, the tiles and their discs of light. */
const [GATHERS, FILLS, TILED] = [1, 2, 3]
const SOFT = TILED + 2 + DRAWN

/** 0 to 1, left above first. */
const here = () => screenUV
const SMOOTH = {
  type: HalfFloatType,
  depthBuffer: false,
  magFilter: LinearFilter,
  minFilter: LinearFilter,
} as const
const target = (format?: object) => new RenderTarget(1, 1, { ...SMOOTH, ...format })

/** What most pictures do not have. */
interface Rare {
  /** Stars, and hot air over the ground. */
  wild: boolean
  rays: boolean
}
/** From the shortest shader to the one that has all. */
const SETS: readonly Rare[] = [
  { wild: false, rays: false },
  { wild: false, rays: true },
  { wild: true, rays: true },
]

/**
 * What a shader of the last step can show. A card is slower with a long shader for every pixel, also for those that
 * skip most of it. So each part of the picture has one with only what can be there.
 */
interface Shows extends Rare {
  /** Soft distance, and with it stars and hot air over the ground. Only the rows down to `split` have them. */
  far: boolean
  /** What lies in the water: always, never, or nothing but pixels that have it. */
  water: boolean | 'only'
}

interface Pass {
  to: RenderTarget
  /** So much smaller than the world this is, and what it reads. */
  by: number
  from: number
  quad: Mesh
  /** Size of a pixel of what it reads. */
  pixel: { value: Vector2 }
  /** Adds to what is there. */
  adds: boolean
}

/** A pixel with more sky than this turns as soft as the sky. */
const MOSTLY = 0.6
/** How much of a pixel is sky, see `isSky`. */
const skyOf = (second: Node<'vec4'>) =>
  select(second.y.greaterThan(-1.02), second.y.negate().clamp(0, 1), 0)
/** The brightest of the three. */
const peakOf = (light: Node<'vec3'>) => max(light.r, light.g, light.b)

export class Film {
  /** Distances from the eye, 1 where the camera looks: the largest disc before, sharp from, sharp to, the largest behind. */
  readonly sharp = uniform(new Vector4(0, 0, 10, 11))
  /** Radius of the largest disc, as a part of the height of the picture, and in pixels. */
  readonly soft = uniform(0)
  private readonly pixels = uniform(0)
  /** The same as `soft` for the discs of light. */
  private readonly lens = uniform(0)
  /** Below this part of the picture no disc of light is seen. 0 while no light is soft enough for one. */
  private readonly lowest = uniform(0)
  readonly glow = uniform(1)
  /** Hot air over the ground, 0 to 1, and a time in seconds that makes it rise. */
  readonly heat = uniform(0)
  /** The sky can have stars. */
  stars = true
  readonly time = uniform(0)
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  private readonly world: RenderTarget
  private readonly mirror: Mirror
  private readonly passes: Pass[] = []
  private readonly blurred: RenderTarget | undefined
  private readonly shining: RenderTarget
  /** The glow in the size `TOLD`, if the water mirrors things. */
  private readonly meeting: RenderTarget | undefined
  /** So much of that the picture covers, and of the size before it: they are rounded up to whole texels. */
  private readonly told = uniform(new Vector2(1, 1))
  private readonly telling = uniform(new Vector2(1, 1))
  /** Size of a tile, as a part of the picture. */
  private readonly tileSize = uniform(new Vector2(1, 1))
  private readonly flock: Flock
  private readonly rays: Rays | undefined
  /** Tiles that throw discs: the light of each, and where in it that is. */
  private readonly tiles: RenderTarget | undefined
  private readonly lights: RenderTarget | undefined
  private readonly discs = new InstancedBufferGeometry()
  /** Tiles that there is room for, those in use, how large one is as a part of the picture, and reads along its side. */
  private readonly grid = uniform(new Vector2(1, 1))
  private readonly used = uniform(new Vector2(1, 1))
  private readonly cell = uniform(new Vector2(1, 1))
  private readonly reads = uniform(1, 'int')
  /** Height of a tile before it is rounded to whole pixels: else a light turns into a disc at another softness in each window. */
  private readonly tile = uniform(1)
  /** So much smaller is the picture of the soft distance. */
  private readonly smaller: number
  /** Below this part of the picture, 0 to 1 from above, nothing is soft. */
  top = 1
  /** The control panel hides this part of it. Up to `hidden` nothing has to be drawn. */
  left = 0
  private readonly hidden = uniform(0)
  /** As `top`, with room for hot air. */
  private readonly softer = uniform(1)
  /** Height of the picture for one of its width. */
  private readonly aspect = uniform(1)
  /** One row of the picture, as a part of it. */
  private readonly pixel = uniform(1)
  /** Width and height of the world while the window has more pixels. Else the width is 0. */
  private readonly texels = uniform(new Vector2(0, 1))
  private readonly fitted = new Vector2()
  private readonly behind = new Color()

  /** `glow`: in so many sizes. `blur`: soft distance on a picture so much smaller, or 0. */
  constructor(
    renderer: WebGPURenderer,
    air: Air,
    world: RenderTarget,
    { glow, blur }: { glow: number; blur: number },
    mirror: Mirror,
    flock: Flock,
    rays?: Rays
  ) {
    this.flock = flock
    this.rays = rays
    this.renderer = renderer
    this.air = air
    this.world = world
    this.mirror = mirror
    this.smaller = blur
    if (blur) {
      const small = new RenderTarget(1, 1, { count: 2, ...SMOOTH })
      small.texture.generateMipmaps = true
      small.texture.minFilter = LinearMipmapLinearFilter
      const gathered = target()
      this.blurred = target()
      this.tiles = new RenderTarget(1, 1, { count: 2, ...SMOOTH })
      this.lights = target(lightFormat(renderer))
      const { blurred, tiles, lights } = this
      this.add(small, blur, 1, pixel => this.shrunk(pixel, blur))
      this.add(gathered, blur, blur, () => this.gathered(small))
      this.add(blurred, blur, blur, () => this.filled(gathered, small))
      this.addDiscs(small, lights, tiles, blur)
    }
    const { hasThings } = mirror
    const levels = Array.from({ length: glow }, (_, i) =>
      target(hasThings && i <= TOLD ? {} : lightFormat(renderer))
    )
    this.shining = levels[0]!
    if (hasThings) this.meeting = levels[TOLD]!
    /** Each is half as large as the one before. */
    const sizeOf = (level: number) => SMALLER << level
    this.add(levels[0]!, SMALLER, 1, pixel => this.bright(pixel))
    for (let i = 1; i < levels.length; i++) {
      const from = levels[i - 1]!
      const told = () => (i < TOLD ? thingsIn(from, i === TOLD - 1) : this.met(from))
      this.add(levels[i]!, sizeOf(i), sizeOf(i - 1), pixel =>
        spreadOut(from, pixel, 1, hasThings && i <= TOLD ? told() : undefined)
      )
    }
    for (let i = levels.length - 1; i > 0; i--) {
      const wide = (pixel: Node<'vec2'>) => spreadOut(levels[i]!, pixel, 0.9)
      this.add(levels[i - 1]!, sizeOf(i - 1), sizeOf(i), wide, true)
    }
    // For who measures the passes
    for (const [i, { to }] of this.passes.entries())
      to.texture.name = !blur || i >= SOFT ? 'glow' : i < TILED ? 'soft distance' : 'discs of light'
  }

  /** The passes that throw a disc for each small tile that shines. */
  private addDiscs(small: RenderTarget, to: RenderTarget, tiles: RenderTarget, blur: number) {
    this.add(tiles, 0, blur, () => this.collected(small))
    let middles = tiles.textures[1]!
    for (let i = 0; i < DRAWN; i++) {
      const [from, moved] = [middles, target()]
      this.add(moved, 0, blur, () => this.together(from))
      middles = moved.texture
    }
    const pixel = uniform(new Vector2())
    this.passes.push({
      to,
      by: blur,
      from: blur,
      quad: this.thrown(small, middles),
      pixel,
      adds: false,
    })
  }

  private add(
    to: RenderTarget,
    by: number,
    from: number,
    colour: (pixel: Node<'vec2'>) => Node<'vec4'>,
    adds = false
  ): void {
    const pixel = uniform(new Vector2())
    const quad = covering(colour(pixel))
    if (adds) {
      Object.assign(quad.material, {
        transparent: true,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      })
    }
    this.passes.push({ to, by, from, quad, pixel, adds })
  }

  dispose(): void {
    this.discs.dispose()
    for (const { to, quad } of this.passes) {
      to.dispose()
      ;(quad.material as NodeMaterial).dispose()
    }
  }

  setSize(width: number, height: number, isEnlarged: boolean): void {
    const { fitted } = this
    this.texels.value.set(isEnlarged ? width : 0, height)
    if (fitted.x === width && fitted.y === height) return
    fitted.set(width, height)
    for (const { to, pixel, by, from } of this.passes) {
      const size = by || this.readsOf(0) * from
      to.setSize(Math.ceil(width / size), Math.ceil(height / size))
      pixel.value.set(from / width, from / height)
    }
    if (this.tiles) this.grid.value.set(this.tiles.width, this.tiles.height)
    const { width: wide, height: high } = this.shining
    if (this.meeting) {
      const covers = (level: number) => {
        const by = 1 << level
        return [wide / by / Math.ceil(wide / by), high / by / Math.ceil(high / by)] as const
      }
      this.told.value.set(...covers(TOLD))
      this.telling.value.set(...covers(TOLD - 1))
      this.tileSize.value.set((1 << TOLD) / wide, (1 << TOLD) / high)
    }
    this.aspect.value = height / width
    this.pixel.value = 1 / height
  }

  /** Pixels of the small picture along the side of a tile. Even, so that one read between four of them is their mean. */
  private readsOf(soft: number): number {
    return 2 * Math.max(Math.round((tileOf(soft) * this.fitted.y) / this.smaller / 2), 1)
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    for (const { to, quad } of this.passes) await compile(this.renderer, quad, camera, to)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, passes, blurred, soft, top, left, smaller, used } = this
    this.pixels.value = soft.value * this.fitted.y
    this.lens.value = soft.value + LARGER * Math.min(soft.value / LARGER, 1)
    const reads = this.readsOf(this.lens.value)
    this.reads.value = reads / 2
    const { x: wide, y: high } = this.fitted
    const { x, y } = this.cell.value
      .set(1 / wide, 1 / high)
      .multiplyScalar(reads * Math.max(smaller, 1))
    if (x) used.value.set(Math.ceil(1 / x), Math.ceil(top / y))
    this.discs.instanceCount = Math.ceil((used.value.x * used.value.y) / EACH)
    const isSoft = blurred && soft.value > 0
    // What is as soft as the horizon has the largest disc of all
    const tile = (this.tile.value = tileOf(this.lens.value))
    const shines = isSoft && this.lens.value > DISC[0] * tile
    this.lowest.value = shines ? used.value.y * y + this.lens.value + (2 * smaller) / high : 0
    this.hidden.value = left - BESIDE / wide
    this.softer.value = isSoft || this.heat.value > 0 ? top + MOVES : 0
    // Else the places of a disc are so close that nothing lies between them, and nobody reads the smaller copies
    const isWide = Boolean(blurred) && levelOf(this.pixels.value / smaller) > 0
    if (blurred) passes[0]!.to.texture.mipmapsAutoUpdate = isWide
    // What is not drawn is black, and not soft
    const alpha = renderer.getClearAlpha()
    renderer.getClearColor(this.behind)
    renderer.setClearColor(0, 0)
    for (let i = isSoft ? 0 : blurred ? SOFT : 0; i < passes.length; i++) {
      const { quad, adds } = passes[i]!
      let { to } = passes[i]!
      if (blurred && i < SOFT) {
        if (i === FILLS ? !isWide : i >= TILED && !shines) continue
        if (i === GATHERS && !isWide) to = blurred
        const from = Math.max(Math.floor(to.width * left) - BESIDE, 0)
        to.scissorTest = i < SOFT - 1
        if (i < TILED) to.scissor.set(from, 0, to.width - from, Math.ceil(to.height * top))
        else to.scissor.set(0, 0, used.value.x, used.value.y)
      }
      renderer.setRenderTarget(to)
      renderer.autoClear = !adds
      renderer.render(quad as Object3D as Scene, camera)
    }
    renderer.autoClear = true
    renderer.setClearColor(this.behind, alpha)
  }

  private colour = (place: Node<'vec2'>) => texture(this.world.textures[0]!, place).level(float(0))
  /** Distance from the eye, 1 where the camera looks, and how much a pixel shines. See `isSky`. */
  private second = (place: Node<'vec2'>) => texture(this.world.textures[1]!, place).level(float(0))

  /** In a window with more pixels the middle of the nearest texel: the numbers of two things mixed would say something else. */
  private texelAt(place: Node<'vec2'>): Node<'vec2'> {
    const { texels } = this
    const middle = floor(place.mul(texels)).add(0.5).div(texels.max(1))
    return select(texels.x.greaterThan(0), middle, place)
  }

  /**
   * How large the disc is that a lens makes of a point, 0 to 1: nothing at what the camera looks at, and
   * from there on it grows as in a real one, with the way from the sharp place divided by the distance.
   * The sky is as soft as the horizon. At an edge before it and in a sail a pixel is a mixture, see `isSky`. That is
   * as soft as what stands before the sky, or a near sail and thin ropes would be lost in soft clouds.
   */
  private softness(second: Node<'vec4'>): Node<'float'> {
    const { x: before, y: from, z: to, w: behind } = this.sharp
    const sky = skyOf(second).toVar()
    const distance = second.x.sub(sky).div(sky.oneMinus().max(0.02)).toVar()
    const over = distance.max(0.001)
    const far = distance.sub(to).div(over).mul(behind).div(behind.sub(to))
    const near = from.sub(distance).div(over).mul(before).div(from.sub(before).max(0.001))
    // Beside the world there is no distance
    const there = distance.greaterThan(0.001).select(1, 0)
    const own = max(far.clamp(0, 1), near.clamp(0, MOST_NEAR).mul(there))
    return mix(own, 1, smoothstep(MOSTLY, 1, sky))
  }

  /**
   * Each colour counts as much as it is soft. So nothing of a sharp person gets into the background. The
   * second picture holds the light that is too bright, and in its last number how soft that is.
   */
  private shrunk(pixel: Node<'vec2'>, smaller: number): Node<'vec4'> {
    const lamps = property('vec4')
    const seen = Fn(() => {
      const sum = vec4(0).toVar()
      const [shine, some] = [vec3(0).toVar(), vec4(0).toVar()]
      lamps.assign(vec4(0))
      const beside = (smaller - 1) / 2
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const at = here().add(vec2(x, y).mul(pixel).mul(beside)).toVar()
        some.assign(this.second(at))
        const colour = vec4(this.colour(at).rgb.min(12), 1).toVar()
        colour.mulAssign(this.softness(some).max(0.0005))
        const lamp = some.y.clamp(0, 1).toVar()
        // Its colour is a little stronger than in the picture, which is too bright for it
        const strong = colour.rgb.div(peakOf(colour.rgb).max(0.0001)).add(1).div(2)
        shine.addAssign(colour.rgb.mul(strong).mul(lamp))
        // Its disc has the light. Before there is one the light is only spread, and so has to be stronger
        const taken = smoothstep(0, 0.4, lamp).mul(TAKEN).oneMinus()
        const spread = mix(lamp.mul(SPREAD).add(1), taken, this.isDisc(colour.a))
        sum.addAssign(vec4(colour.rgb.mul(spread), colour.a))
      }
      const soft = sum.a.div(4).toVar()
      const colour = sum.rgb.div(sum.a).toVar()
      If(soft.greaterThan(0.004), () => {
        // What the water mirrors and the clouds are as soft as all else there
        colour.assign(this.mirror.over(colour, some.xy, here()))
        colour.assign(this.flock.over(colour, here(), some.xy))
        const peak = peakOf(colour).toVar()
        const over = colour.mul(peak.sub(BRIGHT).max(0).div(peak.max(0.001))).toVar()
        // Not the sky and its sun
        over.mulAssign(skyOf(some).oneMinus())
        const light = shine.div(sum.a).mul(LAMPS).add(over).toVar()
        lamps.assign(vec4(light, peakOf(light).mul(soft)))
        colour.subAssign(over)
      })
      // Three.js would leave out what only the second picture needs
      return vec4(colour, 1).mul(soft).add(lamps.mul(0))
    })()
    return both(seen, lamps)
  }

  /**
   * Each place takes the colours of all whose disc reaches it. A small disc has fewer rings, about a pixel
   * apart. The largest reads a smaller picture. So nothing between two places is left out, and
   * nothing flickers.
   */
  private gathered(small: RenderTarget): Node<'vec4'> {
    return Fn(() => {
      const at = here()
      const sum = texture(small.texture, at).level(float(0)).toVar()
      const size = sum.a.toVar()
      const pixels = size.mul(this.pixels).div(this.smaller).toVar()
      If(pixels.greaterThan(0.2), () => {
        // One up to a radius of 1.2 pixels
        const rings = select(pixels.lessThan(1.2), 1, RINGS).toVar()
        const apart = select(rings.lessThan(2), ...APART).toVar()
        // As `levelOf`
        const level = log2(pixels.sub(CLOSED).max(0).mul(APART[1]).add(1)).toVar()
        apart.mulAssign(size)
        const radius = vec2(this.aspect, 1).mul(this.soft)
        for (let ring = 1; ring <= RINGS; ring++) {
          const around = () => {
            const far = apart.mul(ring).toVar()
            const way = radius.mul(far).toVar()
            for (let i = 0; i < PLACES * ring; i++) {
              const angle = ((i + (ring - 1) / 2) / (PLACES * ring)) * 2 * Math.PI
              const place = at.add(way.mul(vec2(Math.cos(angle), Math.sin(angle))))
              const other = texture(small.texture, place).level(level).toVar()
              // What is less soft has a smaller disc
              sum.addAssign(other.mul(smoothstep(0.7, 1, other.a.div(far.max(0.001)))))
            }
          }
          if (ring === 1) around()
          else If(rings.greaterThanEqual(ring), around)
        }
        sum.divAssign(
          rings
            .mul(rings.add(1))
            .mul(PLACES / 2)
            .add(1)
        )
      })
      return sum
    })()
  }

  /** Fills the gaps between the places of the discs. */
  private filled(gathered: RenderTarget, small: RenderTarget): Node<'vec4'> {
    return Fn(() => {
      const at = here()
      const sum = texture(gathered.texture, at).level(float(0)).toVar()
      const size = texture(small.texture, at).level(float(0)).a.toVar()
      If(size.mul(this.pixels).greaterThan(2), () => {
        const step = vec2(this.aspect, 1)
          .mul(this.soft)
          .mul(size.mul(0.45 / (RINGS + 0.5)))
          .toVar()
        for (const [x, y] of GAP) {
          sum.addAssign(texture(gathered.texture, at.add(vec2(x, y).mul(step))).level(float(0)))
        }
        sum.divAssign(GAP.length + 1)
      })
      return sum
    })()
  }

  /** The light of each tile, how soft it is, and where its middle is. So a disc moves as its light does. */
  private collected(small: RenderTarget): Node<'vec4'> {
    /** Where its middle is, and how bright the tile is. */
    const middle = property('vec3')
    const { reads, cell } = this
    const light = Fn(() => {
      const sum = vec4(0).toVar()
      const each = float(1).div(float(reads)).toVar()
      const own = floor(screenCoordinate.xy).toVar()
      middle.assign(vec3(0))
      // There is room for more tiles than there are when they are large
      If(own.x.mul(cell.x).lessThan(1).and(own.y.mul(cell.y).lessThan(1)), () => {
        Loop({ start: int(0), end: reads.mul(reads), type: 'int' }, ({ i }) => {
          const place = vec2(float(i.mod(reads)), float(i.div(reads)))
            .add(0.5)
            .mul(each)
            .toVar()
          const at = own.add(place).mul(cell)
          const one = texture(small.textures[1]!, at).level(float(0)).toVar()
          sum.addAssign(one)
          middle.addAssign(vec3(place.sub(0.5).mul(peakOf(one.rgb)), 0))
        })
      })
      const all = peakOf(sum.rgb).max(0.0001).toVar()
      const mean = sum.rgb.mul(each).mul(each).toVar()
      middle.assign(vec3(middle.xy.div(all), peakOf(mean)))
      return vec4(mean, sum.a.div(all)).add(middle.x.mul(0))
    })()
    return both(light, vec4(middle, 1))
  }

  /** Moves the middle of each tile toward the light around it. Its brightness goes with it: so a tile is one read. */
  private together(middles: Texture): Node<'vec4'> {
    const { tiles, grid, cell, lens } = this
    return Fn(() => {
      const own = texture(middles, here()).level(float(0)).xyz.toVar()
      const sum = vec3(0).toVar()
      If(own.z.greaterThan(0.001), () => {
        const { a: size } = texture(tiles!.texture, here()).level(float(0))
        const reach = size.mul(lens).div(cell.y).mul(TOGETHER).max(0.5)
        for (let y = -NEIGHBOURS; y <= NEIGHBOURS; y++) {
          for (let x = -NEIGHBOURS; x <= NEIGHBOURS; x++) {
            const at = here().add(vec2(x, y).div(grid)).toVar()
            const other = texture(middles, at).level(float(0)).xyz.toVar()
            const place = other.xy.add(vec2(x, y)).toVar()
            const way = place.sub(own.xy).div(reach).toVar()
            const near = dot(way, way).oneMinus().max(0)
            const strength = other.z.mul(near).mul(near)
            sum.addAssign(vec3(place, 1).mul(strength))
          }
        }
        own.xy.assign(sum.xy.div(sum.z.max(0.00001)))
      })
      return vec4(own, 1)
    })()
  }

  /** A disc for each tile with light. */
  private thrown(small: RenderTarget, middles: Texture): Mesh {
    const { discs, tiles, grid, used, cell, aspect, soft, lens, pixels } = this
    const corners = [0, 1, 2, 2, 1, 3]
    discs.setIndex(
      Array.from({ length: 6 * EACH }, (_, i) => 4 * Math.floor(i / 6) + corners[i % 6]!)
    )
    const colour = varyingProperty('vec3', 'discColour')
    const own = varyingProperty('float', 'discSize')
    const edge = varyingProperty('float', 'discEdge')
    const from = varyingProperty('vec2', 'discFrom')
    const toSide = varyingProperty('vec2', 'discSide')
    const material = new NodeMaterial()
    material.vertexNode = Fn(() => {
      const number = int(instanceIndex.mul(EACH).add(vertexIndex.div(4))).toVar()
      const wide = int(used.x)
      const tile = vec2(float(number.mod(wide)), float(number.div(wide))).toVar()
      const middle = tile.add(0.5).div(grid).toVar()
      const light = texture(tiles!.texture, middle).level(float(0)).toVar()
      // Radius as a part of the height
      const radius = max(light.a.mul(lens), cell.y.mul(0.3)).toVar()
      const part = cell.x.mul(cell.y).div(aspect).div(radius.mul(radius).mul(Math.PI))
      // Where the picture becomes sharp the light is where it was
      const thrown = light.rgb.mul(part).mul(this.isDisc(light.a)).toVar()
      const peak = peakOf(thrown).toVar()
      // Most tiles have none. Their discs lie outside of the picture
      const place = vec2(2).toVar()
      If(peak.greaterThan(LEAST_LIGHT).and(tile.y.lessThan(used.y)), () => {
        colour.assign(thrown.mul(peak.sub(LEAST_LIGHT).div(peak)))
        own.assign(light.a)
        // One pixel wider for its edge
        edge.assign(float(this.smaller).div(pixels.div(soft)).div(radius))
        const corner = vec2(float(vertexIndex.mod(2)), float(vertexIndex.div(2).mod(2)))
          .mul(2)
          .sub(1)
        from.assign(corner.mul(edge.add(1)))
        const at = tile
          .add(0.5)
          .add(texture(middles, middle).level(float(0)).xy)
          .mul(cell)
          .toVar()
        toSide.assign(at.sub(0.5).mul(2 * CUT))
        place.assign(
          at
            .add(from.mul(radius).mul(vec2(aspect, 1)))
            .mul(vec2(2, -2))
            .add(vec2(-1, 1))
        )
      })
      return vec4(place, 0, 1)
    })()
    material.fragmentNode = Fn(() => {
      const far = from.length().toVar()
      const disc = smoothstep(edge.add(1), float(1).sub(edge), far)
      const tube = smoothstep(
        edge.add(1),
        float(1).sub(edge),
        from.add(toSide.mul(toSide.length())).length()
      )
      const rim = smoothstep(0.5, 0.95, far).mul(RIM).add(MIDDLE)
      // What stands before the light hides it
      const there = texture(small.texture, here()).level(float(0)).a
      const free = smoothstep(0.5, 0.85, there.div(own.max(0.001)))
      return vec4(colour.mul(disc).mul(tube).mul(rim).mul(free), 0)
    })()
    Object.assign(material, {
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      forceSinglePass: true,
    })
    const mesh = new Mesh(discs, material)
    mesh.frustumCulled = false
    return mesh
  }

  /** Whether what shines is so soft that it shows as a disc: 0 to 1. */
  private isDisc = (size: Node<'float'>) => smoothstep(...DISC, size.mul(this.lens).div(this.tile))

  /** The light of all discs at a place. */
  private lit = Fn(([place]: [Node<'vec2'>]) => {
    const light = vec3(0).toVar()
    If(place.y.lessThan(this.lowest), () => {
      light.assign(texture(this.lights!.texture, place).level(float(0)).rgb)
      const peak = peakOf(light).toVar()
      If(peak.greaterThan(0), () => {
        // Its colour gets deeper, because the last step makes all that is bright paler
        const hue = light.div(peak.max(0.0001))
        light.assign(hue.pow(1.25).mul(peak).div(peak.div(MOST_LIGHT).add(1)))
      })
    })
    return light
  })

  /** Only what shines by itself. Its opacity is more than 0 where things are. */
  private bright(pixel: Node<'vec2'>): Node<'vec4'> {
    return Fn(() => {
      const sum = vec3(0).toVar()
      const thing = float(0).toVar()
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const at = here().add(vec2(x, y).mul(pixel)).toVar()
        const second = this.second(at).toVar()
        thing.assign(select(isThing(second.xy), 1, thing))
        If(second.y.greaterThan(0), () => {
          const colour = this.colour(at).rgb.mul(second.y).toVar()
          // Where a light is soft its disc glows
          if (this.lights) colour.mulAssign(this.isDisc(this.softness(second)).oneMinus())
          // One bright pixel must not flash when it comes and goes
          sum.addAssign(colour.div(peakOf(colour).mul(0.12).add(1)))
        })
      }
      if (this.lights) sum.addAssign(this.lit(here()).mul(GLOWS))
      return vec4(sum.div(4), thing)
    })()
  }

  /** For the size `TOLD`: more than 0 where water can mirror a thing. `from`: the size before it. */
  private met(from: RenderTarget): Node<'float'> {
    const things = (place: Node<'vec2'>) =>
      texture(from.texture, place.mul(this.telling)).level(float(0)).a
    return this.mirror.meets(here().div(this.told).toVar(), this.tileSize, things)
  }

  /**
   * The place that hot air shows at a place: it wavers and rises over far hot ground, up to a little above the
   * horizon, and over fire and lava. Nothing of it at what the camera looks at.
   */
  private shimmering(place: Node<'vec2'>, overGround: boolean): Node<'vec2'> {
    const { heat, time, soft, aspect } = this
    const below = texture(this.shining.texture, place.add(vec2(0, RISES))).level(float(0)).rgb
    // Fire is red, spells are not
    const strength = smoothstep(0.04, 0.6, below.r.sub(below.b)).mul(OVER_FIRE).toVar()
    const ground = () => {
      const own = this.second(place).toVar()
      const over = this.softness(own).toVar()
      If(own.y.lessThan(-0.5).and(own.y.greaterThan(-1.02)), () => {
        // In the sky it ends softly over the land
        over.assign(0)
        for (const up of [1, 2, 3]) {
          const land = this.second(place.add(vec2(0, 0.022 * up)))
          over.addAssign(this.softness(land).mul(skyOf(land).oneMinus()).div(3))
        }
      })
      strength.addAssign(over.mul(heat).mul(soft.mul(0.1).add(OVER_GROUND)))
    }
    if (overGround) If(heat.greaterThan(0).and(place.y.lessThan(this.softer)), ground)
    const shown = place.toVar()
    If(strength.greaterThan(STILL), () => {
      const x = place.x.div(aspect).toVar()
      const waves = vec2(
        sin(
          place.y
            .mul(190)
            .add(time.mul(5))
            .add(sin(x.mul(43).add(time)).mul(3))
        )
          .mul(0.6)
          .add(sin(place.y.mul(410).add(time.mul(9)).add(x.mul(70))).mul(0.4)),
        sin(place.y.mul(150).add(time.mul(4)).sub(x.mul(90))).mul(0.5)
      )
      shown.addAssign(waves.mul(strength).mul(vec2(aspect, 1)))
    })
    return shown
  }

  /** The colour of a pixel of the screen, beside the control panel. */
  private beside({ far, water, wild, rays: hasRays }: Shows): Node<'vec3'> {
    const { air, shining, glow } = this
    const rays = hasRays ? this.rays : undefined
    const blurred = far ? this.blurred : undefined
    const at = this.shimmering(here(), far && wild).toVar()
    const second = this.second(this.texelAt(at)).toVar()
    if (water === 'only') Discard(second.y.greaterThanEqual(-MIRRORS))
    const colour = vec3(0).toVar()
    const clouds = this.flock.at(at)
    /** So much of the colour is from the soft picture. */
    const part = float(0).toVar()
    const soft = vec3(0).toVar()
    if (blurred) {
      const size = float(0).toVar()
      If(at.y.lessThan(this.softer), () => void size.assign(this.softness(second)))
      // Air and glass part red from blue, more toward the corners. Nothing of it where it is sharp
      const apart = at.sub(0.5).mul(size).mul(this.soft.div(APART_FROM).min(1)).mul(FRINGE).toVar()
      const read = (place: Node<'vec2'>) => texture(blurred.texture, place).level(float(0)).toVar()
      // The discs grow from nothing. Only where they are about as small as a pixel both pictures mix
      const own = smoothstep(0.5, 1.8, size.mul(this.pixels)).toVar()
      If(own.greaterThan(0), () => {
        const [red, green, blue] = [read(at.add(apart)), read(at), read(at.sub(apart))]
        soft.assign(
          vec3(
            red.r.div(red.a.max(0.0005)),
            green.g.div(green.a.max(0.0005)),
            blue.b.div(blue.a.max(0.0005))
          )
        )
        part.assign(own)
        // A star is too small for a disc: it would be lost. So it stays a point, as on photos, behind the clouds
        const stars = () =>
          If(
            skyOf(second)
              .greaterThan(0.98)
              .and(second.y.greaterThan(-(1 + STARLESS) / 2)),
            () => {
              const beside = vec2(this.aspect, 1)
                .mul(max(WIDE, this.pixel.mul(STAR)))
                .toVar()
              colour.assign(this.colour(at).rgb)
              const star = colour.toVar()
              const sides = [
                [1, 0],
                [0, 1],
              ].map(([x, y]) => {
                const way = beside.mul(vec2(x!, y!))
                return [at.add(way).toVar(), at.sub(way).toVar()] as const
              })
              const brighter = ([one, two]: readonly [Node<'vec2'>, Node<'vec2'>]) =>
                void star.assign(
                  star.min(colour.sub(max(this.colour(one).rgb, this.colour(two).rgb)))
                )
              // Mostly the sky at two of its sides already says that there is none
              brighter(sides[0]!)
              If(peakOf(star).greaterThan(0), () => {
                brighter(sides[1]!)
                If(peakOf(star).greaterThan(0), () => {
                  // The sky between two leaves is brighter than these, but no star
                  const isOpen = sides
                    .flat()
                    .map(one => skyOf(this.second(one)))
                    .reduce((one, two) => min(one, two))
                  star.mulAssign(clouds.a.mul(isOpen.greaterThan(0.98).select(1, 0)))
                  soft.addAssign(star.max(0))
                })
              })
            }
          )
        if (wild) stars()
      })
    }
    // The image of a soft tower in the water is as soft as the tower
    const found: Found = place => {
      if (!blurred) return this.colour(place).rgb
      const isSoft = smoothstep(
        0.5,
        1.8,
        this.softness(this.second(place)).mul(this.pixels)
      ).toVar()
      const image = vec3(0).toVar()
      If(isSoft.lessThan(1), () => void image.assign(this.colour(place).rgb))
      If(isSoft.greaterThan(0), () => {
        const seen = texture(blurred.texture, place).level(float(0)).toVar()
        const wide = seen.rgb.div(seen.a.max(0.0005)).toVar()
        wide.addAssign(this.lit(place))
        image.assign(mix(image, wide, isSoft))
      })
      return image
    }
    If(part.lessThan(1), () => {
      colour.assign(this.colour(at).rgb)
      if (water) {
        const { meeting } = this
        const meets = meeting && texture(meeting.texture, at.mul(this.told)).level(float(0)).a
        colour.assign(this.mirror.over(colour, second.xy, at, found, meets))
      }
      colour.assign(this.flock.over(colour, at, second.xy, clouds))
    })
    if (blurred) {
      colour.assign(mix(colour, soft, part))
    }
    if (this.blurred) colour.addAssign(this.lit(here()))
    if (rays) colour.assign(rays.over(colour, at, second.xy, clouds.a))
    // What shines keeps its own colours where it is sharp: the glow lies around it
    const around = smoothstep(0, 0.6, second.y).mul(0.9).mul(part.oneMinus()).oneMinus()
    colour.addAssign(texture(shining.texture, at).level(float(0)).rgb.mul(glow).mul(around))
    // Darker toward the corners, a little
    const aside = at.sub(0.5)
    colour.mulAssign(float(1).sub(dot(aside, aside).mul(0.55)))
    return developed(colour, air)
  }

  /** The colour of a pixel of the screen. */
  private shownWith = (shows: Shows): Node<'vec4'> =>
    Fn(() => {
      const all = vec3(0).toVar()
      If(here().x.greaterThan(this.hidden), () => void all.assign(this.beside(shows)))
      return vec4(all, 1)
    })()

  /** All that can be there, for the whole picture. */
  readonly shown = this.shownWith({ far: true, water: true, ...SETS.at(-1)! })
  /** The same in three parts: the rows down to `split`, those below, and over both the pixels of water. One of `sets` fits. */
  readonly sets = SETS.map(rare => ({
    upper: this.shownWith({ far: true, water: false, ...rare }),
    lower: this.shownWith({ far: false, water: false, ...rare }),
    watery: this.shownWith({ far: true, water: 'only', ...rare }),
  }))
  /** The first of `sets` that has all of this picture. */
  get fits(): number {
    const { blurred, stars, heat, soft, rays } = this
    const isWild = (blurred && stars && soft.value > 0) || heat.value > 0
    return SETS.findIndex(one => one.wild >= isWild && one.rays >= Boolean(rays?.areSeen))
  }
  /** Below this part of the picture nothing is far enough to be soft or to waver. */
  readonly split = this.softer.clamp(0, 1)
}

/** A soft square of 13 pixels from 5 reads, for each step down or up. */
function spreadOut(
  from: RenderTarget,
  pixel: Node<'vec2'>,
  strength: number,
  opacity: Node<'float'> = float(1)
): Node<'vec4'> {
  const read = (x: number, y: number) =>
    texture(from.texture, here().add(vec2(x, y).mul(pixel))).level(float(0)).rgb
  const around = read(-1, -1).add(read(1, -1)).add(read(-1, 1)).add(read(1, 1))
  return vec4(
    read(0, 0)
      .add(around)
      .mul(strength / 5),
    opacity
  )
}

/**
 * More than 0 where a texel of half the size has things below it, by the opacity of the size before. `wide`: also up to
 * two texels of that beside it. Read between texels then, no gap is left up to a tile of `Mirror.meets` away. Each
 * read lies between four texels and has all of them.
 */
function thingsIn(from: RenderTarget, wide: boolean): Node<'float'> {
  const middle = floor(screenCoordinate.xy).mul(2).add(1)
  const beside = wide ? [-2, 0, 2] : [0]
  return beside
    .flatMap(x =>
      beside.map(y => middle.add(vec2(x, y)).div(vec2(textureSize(texture(from.texture)))))
    )
    .map(place => texture(from.texture, place).level(float(0)).a)
    .reduce((sum, one) => sum.add(one))
}

/** The brightest colour that is shown as it is. What is brighter comes ever closer to the end. */
const HELD = 0.75

/** Light becomes a colour of the screen. Its hue stays, only what is bright is held back. */
const developed = (light: Node<'vec3'>, air: Air): Node<'vec3'> => {
  const x = light.mul(air.exposure).toVar()
  const peak = max(x.r, x.g, x.b, 0.0001).toVar()
  const over = peak
    .sub(HELD)
    .max(0)
    .div(1 - HELD)
  const held = peak.min(HELD).add(
    over
      .negate()
      .exp()
      .oneMinus()
      .mul(1 - HELD)
  )
  // Very bright light takes some white, or fire would be flat
  const white = over.mul(0.12).clamp(0, 0.6)
  return toScreen(mix(x.mul(held.div(peak)), vec3(held), white).clamp(0, 1))
}

const toScreen = (light: Node<'vec3'>) =>
  light
    .pow(1 / 2.4)
    .mul(1.055)
    .sub(0.055)
    .max(light.mul(12.92).min(0.04045))
