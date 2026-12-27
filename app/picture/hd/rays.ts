/**
 * Light in the air: the haze over the land is brighter where the sun comes in, and stays clear behind
 * towers, trees and hills and below clouds. So a shaft is only seen where something stands in the way. A
 * few places on the way from the eye to each pixel are looked up in the maps of shadows, on a small picture.
 */
import {
  dot,
  exp,
  float,
  Fn,
  normalize,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec4,
} from 'three/tsl'
import {
  HalfFloatType,
  LinearFilter,
  type Node,
  type NodeMaterial,
  type OrthographicCamera,
  type QuadMesh,
  RedFormat,
  RenderTarget,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu'
import type { View } from '../view.ts'
import type { Lamps } from './lamps.ts'
import { compile, covering, isSky } from './light.ts'
import type { Air } from './moods.ts'
import type { Region } from './region.ts'
import type { SunShadow } from './sun.ts'

/**
 * How strong it is, from 0 to 1. With 0 nothing of it is built or drawn. The sun stands so high now that
 * there is hardly anything to see. For a low sun it is made.
 */
export const RAYS: number = 0
/** So much smaller than the world is the picture, each way. */
const SMALLER = 5
/** The haze is a third as thick so many units higher. */
const HIGH = 900
/** The way of a pixel of the sky ends so far behind the horizon. All ways begin at this part of them. */
const [BEHIND, BEGINS] = [1.2, 0.5]
/** Up to this distance from the eye, as parts of `View.back`, there is nothing of it before the land, people and buildings. */
const CLEAR = 1.08

export class Rays {
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  /** With the grain of its steps, and without. */
  private readonly grainy = target()
  private readonly smooth = target()
  private readonly quads: [QuadMesh, QuadMesh]
  /** From the eye to the horizon, as parts of `View.back`. */
  private readonly horizon = uniform(1)
  private readonly pixel = uniform(new Vector2())
  /** More with a low sun, and none while it is behind the camera. */
  private readonly strength = uniform(0)

  /** `distances`: from the eye as parts of `View.back`, and beside it the number for `isSky`. */
  constructor(
    renderer: WebGPURenderer,
    air: Air,
    view: View,
    shadow: SunShadow,
    lamps: Lamps,
    region: Region,
    distances: RenderTarget['texture'],
    steps: number
  ) {
    this.renderer = renderer
    this.air = air
    const { horizon } = this
    const lit = Fn(() => {
      const { toSun } = air
      const place = screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)).toVar()
      const seen = texture(distances, screenUV).level(float(0)).toVar()
      const end = isSky(seen.y).select(horizon.mul(BEHIND), seen.x).mul(view.back).toVar()
      // Each of 4 x 4 pixels begins elsewhere, and the second pass takes their mean
      const { x, y } = screenCoordinate.xy.floor().mod(4)
      const shift = x.add(y.mul(4)).mul(7).mod(16).add(0.5).div(16)
      const step = end.mul((1 - BEGINS) / steps)
      let light: Node<'float'> = float(0)
      let all: Node<'float'> = float(0.001)
      for (let i = 0; i < steps; i++) {
        const far = end.mul(BEGINS).add(step.mul(shift.add(i)))
        const at = view.unbend(place, far.sub(view.back)).toVar()
        const thick = exp(at.y.max(0).div(-HIGH)).toVar()
        const under = at.sub(toSun.mul(at.y.div(toSun.y)))
        // The land only has a part of the clouds' shade, the air has all of it
        const gap = lamps.sunny(under).oneMinus().div(air.cover.y.max(0.01)).oneMinus()
        light = light.add(shadow.opens(at).mul(gap).mul(thick)).toVar()
        all = all.add(thick).toVar()
      }
      const slope = place.sub(view.middle).div(view.zoom).toVar()
      const way = view.ahead.add(view.right.mul(slope.x)).add(view.up.mul(slope.y))
      const flat = dot(normalize(vec2(way.x, way.z)), normalize(vec2(toSun.x, toSun.z)))
      const toward = flat.mul(0.5).add(0.5).pow(4)
      const above = region.heightOf(slope)
      return light
        .div(all)
        .mul(toward)
        .mul(exp(above.max(0).mul(-14)))
    })()
    const mean = Fn(() => {
      // Each read is the mean of four, so these are the 4 x 4 around the pixel
      const read = (right: number, down: number) =>
        texture(this.grainy.texture, screenUV.add(vec2(right, down).mul(this.pixel))).level(
          float(0)
        ).r
      return read(-1.5, -1.5).add(read(0.5, -1.5)).add(read(-1.5, 0.5)).add(read(0.5, 0.5)).div(4)
    })()
    this.quads = [covering(vec4(lit, 0, 0, 1)), covering(vec4(mean, 0, 0, 1))]
  }

  dispose(): void {
    this.grainy.dispose()
    this.smooth.dispose()
    for (const { material } of this.quads) (material as NodeMaterial).dispose()
  }

  setSize(width: number, height: number): void {
    const [wide, high] = [Math.ceil(width / SMALLER), Math.ceil(height / SMALLER)]
    if (wide === this.smooth.width && high === this.smooth.height) return
    for (const one of [this.grainy, this.smooth]) one.setSize(wide, high)
    this.pixel.value.set(1 / wide, 1 / high)
  }

  look({ horizon }: Region, view: View): void {
    // Where the camera looks over the ground, also from right above
    const [x, z] = [-view.right.value.z, view.right.value.x]
    const { x: sunX, y: high, z: sunZ } = this.air.toSun.value
    const ahead = (x * sunX + z * sunZ) / (Math.hypot(sunX, sunZ) || 1)
    this.strength.value = RAYS * Math.min(Math.max(ahead * 2, 0), 1) * (1 - high) ** 1.5
    this.horizon.value = Math.max(horizon / view.back.value, CLEAR + 0.01)
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.renderer, this.quads[0], camera, this.grainy)
    await compile(this.renderer, this.quads[1], camera, this.smooth)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, quads } = this
    if (!this.strength.value) return
    renderer.setRenderTarget(this.grainy)
    renderer.render(quads[0], camera)
    renderer.setRenderTarget(this.smooth)
    renderer.render(quads[1], camera)
  }

  /**
   * What the air adds at a place of the picture. How much depends on the distance of each pixel itself, so a
   * near tower keeps its sharp edge and its colours before a bright distance.
   */
  readonly light = (place: Node<'vec2'>, second: Node<'vec2'>): Node<'vec3'> => {
    const far = isSky(second.y).select(1, smoothstep(CLEAR, this.horizon, second.x))
    const lit = texture(this.smooth.texture, place).level(float(0)).r
    return this.air.light.mul(this.air.glow()).mul(lit.mul(far).mul(this.strength).mul(0.7))
  }
}

const target = () =>
  new RenderTarget(1, 1, {
    type: HalfFloatType,
    format: RedFormat,
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  })
