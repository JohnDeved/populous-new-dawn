/**
 * The way of a look through the clouds. The layer lies around the ball of the world, so a
 * line of sight goes through it up to twice: down to the land, and up again behind the horizon. Formulas say
 * where.
 */
import {
  Break,
  exp,
  float,
  If,
  Loop,
  max,
  mix,
  dot,
  property,
  select,
  smoothstep,
  vec2,
  vec3,
  vec4,
  uniform,
} from 'three/tsl'
import type { Node } from 'three/webgpu'
import { unwrap, unwrapped } from '../ball.ts'
import { EYE, type View } from '../view.ts'
import { type Clouds, HIGH, high, LOW } from './clouds.ts'
import type { Air } from './moods.ts'

/** How exactly to look. */
export interface Care {
  /** The most steps, and the smallest as a part of the distance. */
  steps: number
  finest: number
  /** Places toward the sun in a cloud, in units from a step. */
  toSun: number[]
}

/** From the first distance on clouds take the colour of the air. A third of their own is left so much farther. */
const AIR = [14_000, 13_000] as const
/**
 * If the camera goes so high that clouds lie below it, these near ones are thin veils: this part of them, and
 * nothing right before the eye. At the last distance they are full. A veil is all light, or it would
 * look like smoke.
 */
const [NEAR, VEIL] = [[500, 3000, 10_000], 0.1] as const
/** In a veil steps are so much larger, in units. */
const LARGER = 35
/** Clouds are veils up to so much farther away when the eye goes up between these heights. */
const FARTHER = [4000, 4200, 5300] as const
/** Units to the next cloud where `Clouds.inside` is -1. */
const ROOM = 400
/** Units in a cloud after which a third of the light behind it is left, and the same for the sun's. */
const [THICK, SHADE] = [110, 420]

export class Sight {
  private readonly air: Air
  private readonly view: View
  private readonly clouds: Clouds
  /** After `clouded`, in the same shader: how far away what it has seen is, as much as there is of it. */
  readonly far = property('float')

  constructor(air: Air, view: View, clouds: Clouds) {
    this.air = air
    this.view = view
    this.clouds = clouds
  }

  /** How high the eye is over the land. */
  private readonly eye = uniform(0)
  /** See `FARTHER`. */
  private readonly farther = uniform(0)
  private readonly under = new Float64Array(3)

  /** A new picture. */
  look(): void {
    const { ahead, radius } = this.view
    const { x, y, z } = ahead.value
    unwrapped(-EYE * x, -EYE * y, -EYE * z, radius.value, this.under)
    const eye = (this.eye.value = this.under[1]!)
    const [by, from, to] = FARTHER
    this.farther.value = by * Math.min(Math.max((eye - from) / (to - from), 0), 1)
  }

  /** The place on the flat map at this distance from the eye. */
  private placeAt(slope: Node<'vec2'>, far: Node<'float'>): Node<'vec3'> {
    const { view } = this
    const { right, up, ahead, radius } = view
    const place = right
      .mul(slope.x)
      .add(up.mul(slope.y))
      .mul(far)
      .add(ahead.mul(far.sub(EYE)))
    return unwrap(place.toVar(), radius)
  }

  /** Where the line comes down to a height, and where it comes up to it again. Both are 0 if it never does. */
  private meets(
    slope: Node<'vec2'>
  ): (level: number | Node<'float'>) => { down: Node<'float'>; up: Node<'float'> } {
    const { up, ahead, radius } = this.view
    // A line and a ball around the middle of the world: a * far * far - 2 * b * far + c = 0
    const a = dot(slope, slope).add(1).toVar()
    const b = ahead.y.add(slope.y.mul(up.y)).mul(radius).negate().add(EYE).toVar()
    return level => {
      const c = this.eye
        .sub(level)
        .mul(this.eye.add(radius.mul(2)).add(level))
        .toVar()
      const inside = b.mul(b).sub(a.mul(c)).toVar()
      const last = b.add(inside.max(0).sqrt()).toVar()
      const isThere = inside.greaterThan(0).and(last.greaterThan(0))
      return {
        down: select(isThere, c.div(last.max(0.0001)).max(0), 0).toVar(),
        up: select(isThere, last.div(a), 0).toVar(),
      }
    }
  }

  /**
   * The clouds in a direction, right and up from ahead: their light, and how much is seen of what is behind.
   * `land`: nothing is seen farther away. `away`: how far around from the sun, in radians.
   */
  clouded(
    slope: Node<'vec2'>,
    land: Node<'float'>,
    away: Node<'float'>,
    { steps, finest, toSun }: Care
  ): Node<'vec4'> {
    const { air, clouds } = this
    const at = this.meets(slope)
    const [top, foot] = [at(HIGH), at(LOW)]
    const last = top.up.min(land).toVar()
    // The distance counts straight ahead. The way to the side is so much longer
    const wide = dot(slope, slope).add(1).sqrt().toVar()
    const far = top.down.toVar()
    const left = float(1).toVar()
    const hidden = float(0).toVar()
    const sum = vec3(0).toVar()
    this.far.assign(0)
    const { closed } = air
    If(closed.lessThan(0.5).and(far.lessThan(last)), () => {
      const light = air.light.div(max(air.light.r, air.light.g, air.light.b, 0.001)).toVar()
      Loop(steps, () => {
        // Below the layer there is nothing
        If(
          far.greaterThanEqual(foot.down).and(far.lessThan(foot.up)),
          () => void far.assign(foot.up)
        )
        If(far.greaterThanEqual(last).or(left.lessThan(0.02)), () => void Break())
        const place = this.placeAt(slope, far).toVar()
        const real = far.mul(wide).toVar()
        const clear = smoothstep(NEAR[1], NEAR[2], real.sub(this.farther)).toVar()
        const full = mix(smoothstep(NEAR[0], NEAR[1], real).mul(VEIL), 1, clear).toVar()
        const inside = clouds.inside(place, true).toVar()
        const up = high(place.y).clamp(0, 1).toVar()
        const step = far.mul(finest).add(clear.oneMinus().mul(LARGER)).toVar()
        If(inside.greaterThan(0), () => {
          const seen = exp(inside.mul(20).min(1).mul(step).div(-THICK)).toVar()
          const share = left.mul(seen.oneMinus()).mul(full).toVar()
          const tone = this.lit(place, up, away, toSun).toVar()
          const painted = mix(
            mix(air.dark, air.body, tone.x.mul(2).min(1)),
            air.bright,
            tone.x.mul(2).sub(1).max(0)
          ).add(light.mul(tone.y))
          const thin = real.sub(AIR[0]).max(0).div(AIR[1]).toVar()
          const own = mix(light, painted, clear)
          sum.addAssign(mix(air.low, own, exp(thin.mul(thin).negate())).mul(share))
          this.far.addAssign(far.mul(share))
          left.mulAssign(seen)
          hidden.addAssign(share)
        })
        // Outside the heaps go on as curves, so a root says how far it is to the next one
        const free = inside.mul(-1.5).max(0).add(1).sqrt().sub(1).mul(ROOM)
        far.addAssign(max(free, step))
      })
    })
    // One layer, thin seen from above
    If(closed.greaterThan(0.5).and(foot.up.greaterThan(0)).and(foot.up.lessThan(land)), () => {
      const place = this.placeAt(slope, foot.up)
      const colour = mix(air.dark, air.bright, clouds.streaks(place.xz))
      const thin = foot.up.mul(wide).sub(AIR[0]).max(0).div(AIR[1]).toVar()
      const clear = exp(thin.mul(thin).negate()).mul(0.9).toVar()
      sum.assign(colour.mul(clear))
      hidden.assign(clear)
      this.far.assign(foot.up.mul(clear))
    })
    return vec4(sum, hidden.oneMinus())
  }

  /** Light on a place in a cloud, 0 to 1, and the bright edge that it has before the sun. */
  private lit(
    place: Node<'vec3'>,
    up: Node<'float'>,
    away: Node<'float'>,
    toSun: number[]
  ): Node<'vec2'> {
    const { air, clouds } = this
    const depth = toSun
      .map((far, i) =>
        clouds
          .inside(place.add(air.toSun.mul(far)), false)
          .mul(6)
          .clamp(0, 1)
          .mul(far - (toSun[i - 1] ?? 0))
      )
      .reduce((one, two) => one.add(two))
      .div(SHADE)
      .toVar()
    // Light also comes around corners, so the shade is never even
    const sun = exp(depth.mul(-1.6))
      .mul(0.65)
      .add(exp(depth.mul(-0.4)).mul(0.35))
    // The underside is dark, whatever comes from the side
    const tone = sun
      .mul(0.75)
      .add(up.mul(0.5).min(0.3))
      .mul(smoothstep(0, 0.22, up).mul(0.6).add(0.4))
    const rim = exp(away.mul(-3))
      .mul(exp(depth.mul(-3)))
      .mul(0.35)
    return vec2(smoothstep(0.08, 0.95, tone), rim)
  }
}
