/**
 * The way of a look through the clouds. A line of sight runs through the same bent world as the land: on the
 * flat map it is a curve that comes down, turns at the horizon, and rises behind it. So it goes through the
 * layer of the clouds up to twice, and formulas say where.
 */
import {
  Break,
  exp,
  float,
  If,
  Loop,
  max,
  mix,
  property,
  select,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node } from 'three/webgpu'
import { EYE, type View } from '../view.ts'
import { type Clouds, HIGH, LIFT, LOW } from './clouds.ts'
import type { Air } from './moods.ts'

/** How exactly to look. */
export interface Care {
  /** The most steps, and the smallest as a part of the distance. */
  steps: number
  finest: number
  /** Places toward the sun in a cloud, in units from a step. */
  toSun: number[]
}

/** Far clouds take the colour of the air. A third of their own is left here, in camera units. */
const AIR = 22_000
/**
 * Distances from the eye. Up to the first an eye below the clouds has none in its picture, because they are
 * still too high. From the second on none is higher than the others.
 */
const [FIRST, EVEN] = [6300, 11_500]
/**
 * If the camera goes so high that clouds lie below it, these near ones are thin veils: this part of them, and
 * nothing right before the eye. At the last distance they are full. A veil is as bright as a cloud in the
 * sun, or it would look like smoke.
 */
const [NEAR, VEIL] = [[500, 3000, 10_000], 0.1] as const
/** In a veil steps are so much larger, in units. */
const LARGER = 35
/** Between these heights of the eye the layer sinks, and by so much. */
const SINKS = [4200, 5300, 2100] as const
/** Units to the next cloud where `Clouds.inside` is -1. */
const ROOM = 230
/** Units in a cloud after which a third of the light behind it is left, and the same for the sun's. */
const [THICK, SHADE] = [55, 130]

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

  /**
   * A new picture. If the eye goes up above the layer, that sinks, so that one soon sees whole clouds below
   * and not only white.
   */
  look(): void {
    const { up, ahead, curvature } = this.view
    const eye = (up.value.y * curvature.value * EYE - ahead.value.y) * EYE
    const part = Math.min(Math.max((eye - SINKS[0]) / (SINKS[1] - SINKS[0]), 0), 1)
    const [flat, over] = [-EYE, curvature.value * EYE * EYE]
    this.clouds.eye.value.set(
      ahead.value.x * flat + up.value.x * over,
      ahead.value.z * flat + up.value.z * over
    )
    this.clouds.lifted.value = LIFT - SINKS[2] * part * part * (3 - 2 * part)
  }

  /** The place on the flat map at this distance from the eye: `View.unbend`. */
  private placeAt(slope: Node<'vec2'>, far: Node<'float'>): Node<'vec3'> {
    const { view } = this
    const [x, z] = [slope.x.mul(far).toVar(), far.sub(EYE).toVar()]
    const above = slope.y.mul(far).add(x.mul(x).add(z.mul(z)).mul(view.curvature))
    return view.right.mul(x).add(view.up.mul(above)).add(view.ahead.mul(z))
  }

  /** Where the line comes down to a height, and where it comes up to it again. Both are 0 if it never does. */
  private meets(
    slope: Node<'vec2'>
  ): (level: number | Node<'float'>) => { down: Node<'float'>; up: Node<'float'> } {
    const { view } = this
    // The height on this line is a * far * far + b * far + c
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
    return level => {
      const over = c.sub(level).toVar()
      const inside = b.mul(b).sub(a.mul(over).mul(4)).toVar()
      const root = inside.max(0).sqrt().toVar()
      const isThere = inside.greaterThan(0).and(root.sub(b).greaterThan(0))
      // The first is written so that it also holds for a flat world, where `a` is next to nothing
      const down = over.mul(2).div(root.sub(b).max(0.0001)).max(0)
      return {
        down: select(isThere, down, 0).toVar(),
        up: select(isThere, root.sub(b).div(a.mul(2)), 0).toVar(),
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
    // Only an eye above the layer sees the near part of it, from above
    const [first, end] = [at(clouds.lifted.add(HIGH)).down, at(clouds.lifted.add(LOW)).down]
    // The distance counts straight ahead. The way to the side is so much longer
    const wide = slope.x.mul(slope.x).add(1).sqrt().toVar()
    const begins = wide.reciprocal().mul(FIRST).toVar()
    const even = wide.reciprocal().mul(EVEN).toVar()
    const far = select(first.greaterThan(0), first, begins).toVar()
    const left = float(1).toVar()
    const hidden = float(0).toVar()
    const sum = vec3(0).toVar()
    this.far.assign(0)
    If(far.lessThan(last), () => {
      const light = air.light.div(max(air.light.r, air.light.g, air.light.b, 0.001)).toVar()
      Loop(steps, () => {
        // Below the layer there is nothing
        If(far.greaterThan(end).and(far.lessThan(begins)), () => void far.assign(begins))
        If(
          far.greaterThan(foot.down.max(even)).and(far.lessThan(foot.up)),
          () => void far.assign(foot.up)
        )
        If(far.greaterThanEqual(last).or(left.lessThan(0.02)), () => void Break())
        const place = this.placeAt(slope, far).toVar()
        const real = far.mul(wide).toVar()
        const clear = smoothstep(NEAR[1], NEAR[2], real).toVar()
        const full = mix(smoothstep(NEAR[0], NEAR[1], real).mul(VEIL), 1, clear).toVar()
        const inside = clouds.inside(place, true).toVar()
        const up = clouds.up.clamp(0, 1).toVar()
        const step = far.mul(finest).add(clear.oneMinus().mul(LARGER)).toVar()
        If(inside.greaterThan(0), () => {
          const seen = exp(inside.mul(9).min(1).mul(step).div(-THICK)).toVar()
          const share = left.mul(seen.oneMinus()).mul(full).toVar()
          const tone = this.lit(place, up, away, toSun).toVar()
          const painted = mix(
            mix(air.dark, air.body, tone.x.mul(2).min(1)),
            air.bright,
            tone.x.mul(2).sub(1).max(0)
          ).add(light.mul(tone.y))
          const thin = real.div(AIR).toVar()
          const own = mix(air.bright, painted, clear.mul(0.8).add(0.2))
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
      .add(up.mul(0.3))
      .mul(smoothstep(0, 0.35, up).mul(0.6).add(0.4))
    const rim = exp(away.mul(-3))
      .mul(exp(depth.mul(-3)))
      .mul(0.35)
    return vec2(smoothstep(0.08, 0.95, tone), rim)
  }
}
