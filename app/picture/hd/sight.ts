/**
 * Looking through the field of clouds. A line of sight runs through the same bent world as the land: on
 * the flat map, where the clouds have their places, it is a curve that comes down, turns at the horizon,
 * and rises behind it. So clouds come up from there, pass over the camera, and go down on the other side.
 */
import { Break, exp, float, If, Loop, max, mix, smoothstep, vec2, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { EYE, type View } from '../view.ts'
import { type Clouds, FOOT, high, TOP } from './clouds.ts'
import type { Air } from './moods.ts'

/** Far clouds take the colour of the air. A third of their own is left here. */
const AIR = 60_000
/** Clouds nearer than this become thin, and are gone at the second: so the eye can fly through them. */
const NEAR = [2600, 300] as const
/** Units to the next cloud for each unit of `Clouds.inside`, and the largest step as a part of the way. */
const [ROOM, WIDEST] = [220, 0.12]
/** Units in a cloud after which a third of the light behind it is left, and the same for the sun's. */
const [THICK, SHADE] = [240, 320]

/** How exactly to look. */
export interface Care {
  /** The most steps, and the smallest as a part of the distance. */
  steps: number
  finest: number
  /** Places toward the sun in a cloud, in units from a step. */
  toSun: number[]
  /** With the small billows at the edges. */
  fine: boolean
}

export class Sight {
  private readonly air: Air
  private readonly view: View
  private readonly clouds: Clouds

  constructor(air: Air, view: View, clouds: Clouds) {
    this.air = air
    this.view = view
    this.clouds = clouds
  }

  /** The place in the field at this distance from the eye: `View.unbend`. `slope`: right and up from ahead. */
  private placeAt(slope: Node<'vec2'>, far: Node<'float'>): Node<'vec3'> {
    const { view, clouds } = this
    const [x, z] = [slope.x.mul(far).toVar(), far.sub(EYE).toVar()]
    const above = slope.y.mul(far).add(x.mul(x).add(z.mul(z)).mul(view.curvature))
    return view.right
      .mul(x)
      .add(view.up.mul(above))
      .add(view.ahead.mul(z))
      .add(vec3(clouds.at.x, 0, clouds.at.z))
  }

  /**
   * The height over the flat map on this line is `a` * far * far + `b` * far + `c`. It gives where the line
   * comes down to a height and where it comes up to it again, or if it never does, its lowest place.
   */
  private curve(
    slope: Node<'vec2'>
  ): (level: number) => { down: Node<'float'>; up: Node<'float'> } {
    const { view } = this
    const bend = view.up.y.mul(view.curvature).toVar()
    const a = slope.x.mul(slope.x).add(1).mul(bend).max(1e-9).toVar()
    const b = view.up.y
      .mul(slope.y)
      .add(view.ahead.y)
      .sub(bend.mul(2 * EYE))
      .toVar()
    const c = bend
      .mul(EYE * EYE)
      .sub(view.ahead.y.mul(EYE))
      .toVar()
    const turns = b.div(a.mul(-2)).max(0).toVar()
    return level => {
      const over = c.sub(level).toVar()
      const root = b.mul(b).sub(a.mul(over).mul(4)).max(0).sqrt().toVar()
      // The first is written so that it also holds for a flat world, where `a` is next to nothing
      const down = over.mul(2).div(root.sub(b).max(0.0001))
      return {
        down: over.lessThan(0).select(0, down).min(turns).toVar(),
        up: root.sub(b).div(a.mul(2)).max(turns).toVar(),
      }
    }
  }

  /** Clouds between the land and an eye above them. */
  below(slope: Node<'vec2'>, away: Node<'float'>, care: Care): Node<'vec4'> {
    const at = this.curve(slope)
    return this.walk(slope, at(TOP).down, at(FOOT).down, away, this.air.low, care)
  }

  /** Clouds before the sky, behind which there is only its colour, `behind`. */
  over(slope: Node<'vec2'>, away: Node<'float'>, behind: Node<'vec3'>, care: Care): Node<'vec4'> {
    const at = this.curve(slope)
    return this.walk(slope, at(FOOT).up, at(TOP).up, away, behind, care)
  }

  private walk(
    slope: Node<'vec2'>,
    first: Node<'float'>,
    end: Node<'float'>,
    away: Node<'float'>,
    behind: Node<'vec3'>,
    care: Care
  ): Node<'vec4'> {
    const { air, clouds } = this
    const { steps, finest, fine } = care
    const last = end.toVar()
    const light = air.light.div(max(air.light.r, air.light.g, air.light.b, 0.001)).toVar()
    const left = float(1).toVar()
    const sum = vec3(0).toVar()
    const far = first.toVar()
    const before = float(-1).toVar()
    If(far.lessThan(last), () => {
      before.assign(clouds.inside(this.placeAt(slope, far), false))
      Loop(steps, () => {
        // Large steps where no cloud is near. The others grow with the distance, as all does that is seen
        const step = before
          .mul(-ROOM)
          .clamp(far.mul(finest), far.mul(WIDEST))
          .min(last.sub(far))
          .toVar()
        const next = far.add(step).toVar()
        const inside = clouds.inside(this.placeAt(slope, next), fine).toVar()
        // The way inside, as if it were even between two steps. So no steps are seen
        If(max(inside, before).greaterThan(0), () => {
          const change = inside.sub(before).abs().max(0.001).toVar()
          const enters = before.negate().div(change).clamp(0, 1)
          const mean = max(inside, 0).add(max(before, 0)).mul(0.5)
          const crossing = max(inside, before).div(change).min(1)
          const place = far.add(step.mul(enters.mul(0.7).add(0.3))).toVar()
          const depth = mean
            .mul(crossing)
            .mul(4)
            .min(1)
            .mul(step.div(THICK))
            .mul(smoothstep(NEAR[1], NEAR[0], place))
          const seen = exp(depth.negate()).toVar()
          const share = left.mul(seen.oneMinus()).toVar()
          const tone = this.lit(this.placeAt(slope, place), away, care.toSun).toVar()
          const painted = mix(
            mix(air.dark, air.body, tone.x.mul(2).min(1)),
            air.bright,
            tone.x.mul(2).sub(1).max(0)
          ).add(light.mul(tone.y))
          const thin = place.div(AIR).toVar()
          sum.addAssign(mix(behind, painted, exp(thin.mul(thin).negate())).mul(share))
          left.mulAssign(seen)
        })
        If(left.lessThan(0.02).or(next.greaterThanEqual(last)), () => {
          Break()
        })
        before.assign(inside)
        far.assign(next)
      })
    })
    return vec4(sum, smoothstep(0.02, 0.1, left).mul(left))
  }

  /** Light on a place in a cloud, 0 to 1, and the bright edge that it has before the sun. */
  private lit(place: Node<'vec3'>, away: Node<'float'>, toSun: number[]): Node<'vec2'> {
    const { air, clouds } = this
    const at = place.toVar()
    const depth = toSun
      .map((far, i) =>
        max(clouds.inside(at.add(air.toSun.mul(far)), false).add(0.1), 0).mul(
          far - (toSun[i - 1] ?? 0)
        )
      )
      .reduce((one, two) => one.add(two))
      .div(SHADE)
      .toVar()
    const up = high(at.y).clamp(0, 1)
    // Light also comes around corners, so the shade is never even
    const sun = exp(depth.mul(-2.2))
      .mul(0.7)
      .add(exp(depth.mul(-0.5)).mul(0.3))
    // The underside is dark, whatever comes from the side
    const tone = sun
      .mul(0.72)
      .add(up.mul(0.28))
      .mul(smoothstep(-0.1, 0.3, up).mul(0.6).add(0.4))
    const edge = exp(away.mul(-5))
      .mul(exp(depth.mul(-3)))
      .mul(0.55)
    return vec2(smoothstep(0.06, 0.94, tone), edge)
  }
}
