/**
 * From the light of the world to the colours of the screen: soft distance, glow, exposure and the
 * colours of the mood. The first two are worked out on smaller pictures.
 */
import {
  dot,
  float,
  Fn,
  If,
  max,
  mix,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  AddEquation,
  CustomBlending,
  HalfFloatType,
  LinearFilter,
  type Node,
  type NodeMaterial,
  OneFactor,
  type OrthographicCamera,
  type QuadMesh,
  RenderTarget,
  Vector2,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import { compile, covering, isSky, lightFormat } from './light.ts'
import type { Mirror } from './mirror.ts'
import type { Air } from './moods.ts'
import type { Flock } from './flock.ts'
import type { Rays } from './rays.ts'

/** Soft distance and the largest glow are worked out on a quarter of the size each way. */
const SMALLER = 4
/** Places around a pixel for the soft distance, evenly on a disc. */
const DISC = Array.from({ length: 16 }, (_, i) => {
  const far = Math.sqrt((i + 0.5) / 16)
  const angle = i * 2.39996
  return [Math.cos(angle) * far, Math.sin(angle) * far] as const
})

/**
 * The sky counts so much in the soft distance. It is smooth by itself, so its stars stay clear, but the
 * edges of soft things before it run into it.
 */
const SKY = 0.5

/** 0 to 1, left above first. */
const here = () => screenUV
const target = (format?: object) =>
  new RenderTarget(1, 1, {
    type: HalfFloatType,
    ...format,
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  })

interface Pass {
  to: RenderTarget
  /** So much smaller than the world this is, and what it reads. */
  by: number
  from: number
  quad: QuadMesh
  /** Size of a pixel of what it reads. */
  pixel: { value: Vector2 }
  /** Adds to what is there. */
  adds: boolean
}

export class Film {
  /** Distances from the eye, in EYE: soft before, sharp from, sharp to, soft behind. */
  readonly sharp = uniform(new Vector4(0, 0, 10, 11))
  /** Radius of the softest places, as a part of the height of the picture. */
  readonly soft = uniform(0)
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
  /** Below this part of the picture, 0 to 1 from above, nothing is soft. */
  top = 1
  /** Height of the picture for one of its width. */
  private readonly aspect = uniform(1)
  private readonly fitted = new Vector2()

  /** `glow`: in so many sizes. `blur`: with soft distance. */
  constructor(
    renderer: WebGPURenderer,
    air: Air,
    world: RenderTarget,
    { glow, blur }: { glow: number; blur: boolean },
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
    if (blur) {
      const small = target()
      this.blurred = target()
      this.add(small, SMALLER, 1, pixel => this.shrunk(pixel))
      this.add(this.blurred, SMALLER, SMALLER, () => this.spread(small))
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
    for (const { to, quad } of this.passes) {
      to.dispose()
      ;(quad.material as NodeMaterial).dispose()
    }
  }

  setSize(width: number, height: number): void {
    const { fitted } = this
    if (fitted.x === width && fitted.y === height) return
    fitted.set(width, height)
    for (const { to, pixel, by, from } of this.passes) {
      to.setSize(Math.ceil(width / by), Math.ceil(height / by))
      pixel.value.set(from / width, from / height)
    }
    this.aspect.value = height / width
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    for (const { to, quad } of this.passes) await compile(this.renderer, quad, camera, to)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, passes, blurred, soft, top } = this
    // Without soft distance its two passes would be for nothing
    for (let i = blurred && !soft.value ? 2 : 0; i < passes.length; i++) {
      const { to, quad, adds } = passes[i]!
      if (blurred && i < 2) {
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
  /** Distance from the eye in EYE, and how much a pixel shines. See `isSky`. */
  private second = (place: Node<'vec2'>) => texture(this.world.textures[1]!, place).level(float(0))

  /** How much a pixel counts in the soft distance, by its second picture. */
  private share(second: Node<'vec4'>): Node<'float'> {
    return isSky(second.y).select(SKY, this.softness(second.x).max(0.001))
  }

  /** How soft a distance is, 0 to 1. Beside the world there is no distance, and nothing soft. */
  private softness(distance: Node<'float'>): Node<'float'> {
    const { z: to, w: behind } = this.sharp
    return max(smoothstep(to, behind, distance), this.nearness(distance))
  }
  /** The same only for what stands close before the camera. */
  private nearness(distance: Node<'float'>): Node<'float'> {
    const near = smoothstep(this.sharp.x, this.sharp.y, distance).oneMinus()
    return near.mul(distance.greaterThan(0.001).select(1, 0))
  }

  /** How much of a sharp place is covered by the soft edge of something close before the camera. */
  private covered(at: Node<'vec2'>): Node<'float'> {
    const sum = float(0).toVar()
    const radius = vec2(this.aspect, 1).mul(this.soft)
    for (const [x, y] of DISC.filter((_, i) => i % 2)) {
      sum.addAssign(this.nearness(this.second(at.add(vec2(x, y).mul(radius))).x))
    }
    return smoothstep(0, 0.5, sum.div(DISC.length / 2))
  }

  /** Each colour counts as much as it is soft. So nothing of a sharp person gets into the background. */
  private shrunk(pixel: Node<'vec2'>): Node<'vec4'> {
    return Fn(() => {
      const sum = vec4(0).toVar()
      const beside = (SMALLER - 1) / 2
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const at = here().add(vec2(x, y).mul(pixel).mul(beside)).toVar()
        const soft = this.share(this.second(at).toVar())
        sum.addAssign(vec4(this.colour(at).rgb.min(12), 1).mul(soft))
      }
      return sum.div(4)
    })()
  }

  private spread(small: RenderTarget): Node<'vec4'> {
    return Fn(() => {
      const at = here()
      const own = texture(small.texture, at).level(float(0)).toVar()
      const sum = own.toVar()
      const radius = vec2(this.aspect, 1).mul(this.soft).mul(own.a.mul(1.6).clamp(0.35, 1))
      for (const [x, y] of DISC) {
        sum.addAssign(texture(small.texture, at.add(vec2(x, y).mul(radius))).level(float(0)))
      }
      return sum.div(DISC.length + 1)
    })()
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
    if (blurred) {
      const soft = this.softness(second.x).toVar()
      const all = texture(blurred.texture, at).level(float(0)).toVar()
      // The sky only where something soft is beside it
      const beside = smoothstep(SKY + 0.02, SKY + 0.2, all.a)
      const mixed = isSky(second.y)
        .select(beside, smoothstep(0, 0.45, soft))
        .toVar()
      const isBeside = this.sharp.y.greaterThan(0).and(all.a.greaterThan(0.02))
      If(isBeside.and(mixed.lessThan(1)), () => void mixed.assign(max(mixed, this.covered(at))))
      mixed.mulAssign(this.soft.greaterThan(0).select(1, 0))
      colour.assign(mix(colour, all.rgb.div(all.a.max(0.0005)), mixed))
    }
    // After the soft distance, or far water would mirror nothing
    colour.assign(this.mirror.over(colour, second.xy, at))
    colour.assign(this.flock.over(colour, at, second.xy))
    if (rays) colour.addAssign(rays.light(at, second.xy))
    // What shines keeps its own colours: the glow lies around it
    const around = smoothstep(0, 0.6, second.y).mul(0.9).oneMinus()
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
