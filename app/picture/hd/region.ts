/** The land that is seen, and where the ball of the world ends in the picture. Worked out once per picture. */
import { dot, length, max, select, uniform, vec2, vec3 } from 'three/tsl'
import { type Node, Vector2, type Vector3, Vector4 } from 'three/webgpu'
import { entry, unwrapped } from '../ball.ts'

/** A circle of land: its middle from the camera, in camera units. */
export type Land = Pick<Region, 'middleX' | 'middleZ' | 'reach'>

/** What it needs to know of the view, see `View`. */
export interface Eyes {
  right: { value: Vector3 }
  up: { value: Vector3 }
  ahead: { value: Vector3 }
  zoom: { value: Vector2 }
  middle: { value: Vector2 }
  back: { value: number }
  radius: { value: number }
  raise: { value: number }
  core: { value: Vector2 }
}

/** The size of the region changes in such steps, so that texels in it keep their size. */
const STEP = 1.19
/** More than the ground itself, because hills behind the horizon and at the sides look over it. */
const MORE = 1.16
/** Never more than what is drawn, in camera units. */
const FARTHEST = 64 * 256
/**
 * Water at the horizon is taken to end so high, in camera units. Its waves differ in each direction, and the highest
 * reach about 60. With less, sails are soft and mirror in more rows there. With more, a pale band shows in them.
 */
export const WAVES = 34
/** Places of the picture that are asked for their land, from its lower edge to the upper one. */
const ROWS = 9

export class Region {
  /** A circle around all that is seen: its middle from the camera, in camera units. */
  middleX = 0
  middleZ = 0
  reach = 1
  /** From the eye to the horizon straight ahead. */
  horizon = 1
  /** How high the eye is over the flat land below it. */
  above = 0
  /** The middle of the ball from the eye: so far down and ahead in the picture, and how far in all. */
  private under = 0
  private before = 1
  private away = 1
  private radius = 1
  /** Half of how wide the ball is as seen from the eye, in radians. */
  half = 1
  /** So far above the edge of the flat land the water is taken to end, in radians. See `WAVES`. */
  readonly waves = uniform(0)
  /** Sine and cosine of the angle of the ball with that water. */
  private readonly sea = uniform(new Vector2(0, 1))
  /** The same for shaders, as parts of the way: down, ahead. Then sine and cosine of the angle of the ball. */
  private readonly ball = uniform(new Vector4(0, 1, 0, 1))

  look({ right, up, ahead, zoom, middle, back, radius, raise, core }: Eyes): void {
    const r = (this.radius = radius.value)
    const [level, down] = [up.value.y, -ahead.value.y]
    this.under = core.value.x
    this.before = core.value.y
    this.away = Math.hypot(this.under, this.before)
    // Without the difference of two large numbers
    const { value: over } = raise
    const more = back.value * (back.value + 2 * (r + over) * down) + over * (2 * r + over)
    this.above = more / (this.away + r)
    const sine = r / this.away
    const free = Math.sqrt(Math.max(1 - sine * sine, 0))
    this.half = Math.atan2(sine, free)
    const angle = Math.asin(Math.min((r + WAVES) / this.away, 1))
    this.waves.value = angle - this.half
    this.sea.value.set(Math.sin(angle), Math.cos(angle))
    this.ball.value.set(this.under / this.away, this.before / this.away, sine, free)
    this.horizon = this.away * free * ((this.before * free + this.under * sine) / this.away)

    // The land under places of the picture, along the way that the camera looks and to the side
    const side = (1 + Math.abs(middle.value.x)) / zoom.value.x
    const [low, high] = [-1, 1].map(edge => (edge - middle.value.y) / zoom.value.y) as [
      number,
      number,
    ]
    const places: number[] = []
    let [first, last] = [Infinity, -Infinity]
    const { spot } = this
    for (let i = 0; i < ROWS; i++) {
      for (const x of [0, side / 3, side / 1.5, side]) {
        this.landAt(x, low + ((high - low) * i) / (ROWS - 1), level, down)
        places.push(spot[0]!, spot[2]!)
        first = Math.min(first, spot[2]!)
        last = Math.max(last, spot[2]!)
      }
    }
    const along = (first + last) / 2
    let reach = 1
    for (let i = 0; i < places.length; i += 2)
      reach = Math.max(reach, Math.hypot(places[i]!, places[i + 1]! - along))
    // Whatever the camera looks down, its right side is level
    this.middleX = -right.value.z * along
    this.middleZ = right.value.x * along
    const all = Math.min(reach * MORE, FARTHEST)
    this.reach = STEP ** Math.ceil(Math.log(all) / Math.log(STEP) - 1e-6)
  }
  private readonly spot = new Float64Array(3)

  /** The flat land in a direction of the view, as if the camera looked north. Beside the ball that at its edge. */
  private landAt(x: number, y: number, level: number, down: number): void {
    const { under, before, radius } = this
    let far = entry(x, y, under, before, radius)
    let share = 1
    if (Number.isNaN(far)) {
      far = Math.max((before - y * under) / (x * x + y * y + 1), 0)
      share = radius / Math.hypot(x * far, y * far + under, far - before)
    }
    // From the middle of the ball
    const right = x * far * share
    const above = (y * far + under) * share
    const ahead = (far - before) * share
    unwrapped(
      right,
      above * level + ahead * -down - radius,
      above * down + ahead * level,
      radius,
      this.spot
    )
  }

  /** How high this direction of the view, right and up from ahead, is above the edge of the land, in radians. */
  height(x: number, y: number): number {
    const { under, before, away, radius } = this
    const cosine = (before - y * under) / away / Math.hypot(x, y, 1)
    return Math.acos(Math.min(Math.max(cosine, -1), 1)) - Math.asin(radius / away)
  }

  /** The edge of the land so far to the side, as a slope up from ahead, or NaN beside the ball. */
  edge(side: number): number {
    const { under, before, away, radius } = this
    const free = away * away - radius * radius
    const a = under * under - free
    const b = -under * before
    const c = before * before - free * (1 + side * side)
    const inside = b * b - a * c
    if (inside < 0) return NaN
    // Of the two that lie before the eye, the higher one
    const both = [1, -1]
      .map(sign => (-b + sign * Math.sqrt(inside)) / a)
      .filter(y => before - y * under > 0)
    return both.length ? Math.max(...both) : NaN
  }

  /**
   * So far down the picture, 0 to 1, flat land at this distance from the eye or farther is seen anywhere,
   * with some room for the softness around it.
   */
  rowOf(eyes: Eyes, distance: number): number {
    // In wide windows the horizon at the sides is the lowest
    const row = Math.max(this.lowest(eyes, distance), this.lowest(eyes, this.horizon))
    return Math.min(Math.max(row + 0.02, 0.05), 1)
  }

  /** The row of land at this distance at the sides of the picture. */
  private lowest({ zoom, middle }: Eyes, distance: number): number {
    const side = (1 + Math.abs(middle.value.x)) / zoom.value.x
    const { under, before, radius } = this
    const inside = radius ** 2 - (distance - before) ** 2 - (side * distance) ** 2
    const slope = inside > 0 ? (Math.sqrt(inside) - under) / distance : this.edge(side)
    if (Number.isNaN(slope)) return 1
    return (1 - (middle.value.y + slope * zoom.value.y)) / 2
  }

  /** `height` for shaders, in radians. */
  heightOf(slope: Node<'vec2'>): Node<'float'> {
    const { cosine, sine } = this.from(slope)
    const { z, w } = this.ball
    const over = sine.mul(w).sub(cosine.mul(z)).toVar()
    // Arcsine
    const square = over.mul(over)
    return over.mul(square.mul(square.mul(0.075).add(1 / 6)).add(1))
  }

  /** Is a direction of the view, right and up from ahead, more than so many radians above the edge of the land? */
  isOver(slope: Node<'vec2'>, more: Node<'float'> | number): Node<'bool'> {
    const { cosine, sine } = this.from(slope)
    return sine.mul(this.ball.w).sub(cosine.mul(this.ball.z)).greaterThan(more)
  }

  /** `mirrored` in numbers. */
  mirror(x: number, y: number): [x: number, y: number] {
    const { x: down, y: ahead } = this.ball.value
    const { x: sine, y: cosine } = this.sea.value
    const long = Math.hypot(x, y, 1)
    const way = [x / long, y / long, 1 / long] as const
    const middle = [0, -down, ahead] as const
    const near = way[1] * middle[1] + way[2] * middle[2]
    const beside = way.map((one, i) => one - middle[i]! * near)
    const far = Math.hypot(...beside)
    if (far * cosine > near * sine) return [x, y]
    const angle = 2 * Math.atan2(sine, cosine) - Math.atan2(far, near)
    const out = middle.map((one, i) => one * Math.cos(angle) + (beside[i]! / far) * Math.sin(angle))
    return [out[0]! / out[2]!, out[1]! / out[2]!]
  }

  /**
   * The direction as far above the edge of the sea as this one is below it. With the edge of the flat land the rows of
   * water that its waves lift over that would mirror water. A direction above it stays as it is.
   */
  mirrored(slope: Node<'vec2'>): Node<'vec2'> {
    const { cosine, sine, way } = this.from(slope)
    const { x, y } = this.ball
    const { x: z, y: w } = this.sea
    const middle = vec3(0, x.negate(), y)
    // Twice around the angle of the ball, and back by its own
    const twice = vec2(w.mul(w).sub(z.mul(z)), w.mul(z).mul(2)).toVar()
    const turned = twice.y.mul(cosine).sub(twice.x.mul(sine))
    const back = twice.x.mul(cosine).add(twice.y.mul(sine))
    const aside = way.sub(middle.mul(cosine)).div(max(sine, 0.0001))
    const out = middle.mul(back).add(aside.mul(turned)).toVar()
    const isOver = sine.mul(w).greaterThan(cosine.mul(z))
    return select(isOver, slope, out.xy.div(max(out.z, 0.001)))
  }

  /** The angle between a direction and the middle of the ball. */
  private from(slope: Node<'vec2'>) {
    const { x, y } = this.ball
    const way = vec3(slope, 1).normalize().toVar()
    const cosine = dot(way, vec3(0, x.negate(), y)).toVar()
    const across = vec3(way.y.mul(y).add(way.z.mul(x)), way.x.mul(y), way.x.mul(x))
    return { way, cosine, sine: length(across).toVar() }
  }
}
