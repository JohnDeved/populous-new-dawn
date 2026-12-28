/**
 * Light in the air under a low sun: shafts where it comes through gaps of the clouds, and shade between them.
 * From some places on the way behind each pixel one looks toward the disc, through the three levels of the
 * clouds. All of it is parallel, so it fans out from the sun as in the open air. On a small picture.
 */
import {
  dot,
  exp,
  float,
  Fn,
  If,
  max,
  min,
  mix,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Node,
  type NodeMaterial,
  type OrthographicCamera,
  type QuadMesh,
  RenderTarget,
  RGFormat,
  Vector2,
  type WebGPURenderer,
} from 'three/webgpu'
import { ramp, type View } from '../view.ts'
import { type Clouds, LEVELS } from './clouds.ts'
import type { Heaven } from './heaven.ts'
import { compile, covering, isSky } from './light.ts'
import type { Air } from './moods.ts'
import type { Region } from './region.ts'

/** So much brighter is the air in a shaft than the air around it, and so much darker in the shade of a cloud. */
const [LIGHT, SHADE] = [1.7, 1.4]
/** What is around a place is the mean of this part of the width of the picture. */
const AROUND = 1 / 11
/** So much smaller than the world is the picture, each way. */
const SMALLER = 4
/** The air is a third as thick so many units higher. */
const HIGH = 2600
/** Up to the first distance, as parts of `View.back`, there is nothing before the land and who lives there. */
const [CLEAR, BEHIND] = [1.25, 1.9]
/** Radians of the sun over the horizon from which on it gets less, and none is left. */
const [LOW, OVER] = [0.3, 0.85]
/** And lower than the first there are none, all of them from the second on: they would point up from the edge of the land. */
const RISES = [0.05, 0.13] as const
/** What the moon does of it. */
const MOON = 0.1
/** From the high view on there is less of it, and none far out. */
const OUT = [0.8, 1.6] as const

export class Rays {
  private readonly renderer: WebGPURenderer
  private readonly air: Air
  /** With the grain of its steps, and without: light that gets through, and how much it counts there. */
  private readonly grainy = target()
  private readonly smooth = target()
  /** How much more light is at a place than around it, below 0 if it is less. */
  private readonly shafts = target()
  private readonly quads: [QuadMesh, QuadMesh, QuadMesh]
  /** The mip level of `smooth` with the mean around a place. */
  private readonly wide = uniform(0)
  /** From the eye to the horizon, as parts of `View.back`. */
  private readonly horizon = uniform(1)
  private readonly pixel = uniform(new Vector2())
  private readonly strength = uniform(0)

  /** `distances`: from the eye as parts of `View.back`, and beside it the number for `isSky`. */
  constructor(
    renderer: WebGPURenderer,
    air: Air,
    view: View,
    clouds: Clouds,
    heaven: Heaven,
    distances: RenderTarget['texture'],
    steps: number
  ) {
    this.renderer = renderer
    this.air = air
    const { horizon } = this
    const { back, radius } = view
    /** So much of the sun reaches a place, given from the camera: past the land, and through the clouds. */
    const reaching = (at: Node<'vec3'>): Node<'float'> => {
      const { disc } = heaven
      const from = at.add(vec3(0, view.raise.add(radius), 0)).toVar()
      const [along, square] = [dot(from, disc).toVar(), dot(from, from).toVar()]
      const passes = square.sub(along.mul(along)).max(0).sqrt().sub(radius)
      const light = along
        .lessThan(0)
        .select(smoothstep(-150, 500, passes), 1)
        .toVar()
      LEVELS.forEach(({ foot, thick }, i) => {
        const level = clouds.size.mul(foot + thick * 0.15).add(radius)
        const ahead = square.sub(level.mul(level)).toVar()
        If(ahead.lessThan(0).and(light.greaterThan(0.01)), () => {
          const far = along.mul(along).sub(ahead).sqrt().sub(along)
          const place = view.flatten(this.seen(view, at.add(disc.mul(far))))
          light.mulAssign(clouds.open(place.xz, i))
        })
      })
      return light
    }
    const lit = Fn(() => {
      const slope = screenUV
        .mul(vec2(2, -2))
        .add(vec2(-1, 1))
        .sub(view.middle)
        .div(view.zoom)
        .toVar()
      const seen = texture(distances, screenUV).level(float(0)).toVar()
      const sky = isSky(seen.y).toVar()
      const last = horizon.mul(BEHIND)
      const end = sky.select(last, min(seen.x, last)).toVar()
      const light = float(0).toVar()
      const all = float(0.001).toVar()
      const away = heaven.toSun(slope).toVar()
      // Most toward the sun. Right around it is only its calm glow, or a star would stand there
      const counts = exp(away.mul(-1.1))
        .mul(smoothstep(0.015, 0.12, away))
        .mul(smoothstep(CLEAR, CLEAR + 0.6, end))
        .toVar()
      If(counts.greaterThan(0.01), () => {
        // Each of 4 x 4 pixels begins elsewhere, and the second pass takes their mean
        const { x, y } = screenCoordinate.xy.floor().mod(4)
        const shift = x.add(y.mul(4)).mul(7).mod(16).add(0.5).div(16)
        const step = end.sub(CLEAR).div(steps)
        for (let i = 0; i < steps; i++) {
          const far = step.mul(shift.add(i)).add(CLEAR).mul(back).toVar()
          const at = view.right
            .mul(slope.x)
            .add(view.up.mul(slope.y))
            .mul(far)
            .add(view.ahead.mul(far.sub(back)))
            .toVar()
          const high = at
            .add(vec3(0, view.raise.add(radius), 0))
            .length()
            .sub(radius)
          const thick = exp(high.max(0).div(-HIGH)).toVar()
          light.addAssign(reaching(at).mul(thick))
          all.addAssign(thick)
        }
      })
      return vec4(light.div(all), counts, 0, 1)
    })()
    const mean = Fn(() => {
      // Each read is the mean of four, so these are the 4 x 4 around the pixel
      const read = (right: number, down: number) =>
        texture(this.grainy.texture, screenUV.add(vec2(right, down).mul(this.pixel))).level(
          float(0)
        )
      const all = read(-1.5, -1.5)
        .add(read(0.5, -1.5))
        .add(read(-1.5, 0.5))
        .add(read(0.5, 0.5))
        .div(4)
        .toVar()
      return vec4(all.x.mul(all.y), all.y, 0, 1)
    })()
    const apart = Fn(() => {
      const { wide, pixel } = this
      const half = pixel.mul(wide.exp2()).mul(0.5).toVar()
      const read = (right: number, down: number) =>
        texture(this.smooth.texture, screenUV.add(half.mul(vec2(right, down)))).level(wide)
      const around = read(-1, -1).add(read(1, -1)).add(read(-1, 1)).add(read(1, 1)).toVar()
      const own = texture(this.smooth.texture, screenUV).level(float(0)).toVar()
      return vec4(own.x.sub(own.y.mul(around.x.div(around.y.max(0.001)))), 0, 0, 1)
    })()
    this.quads = [covering(lit), covering(mean), covering(apart)]
    this.smooth.texture.generateMipmaps = true
    this.smooth.texture.minFilter = LinearMipmapLinearFilter
  }

  /** A place from the camera as the camera sees it. */
  private seen({ right, up, ahead }: View, at: Node<'vec3'>): Node<'vec3'> {
    const place = at.toVar()
    return vec3(dot(place, right), dot(place, up), dot(place, ahead)).toVar()
  }

  dispose(): void {
    this.grainy.dispose()
    this.smooth.dispose()
    this.shafts.dispose()
    for (const { material } of this.quads) (material as NodeMaterial).dispose()
  }

  setSize(width: number, height: number): void {
    const [wide, high] = [Math.ceil(width / SMALLER), Math.ceil(height / SMALLER)]
    if (wide === this.smooth.width && high === this.smooth.height) return
    for (const one of [this.grainy, this.smooth, this.shafts]) one.setSize(wide, high)
    this.pixel.value.set(1 / wide, 1 / high)
    this.wide.value = Math.max(Math.log2(wide * AROUND), 0)
  }

  look({ horizon }: Region, view: View): void {
    const { rise, night, light, closed, overcast } = this.air
    const { value: back } = view.back
    const { r, g, b } = light.value
    const cover = Math.max(closed.value, overcast.value)
    const part = Math.min(Math.max((rise - RISES[0]) / (RISES[1] - RISES[0]), 0), 1)
    const risen = part * part * (3 - 2 * part)
    const low = 1 - Math.min(Math.max((rise - LOW) / (OVER - LOW), 0), 1)
    this.strength.value =
      low *
      risen *
      // It goes with the light of the sun, which has its own when it sets
      Math.min(Math.max(r, g, b) * 2, 1) *
      (1 + (MOON - 1) * night.value) *
      // None under a closed cover. While it opens they are the strongest
      (1 - cover) *
      (1 + 1.5 * cover) *
      (1 - ramp(OUT, back))
    this.horizon.value = Math.max(horizon / back, CLEAR + 0.01)
  }

  async prepare(camera: OrthographicCamera): Promise<void> {
    await compile(this.renderer, this.quads[0], camera, this.grainy)
    await compile(this.renderer, this.quads[1], camera, this.smooth)
    await compile(this.renderer, this.quads[2], camera, this.shafts)
  }

  draw(camera: OrthographicCamera): void {
    const { renderer, quads } = this
    if (this.strength.value < 0.01) return
    renderer.setRenderTarget(this.grainy)
    renderer.render(quads[0], camera)
    renderer.setRenderTarget(this.smooth)
    renderer.render(quads[1], camera)
    renderer.setRenderTarget(this.shafts)
    renderer.render(quads[2], camera)
  }

  /**
   * The picture with it. How much depends on the distance of each pixel itself, so a near tower keeps its sharp
   * edge and its colours. `free`: so much is seen between the clouds, which mostly stand before it.
   */
  over(
    colour: Node<'vec3'>,
    place: Node<'vec2'>,
    second: Node<'vec2'>,
    free: Node<'float'>
  ): Node<'vec3'> {
    const { air, strength } = this
    const all = colour.toVar()
    If(strength.greaterThan(0.01), () => {
      const apart = texture(this.shafts.texture, place).level(float(0)).r
      const far = isSky(second.y).select(1, smoothstep(CLEAR, this.horizon, second.x))
      const share = apart.mul(far).mul(strength).toVar()
      const { r, g, b } = air.light
      const own = air.light.div(max(r, g, b, 0.001))
      // Shade keeps more of the red, or it would look like smoke
      all.mulAssign(vec3(0.7, 1, 0.95).mul(share.negate().mul(SHADE).clamp(0, 0.7)).oneMinus())
      // Shafts are seen as far as there is no cloud before them
      all.addAssign(
        own.mul(
          share
            .max(0)
            .mul(mix(0.45, 1, free))
            .mul(LIGHT)
        )
      )
    })
    return all
  }
}

const target = () =>
  new RenderTarget(1, 1, {
    type: HalfFloatType,
    format: RGFormat,
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  })
