/**
 * From the light of the world to the colours of the screen: soft distance, glow, exposure and the
 * colours of the mood. The first two are worked out on smaller pictures.
 */
import {
  dot,
  float,
  Fn,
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
  NodeMaterial,
  OneFactor,
  type OrthographicCamera,
  QuadMesh,
  RenderTarget,
  Vector2,
  Vector4,
  type WebGPURenderer,
} from 'three/webgpu'
import { compile } from './light.ts'
import type { Air } from './moods.ts'

/** The glow is worked out from a quarter of the size down to a 32nd. */
const [GLOW_FROM, GLOW_LEVELS] = [4, 4]
/** Places around a pixel for the soft distance, evenly on a disc. */
const DISC = Array.from({ length: 16 }, (_, i) => {
  const far = Math.sqrt((i + 0.5) / 16)
  const angle = i * 2.39996
  return [Math.cos(angle) * far, Math.sin(angle) * far] as const
})

/** 0 to 1, left above first. */
const here = () => screenUV
const target = () =>
  new RenderTarget(1, 1, {
    type: HalfFloatType,
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  })

interface Pass {
  to: RenderTarget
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
  private readonly passes: Pass[] = []
  private readonly blurred: RenderTarget | undefined
  private readonly shining: RenderTarget
  /** So much smaller the soft distance is worked out, 0 for none. */
  private readonly smaller: number
  /** Height of the picture for one of its width. */
  private readonly aspect = uniform(1)

  constructor(renderer: WebGPURenderer, air: Air, world: RenderTarget, smaller: number) {
    this.renderer = renderer
    this.air = air
    this.world = world
    this.smaller = smaller
    if (smaller) {
      const small = target()
      this.blurred = target()
      this.add(small, pixel => this.shrunk(pixel))
      this.add(this.blurred, () => this.spread(small))
    }
    const levels = Array.from({ length: GLOW_LEVELS }, target)
    this.shining = levels[0]!
    this.add(levels[0]!, pixel => this.bright(pixel))
    for (let i = 1; i < levels.length; i++) {
      this.add(levels[i]!, pixel => spreadOut(levels[i - 1]!, pixel, 1))
    }
    for (let i = levels.length - 1; i > 0; i--) {
      this.add(levels[i - 1]!, pixel => spreadOut(levels[i]!, pixel, 0.9), true)
    }
  }

  private add(to: RenderTarget, colour: (pixel: Node<'vec2'>) => Node<'vec4'>, adds = false): void {
    const pixel = uniform(new Vector2())
    const material = new NodeMaterial()
    material.depthTest = material.depthWrite = false
    material.fragmentNode = colour(pixel)
    if (adds) {
      Object.assign(material, {
        transparent: true,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      })
    }
    this.passes.push({ to, quad: new QuadMesh(material), pixel, adds })
  }

  dispose(): void {
    for (const { to, quad } of this.passes) {
      to.dispose()
      ;(quad.material as NodeMaterial).dispose()
    }
  }

  setSize(width: number, height: number): void {
    const { passes, smaller } = this
    let i = 0
    const size = (pass: Pass, by: number, from: number) => {
      const [wide, high] = [Math.ceil(width / by), Math.ceil(height / by)]
      if (pass.to.width !== wide || pass.to.height !== high) pass.to.setSize(wide, high)
      pass.pixel.value.set(from / width, from / height)
    }
    if (smaller) {
      size(passes[i++]!, smaller, 1)
      size(passes[i++]!, smaller, smaller)
    }
    size(passes[i++]!, GLOW_FROM, 1)
    for (let level = 1; level < GLOW_LEVELS; level++) {
      size(passes[i++]!, GLOW_FROM << level, GLOW_FROM << (level - 1))
    }
    for (let level = GLOW_LEVELS - 1; level; level--) {
      size(passes[i++]!, GLOW_FROM << (level - 1), GLOW_FROM << level)
    }
    this.aspect.value = height / width
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    for (const { to, quad } of this.passes) await compile(this.renderer, quad, camera, to)
  }

  draw(): void {
    const { renderer, passes, smaller, soft } = this
    // Without soft distance its two passes would be for nothing
    for (let i = smaller && !soft.value ? 2 : 0; i < passes.length; i++) {
      const { to, quad, adds } = passes[i]!
      renderer.setRenderTarget(to)
      renderer.autoClear = !adds
      quad.render(renderer)
    }
    renderer.autoClear = true
  }

  private colour = (place: Node<'vec2'>) => texture(this.world.textures[0]!, place).level(float(0))
  /** Distance from the eye in EYE, and how much a pixel shines. */
  private second = (place: Node<'vec2'>) => texture(this.world.textures[1]!, place).level(float(0))

  /** How soft a distance is, 0 to 1. Beside the world there is no distance, and nothing soft. */
  private softness(distance: Node<'float'>): Node<'float'> {
    const { x: before, y: from, z: to, w: behind } = this.sharp
    const far = smoothstep(to, behind, distance)
    const near = smoothstep(before, from, distance).oneMinus()
    return max(far, near.mul(distance.greaterThan(0.001).select(1, 0)))
  }

  /** Each colour counts as much as it is soft. So nothing of a sharp person gets into the background. */
  private shrunk(pixel: Node<'vec2'>): Node<'vec4'> {
    return Fn(() => {
      const sum = vec4(0).toVar()
      const beside = (this.smaller - 1) / 2
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        const at = here().add(vec2(x, y).mul(pixel).mul(beside)).toVar()
        const soft = this.softness(this.second(at).x).max(0.001)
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
      const radius = vec2(this.aspect, 1).mul(this.soft).mul(own.a.max(0.35))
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
        const colour = this.colour(at).rgb.mul(this.second(at).y).toVar()
        // One bright pixel must not flash when it comes and goes
        sum.addAssign(colour.div(max(colour.r, colour.g, colour.b).mul(0.12).add(1)))
      }
      return vec4(sum.div(4), 1)
    })()
  }

  /** The colour of a pixel of the screen. */
  readonly shown: Node<'vec4'> = Fn(() => {
    const { air, blurred, shining, glow } = this
    const at = here()
    const colour = this.colour(at).rgb.toVar()
    if (blurred) {
      const soft = this.softness(this.second(at).x).toVar()
      const all = texture(blurred.texture, at).level(float(0))
      const mixed = smoothstep(0, 0.35, soft).mul(this.soft.greaterThan(0).select(1, 0))
      colour.assign(mix(colour, all.rgb.div(all.a.max(0.0005)), mixed))
    }
    colour.addAssign(texture(shining.texture, at).level(float(0)).rgb.mul(glow))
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

/** Light becomes a colour of the screen: a curve as film has it, then the tints of the mood. */
const developed = (light: Node<'vec3'>, air: Air): Node<'vec3'> => {
  const x = light.mul(air.exposure).mul(0.8)
  const curve = x
    .mul(x.mul(2.51).add(0.03))
    .div(x.mul(x.mul(2.43).add(0.59)).add(0.14))
    .clamp(0, 1)
    .toVar()
  const grey = dot(curve, vec3(0.2126, 0.7152, 0.0722)).toVar()
  const strong = mix(vec3(grey), curve, air.colour).max(0)
  // Dark places take one colour, bright ones another
  const tinted = strong
    .mul(mix(vec3(1), air.heights, grey.mul(0.6)))
    .add(air.depths.mul(grey.oneMinus().pow(4)).mul(0.35))
  return toScreen(tinted.clamp(0, 1))
}

const toScreen = (light: Node<'vec3'>) =>
  light
    .pow(1 / 2.4)
    .mul(1.055)
    .sub(0.055)
    .max(light.mul(12.92).min(0.04045))
