/**
 * The clouds between the land and an eye that is higher than they are. Nothing on the land reaches them,
 * so they simply lie over the picture. They are worked out on a smaller one, and only while the eye is up
 * there. In all other views the clouds are over the camera, and belong to the sky.
 */
import { float, Fn, If, screenUV, texture, uniform, vec2 } from 'three/tsl'
import {
  HalfFloatType,
  LinearFilter,
  type Node,
  type NodeMaterial,
  type OrthographicCamera,
  type QuadMesh,
  RenderTarget,
  type WebGPURenderer,
} from 'three/webgpu'
import type { HdLevel } from '../../parts.ts'
import { EYE, type View } from '../view.ts'
import { FOOT } from './clouds.ts'
import type { Heaven } from './heaven.ts'
import { compile, covering } from './light.ts'
import type { Care, Sight } from './sight.ts'

/** So much smaller than the world is the picture, each way, and how exactly it looks. */
const LEVELS = {
  high: { by: 4, steps: 60, finest: 0.0045, toSun: [170, 480, 1100], fine: true },
  medium: { by: 5, steps: 40, finest: 0.007, toSun: [280, 900], fine: true },
  low: { by: 6, steps: 24, finest: 0.012, toSun: [600], fine: false },
} satisfies Record<HdLevel, Care & { by: number }>

export class Flock {
  private readonly renderer: WebGPURenderer
  private readonly view: View
  private readonly own: Care & { by: number }
  private readonly target: RenderTarget
  private readonly quad: QuadMesh
  /** 1 while the eye is higher than the feet of the clouds. */
  private readonly isAbove = uniform(0)

  constructor(renderer: WebGPURenderer, view: View, sight: Sight, heaven: Heaven, level: HdLevel) {
    this.renderer = renderer
    this.view = view
    const own = (this.own = LEVELS[level])
    this.target = new RenderTarget(1, 1, {
      type: HalfFloatType,
      depthBuffer: false,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
    })
    const slope = screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)).sub(view.middle).div(view.zoom)
    const seen = Fn(() => {
      const at = slope.toVar()
      return sight.below(at, heaven.toSun(at), own)
    })()
    this.quad = covering(seen)
  }

  dispose(): void {
    this.target.dispose()
    ;(this.quad.material as NodeMaterial).dispose()
  }

  setSize(width: number, height: number): void {
    const { target, own } = this
    const [wide, high] = [Math.ceil(width / own.by), Math.ceil(height / own.by)]
    if (wide !== target.width || high !== target.height) target.setSize(wide, high)
  }

  look(): void {
    this.isAbove.value = eyeOf(this.view) > FOOT ? 1 : 0
  }

  prepare(camera: OrthographicCamera): Promise<void> {
    return compile(this.renderer, this.quad, camera, this.target)
  }

  draw(camera: OrthographicCamera): void {
    if (!this.isAbove.value) return
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.quad, camera)
  }

  /** The world with these clouds over it. */
  readonly over = (colour: Node<'vec3'>, place: Node<'vec2'>): Node<'vec3'> => {
    const all = colour.toVar()
    If(this.isAbove.greaterThan(0), () => {
      const seen = texture(this.target.texture, place).level(float(0)).toVar()
      all.assign(colour.mul(seen.a).add(seen.rgb))
    })
    return all
  }
}

/** How high the eye is over the flat map, on which the clouds have their height too. */
export const eyeOf = ({ up, ahead, curvature }: Pick<View, 'up' | 'ahead' | 'curvature'>): number =>
  up.value.y * curvature.value * EYE * EYE - ahead.value.y * EYE
