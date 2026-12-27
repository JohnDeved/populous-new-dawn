/**
 * From the light of the world to the colours of the screen: soft distance, glow, exposure and the
 * colours of the mood. The first two are worked out on smaller pictures.
 *
 * Soft distance is that of a lens. All colours are gathered from the disc around a pixel. What shines is
 * far too bright and small for that: its light is thrown as a disc of its own, one for each small tile.
 */
import {
  dot,
  float,
  Fn,
  If,
  instanceIndex,
  int,
  Loop,
  max,
  mix,
  screenUV,
  select,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  DstAlphaFactor,
  HalfFloatType,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  type Node,
  NodeMaterial,
  OneFactor,
  type OrthographicCamera,
  RenderTarget,
  RGFormat,
  type Texture,
  Vector2,
  Vector4,
  type WebGPURenderer,
  ZeroFactor,
} from 'three/webgpu'
import { both, compile, covering, lightFormat } from './light.ts'
import type { Mirror } from './mirror.ts'
import type { Air } from './moods.ts'
import type { Flock } from './flock.ts'
import type { Rays } from './rays.ts'

/** The largest glow is worked out on a quarter of the size each way. */
const SMALLER = 4
/** Places around a pixel for the soft distance: so many rings, each with 7 places more. All count the same. */
const RINGS: Record<number, number> = { 2: 3, 4: 2 }
const placesOf = (rings: number) =>
  Array.from({ length: rings }, (_ring, ring) =>
    Array.from({ length: 7 * (ring + 1) }, (_, i) => {
      const angle = ((i + ring / 2) / (7 * (ring + 1))) * 2 * Math.PI
      return [Math.cos(angle), Math.sin(angle), (ring + 1) / (rings + 0.5)] as const
    })
  ).flat()
/** Places evenly in the gap between the places, to fill it. */
const GAP = Array.from({ length: 7 }, (_, i) => {
  const angle = (i / 7) * 2 * Math.PI
  return [Math.cos(angle), Math.sin(angle)] as const
})
/** What shines by itself has so much more light than the picture shows. Its disc gets it. */
const LAMPS = 7
/** Light above this is too bright for the film, wherever it is from, and gets a disc as well. */
const BRIGHT = 2.2
/** No disc is brighter than this, and none fainter than the second is drawn. */
const [MOST_LIGHT, LEAST_LIGHT] = [2.6, 0.012]
/** The middle of a disc, and how much brighter its rim is. */
const [MIDDLE, RIM] = [0.86, 0.34]
/** The picture is so many tiles high. Each can throw one disc. */
const TILES = 122
/** At the sides of the picture the tube of the lens cuts so much of a disc. */
const CUT = 0.75
/** What stands close before the camera never has a larger disc than this part of the largest. */
const MOST_NEAR = 0.15
/**
 * The tiles of one flame draw their light together, so that it becomes one clear disc: so many times, from
 * so many tiles on each side, and no farther than this part of the largest disc.
 */
const [DRAWN, NEIGHBOURS, TOGETHER] = [2, 3, 1.1]
/** So much of the colour of what shines is taken from the soft picture, because its disc has it. */
const TAKEN = 0.6
/** The discs of what shines are not ready: without them its light is only spread, so much stronger. */
const DISCS: boolean = false
const SPREAD = 2.5
/** Passes of the soft distance. */
const SOFT = DISCS ? 5 + DRAWN : 3

/** 0 to 1, left above first. */
const here = () => screenUV
const SMOOTH = {
  type: HalfFloatType,
  depthBuffer: false,
  magFilter: LinearFilter,
  minFilter: LinearFilter,
} as const
const target = (format?: object) => new RenderTarget(1, 1, { ...SMOOTH, ...format })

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

/** The brightest of the three. */
const peakOf = (light: Node<'vec3'>) => max(light.r, light.g, light.b)

export class Film {
  /** Distances from the eye, 1 where the camera looks: the largest disc before, sharp from, sharp to, the largest behind. */
  readonly sharp = uniform(new Vector4(0, 0, 10, 11))
  /** Radius of the largest disc, as a part of the height of the picture, and in pixels. */
  readonly soft = uniform(0)
  private readonly pixels = uniform(0)
  readonly glow = uniform(1)
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  private readonly world: RenderTarget
  private readonly mirror: Mirror
  private readonly passes: Pass[] = []
  private readonly blurred: RenderTarget | undefined
  private readonly shining: RenderTarget
  private readonly flock: Flock
  private readonly rays: Rays | undefined
  /** Tiles that throw discs: the light of each, and where in it that is. */
  private readonly tiles: RenderTarget | undefined
  private readonly discs = new InstancedBufferGeometry()
  /** Tiles beside and above each other, and reads along a side of one. */
  private readonly grid = uniform(new Vector2(1, 1))
  private readonly reads = uniform(1, 'int')
  /** So much smaller is the picture of the soft distance. */
  private readonly smaller: number
  /** Below this part of the picture, 0 to 1 from above, nothing is soft. */
  top = 1
  /** Height of the picture for one of its width. */
  private readonly aspect = uniform(1)
  private readonly fitted = new Vector2()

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
      const gathered = target()
      this.blurred = target()
      this.tiles = new RenderTarget(1, 1, { count: 2, ...SMOOTH })
      const { blurred, tiles } = this
      this.add(small, blur, 1, pixel => this.shrunk(pixel, blur))
      this.add(gathered, blur, blur, () => this.gathered(small, RINGS[blur]!))
      this.add(blurred, blur, blur, () => this.filled(gathered, RINGS[blur]!))
      if (DISCS) this.addDiscs(small, blurred, tiles, blur)
    }
    const levels = Array.from({ length: glow }, () => target(lightFormat(renderer)))
    this.shining = levels[0]!
    /** Each is half as large as the one before. */
    const sizeOf = (level: number) => SMALLER << level
    this.add(levels[0]!, SMALLER, 1, pixel => this.bright(pixel))
    for (let i = 1; i < levels.length; i++) {
      this.add(levels[i]!, sizeOf(i), sizeOf(i - 1), pixel => spreadOut(levels[i - 1]!, pixel, 1))
    }
    for (let i = levels.length - 1; i > 0; i--) {
      const wide = (pixel: Node<'vec2'>) => spreadOut(levels[i]!, pixel, 0.9)
      this.add(levels[i - 1]!, sizeOf(i - 1), sizeOf(i), wide, true)
    }
  }

  /** The passes that throw a disc for each small tile that shines. */
  private addDiscs(small: RenderTarget, blurred: RenderTarget, tiles: RenderTarget, blur: number) {
    this.add(tiles, 0, blur, () => this.collected(small))
    let middles = tiles.textures[1]!
    for (let i = 0; i < DRAWN; i++) {
      const [from, to] = [middles, target({ format: RGFormat })]
      this.add(to, 0, blur, () => this.together(from))
      middles = to.texture
    }
    const pixel = uniform(new Vector2())
    const quad = this.thrown(small, middles)
    this.passes.push({ to: blurred, by: blur, from: blur, quad, pixel, adds: true })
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

  setSize(width: number, height: number): void {
    const { fitted } = this
    if (fitted.x === width && fitted.y === height) return
    fitted.set(width, height)
    const reads = Math.max(Math.round(height / this.smaller / TILES), 1)
    this.reads.value = reads
    for (const { to, pixel, by, from } of this.passes) {
      const size = by || reads * from
      to.setSize(Math.ceil(width / size), Math.ceil(height / size))
      pixel.value.set(from / width, from / height)
    }
    if (DISCS && this.tiles) this.grid.value.set(this.tiles.width, this.tiles.height)
    this.aspect.value = height / width
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    for (const { to, quad } of this.passes) await compile(this.renderer, quad, camera, to)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, passes, blurred, soft, top } = this
    this.pixels.value = soft.value * this.fitted.y
    this.discs.instanceCount = this.grid.value.x * Math.ceil(this.grid.value.y * top)
    // Without soft distance its passes would be for nothing
    for (let i = blurred && !soft.value ? SOFT : 0; i < passes.length; i++) {
      const { to, quad, adds } = passes[i]!
      if (blurred && i < SOFT) {
        to.scissorTest = top < 1
        to.scissor.set(0, 0, to.width, Math.ceil(to.height * top))
      }
      renderer.setRenderTarget(to)
      renderer.autoClear = !adds
      renderer.render(quad, camera)
    }
    renderer.autoClear = true
  }

  private colour = (place: Node<'vec2'>) => texture(this.world.textures[0]!, place).level(float(0))
  /** Distance from the eye, 1 where the camera looks, and how much a pixel shines. See `isSky`. */
  private second = (place: Node<'vec2'>) => texture(this.world.textures[1]!, place).level(float(0))

  /**
   * How large the disc is that a lens makes of a point, 0 to 1: nothing at what the camera looks at, and
   * from there on it grows as in a real one, with the way from the sharp place divided by the distance.
   * The sky is as soft as the horizon. At an edge before it a pixel is a mixture, see `isSky`.
   */
  private softness(second: Node<'vec4'>): Node<'float'> {
    const { x: before, y: from, z: to, w: behind } = this.sharp
    const sky = select(second.y.greaterThan(-1.02), second.y.negate().clamp(0, 1), 0).toVar()
    const distance = second.x.sub(sky).div(sky.oneMinus().max(0.02)).toVar()
    const over = distance.max(0.001)
    const far = distance.sub(to).div(over).mul(behind).div(behind.sub(to))
    const near = from.sub(distance).div(over).mul(before).div(from.sub(before).max(0.001))
    // Beside the world there is no distance
    const there = distance.greaterThan(0.001).select(1, 0)
    return mix(max(far.clamp(0, 1), near.clamp(0, MOST_NEAR).mul(there)), 1, sky)
  }

  /**
   * Each colour counts as much as it is soft. So nothing of a sharp person gets into the background. The
   * second picture holds the light that is too bright, and in its last number how soft that is.
   */
  private shrunk(pixel: Node<'vec2'>, smaller: number): Node<'vec4'> {
    const lamps = vec4(0).toVar()
    const seen = Fn(() => {
      const sum = vec4(0).toVar()
      const [shine, some] = [vec3(0).toVar(), vec4(0).toVar()]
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
        shine.addAssign(colour.rgb.mul(colour.rgb).div(peakOf(colour.rgb).max(0.0001)).mul(lamp))
        const isDisc = smoothstep(1, 3, colour.a.mul(this.pixels))
        const taken = smoothstep(0, 0.4, lamp).mul(isDisc).mul(TAKEN).oneMinus()
        sum.addAssign(vec4(colour.rgb.mul(DISCS ? taken : lamp.mul(SPREAD).add(1)), colour.a))
      }
      const soft = sum.a.div(4).toVar()
      const colour = sum.rgb.div(sum.a).toVar()
      If(soft.greaterThan(0.004), () => {
        // What the water mirrors and the clouds are as soft as all else there
        colour.assign(this.mirror.over(colour, some.xy, here()))
        colour.assign(this.flock.over(colour, here(), some.xy))
        const peak = peakOf(colour).toVar()
        const over = colour.mul(peak.sub(BRIGHT).max(0).div(peak.max(0.001))).toVar()
        const light = shine.div(sum.a).mul(LAMPS).add(over).toVar()
        lamps.assign(vec4(light, peakOf(light).mul(soft)))
        if (DISCS) colour.subAssign(over)
      })
      return vec4(colour, 1).mul(soft)
    })()
    return both(seen, lamps)
  }

  /** Each place takes the colours of all whose disc reaches it. */
  private gathered(small: RenderTarget, rings: number): Node<'vec4'> {
    const places = placesOf(rings)
    return Fn(() => {
      const at = here()
      const sum = texture(small.texture, at).level(float(0)).toVar()
      const size = sum.a.toVar()
      If(size.mul(this.pixels).greaterThan(0.4), () => {
        const radius = vec2(this.aspect, 1).mul(this.soft).mul(size).toVar()
        for (const [x, y, far] of places) {
          const place = at.add(vec2(x, y).mul(far).mul(radius))
          const other = texture(small.texture, place).level(float(0)).toVar()
          // What is less soft has a smaller disc
          sum.addAssign(other.mul(smoothstep(0.7, 1, other.a.div(size.mul(far).max(0.001)))))
        }
        sum.divAssign(places.length + 1)
      })
      return sum
    })()
  }

  /** Fills the gaps between the places of the discs. */
  private filled(gathered: RenderTarget, rings: number): Node<'vec4'> {
    return Fn(() => {
      const at = here()
      const sum = texture(gathered.texture, at).level(float(0)).toVar()
      const size = sum.a.clamp(0, 1).mul(0.42 / (rings + 0.5))
      const step = vec2(this.aspect, 1).mul(this.soft).mul(size).toVar()
      for (const [x, y] of GAP) {
        sum.addAssign(texture(gathered.texture, at.add(vec2(x, y).mul(step))).level(float(0)))
      }
      return sum.div(GAP.length + 1)
    })()
  }

  /** The light of each tile, how soft it is, and where its middle is. So a disc moves as its light does. */
  private collected(small: RenderTarget): Node<'vec4'> {
    const middle = vec2(0).toVar()
    const { reads, grid } = this
    const light = Fn(() => {
      const sum = vec4(0).toVar()
      const each = float(1).div(float(reads)).toVar()
      Loop({ start: int(0), end: reads.mul(reads), type: 'int' }, ({ i }) => {
        const place = vec2(float(i.mod(reads)), float(i.div(reads)))
          .add(0.5)
          .mul(each)
          .sub(0.5)
          .toVar()
        const one = texture(small.textures[1]!, here().add(place.div(grid)))
          .level(float(0))
          .toVar()
        sum.addAssign(one)
        middle.addAssign(place.mul(peakOf(one.rgb)))
      })
      const all = peakOf(sum.rgb).max(0.0001).toVar()
      middle.divAssign(all)
      return vec4(sum.rgb.mul(each).mul(each), sum.a.div(all))
    })()
    return both(light, vec4(middle, 0, 1))
  }

  /** Moves the middle of each tile toward the light around it. */
  private together(middles: Texture): Node<'vec4'> {
    const { tiles, grid, soft } = this
    return Fn(() => {
      const own = texture(middles, here()).level(float(0)).xy.toVar()
      const sum = vec3(0).toVar()
      const light = texture(tiles!.texture, here()).level(float(0)).toVar()
      If(peakOf(light.rgb).greaterThan(0.001), () => {
        const reach = light.a.mul(soft).mul(grid.y).mul(TOGETHER).max(0.5)
        for (let y = -NEIGHBOURS; y <= NEIGHBOURS; y++) {
          for (let x = -NEIGHBOURS; x <= NEIGHBOURS; x++) {
            const at = here().add(vec2(x, y).div(grid)).toVar()
            const place = texture(middles, at).level(float(0)).xy.add(vec2(x, y)).toVar()
            const way = place.sub(own).div(reach).toVar()
            const near = dot(way, way).oneMinus().max(0)
            const strength = peakOf(texture(tiles!.texture, at).level(float(0)).rgb)
              .mul(near)
              .mul(near)
            sum.addAssign(vec3(place, 1).mul(strength))
          }
        }
        own.assign(sum.xy.div(sum.z.max(0.00001)))
      })
      return vec4(own, 0, 1)
    })()
  }

  /** A disc for each tile with light. */
  private thrown(small: RenderTarget, middles: Texture): Mesh {
    const { discs, tiles, grid, aspect, soft, pixels } = this
    discs.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    const corner = vec2(
      vertexIndex.mod(2).toFloat().mul(2).sub(1),
      vertexIndex.add(1).mod(6).greaterThan(2).select(1, -1)
    )
    const wide = int(grid.x)
    const tile = vec2(
      float(instanceIndex.toInt().mod(wide)),
      float(instanceIndex.toInt().div(wide))
    )
    const middle = tile.add(0.5).div(grid)
    const light = texture(tiles!.texture, middle).level(float(0))
    const aside = texture(middles, middle).level(float(0)).xy
    const at = middle.add(aside.div(grid))
    // Radius as a part of the height, never below 2 pixels of the small picture
    const small2 = float(2 * this.smaller).div(pixels.div(soft))
    const radius = max(light.a.mul(soft), small2)
    const part = float(1).div(grid.x.mul(grid.y).mul(aspect)).div(radius.mul(radius).mul(Math.PI))
    // Where the picture becomes sharp the light is where it was
    const begins = smoothstep(0.5, 1.5, light.a.mul(soft).div(small2))
    const thrown = light.rgb.mul(part).mul(begins)
    const peak = peakOf(thrown)
    const held = peak.sub(LEAST_LIGHT).max(0).div(peak.div(MOST_LIGHT).add(1)).div(peak.max(0.0001))
    const colour = varying(thrown.mul(held))
    const own = varying(light.a)
    // One pixel wider for its edge
    const edge = varying(float(this.smaller).div(pixels.div(soft)).div(radius))
    const from = varying(corner.mul(edge.add(1)))
    const place = at.add(corner.mul(edge.add(1)).mul(radius).mul(vec2(aspect, 1)))
    const lens = varying(at.sub(0.5).mul(vec2(2 * CUT, 2 * CUT)))
    const material = new NodeMaterial()
    material.vertexNode = select(
      held.greaterThan(0),
      vec4(place.mul(vec2(2, -2)).add(vec2(-1, 1)), 0, 1),
      vec4(2, 2, 0, 1)
    )
    material.fragmentNode = Fn(() => {
      const far = from.length().toVar()
      const disc = smoothstep(edge.add(1), float(1).sub(edge), far)
      const tube = smoothstep(
        edge.add(1),
        float(1).sub(edge),
        from.add(lens.mul(lens.length())).length()
      )
      const rim = smoothstep(0.5, 0.95, far).mul(RIM).add(MIDDLE)
      // What stands before the light hides it
      const there = texture(small.texture, here()).level(float(0)).a
      const free = smoothstep(0.5, 0.85, there.div(own.max(0.001)))
      return vec4(colour.mul(disc).mul(tube).mul(rim).mul(free), 0)
    })()
    // The colours below are already multiplied by how soft they are
    Object.assign(material, {
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: DstAlphaFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      forceSinglePass: true,
    })
    const mesh = new Mesh(discs, material)
    mesh.frustumCulled = false
    return mesh
  }

  /** Only what shines by itself. */
  private bright(pixel: Node<'vec2'>): Node<'vec4'> {
    return Fn(() => {
      const sum = vec3(0).toVar()
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const at = here().add(vec2(x, y).mul(pixel)).toVar()
        const colour = this.colour(at).rgb.mul(this.second(at).y.max(0)).toVar()
        // One bright pixel must not flash when it comes and goes
        sum.addAssign(colour.div(max(colour.r, colour.g, colour.b).mul(0.12).add(1)))
      }
      return vec4(sum.div(4), 1)
    })()
  }

  /** The colour of a pixel of the screen. */
  readonly shown: Node<'vec4'> = Fn(() => {
    const { air, blurred, shining, glow, rays } = this
    const at = here()
    const second = this.second(at).toVar()
    const colour = this.colour(at).rgb.toVar()
    const isSharp = float(1).toVar()
    if (blurred) {
      // The discs grow from nothing. Only where they are about as small as a pixel both pictures mix
      isSharp.assign(smoothstep(0.5, 1.8, this.softness(second).mul(this.pixels)).oneMinus())
    }
    If(isSharp.greaterThan(0), () => {
      colour.assign(this.mirror.over(colour, second.xy, at))
      colour.assign(this.flock.over(colour, at, second.xy))
    })
    if (blurred) {
      const all = texture(blurred.texture, at).level(float(0)).toVar()
      colour.assign(mix(all.rgb.div(all.a.max(0.0005)), colour, isSharp))
    }
    if (rays) colour.addAssign(rays.light(at, second.xy))
    // What shines keeps its own colours: the glow lies around it. Where it is soft it has no outline either
    const around = smoothstep(0, 0.6, second.y).mul(0.9).mul(isSharp).oneMinus()
    colour.addAssign(texture(shining.texture, at).level(float(0)).rgb.mul(glow).mul(around))
    // Darker toward the corners, a little
    const aside = at.sub(0.5)
    colour.mulAssign(float(1).sub(dot(aside, aside).mul(0.55)))
    return vec4(developed(colour, air), 1)
  })()
}

/** A soft square of 13 pixels from 5 reads, for each step down or up. */
function spreadOut(from: RenderTarget, pixel: Node<'vec2'>, strength: number): Node<'vec4'> {
  const read = (x: number, y: number) =>
    texture(from.texture, here().add(vec2(x, y).mul(pixel))).level(float(0)).rgb
  const around = read(-1, -1).add(read(1, -1)).add(read(-1, 1)).add(read(1, 1))
  return vec4(
    read(0, 0)
      .add(around)
      .mul(strength / 5),
    1
  )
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
