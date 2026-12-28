/**
 * Stars as a camera sees them. They stand still around the small round world: whoever goes over the land sees
 * them come up before him and go down behind him, just as the land does. And they turn slowly with the time.
 */
import {
  cos,
  exp,
  floor,
  Fn,
  hash,
  If,
  mix,
  mx_noise_float,
  normalize,
  select,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl'
import { Matrix3, Matrix4, type Node, Quaternion, Vector2, Vector3 } from 'three/webgpu'

/** Seconds of one turn of the sky, and the pole that it turns around. */
const TURN = 1200
const POLE = new Vector3(0.25, 0.93, 0.27).normalize()
/** Seconds in which the stars take over the pace of the moon. */
const EASY = 2
/** The most cells along a side of the cube below. */
const CELLS = 48
/**
 * Few bright stars, some of middle size, and more that one only finds when looking for them. Each has a cell
 * on the sides of a cube around the camera: so many along a side, and this part of them has a star, where
 * there are many. Then the light of the faintest and the brightest, and how wide they are.
 */
const SIZES = [
  { cells: CELLS, part: 0.36, faint: 0.08, bright: 0.3, wide: 1 },
  { cells: 26, part: 0.22, faint: 0.4, bright: 1.1, wide: 1.1 },
  { cells: 14, part: 0.4, faint: 1.4, bright: 4, wide: 1.45 },
] as const
/** No star is finer, in radians, in the largest windows. */
const FINEST = 0.0005

/** Units once around the map. */
const MAP = 65536

export class Stars {
  /** From the directions of the world to those of the stars. */
  readonly turn = uniform(new Matrix3())
  private readonly time = uniform(0)
  /** How far they turn in a second, in radians. */
  private pace = 0
  private last = 0
  /** Where the camera was, in units of the map. */
  private readonly here = new Vector2(NaN, NaN)
  /** From the directions of the stars to those of the world. */
  private readonly all = new Quaternion()
  private readonly step = new Quaternion()
  private readonly matrix = new Matrix4()
  private readonly axis = new Vector3()

  /**
   * A new picture, `dt` seconds after the last. `around`: where sun or moon stand. The stars go with them when the
   * day runs. `camera`: its place on the map, on a world with this `radius`.
   */
  look(around: number, camera: Vector2, radius: number, dt: number): void {
    const { all, step, axis, here } = this
    this.time.value += dt
    const moved = around - this.last
    this.last = around
    // When the moon takes the place of the sun nothing has moved
    if (dt > 0 && Math.abs(moved) < 0.1) {
      this.pace += (moved / dt - this.pace) * Math.min(dt / EASY, 1)
    }
    all.premultiply(step.setFromAxisAngle(POLE, Math.min(this.pace, (-2 * Math.PI) / TURN) * dt))
    // The world rolls under the camera, and the stars with it. The short way, where the map comes around
    const [east, south] = [camera.x - here.x, camera.y - here.y].map(
      one => one - MAP * Math.round(one / MAP)
    ) as [number, number]
    here.copy(camera)
    const way = Math.hypot(east, south)
    if (way > 0) {
      axis.set(-south / way, 0, east / way)
      all.premultiply(step.setFromAxisAngle(axis, way / 2 / radius))
    }
    all.normalize()
    this.turn.value.setFromMatrix4(
      this.matrix.makeRotationFromQuaternion(step.copy(all).conjugate())
    )
  }

  /**
   * The stars in a direction of the world, worked out for each pixel, so they are sharp in every window.
   * `low`: 1 at the horizon, where they twinkle more; `pixel`: its size in radians.
   */
  points(direction: Node<'vec3'>, low: Node<'float'>, pixel: Node<'float'>): Node<'vec3'> {
    const { time, turn } = this
    return Fn(() => {
      const at = turn.mul(direction).toVar()
      const size = at.abs().toVar()
      const isEast = size.x.greaterThanEqual(size.y).and(size.x.greaterThanEqual(size.z))
      const isUp = size.y.greaterThanEqual(size.z)
      // The side of the cube, and the direction as seen from there
      const seen = select(isEast, at.yzx, select(isUp, at.zxy, at)).toVar()
      const side = select(isEast, 0, select(isUp, 1, 2))
        .mul(2)
        .add(select(seen.z.greaterThan(0), 1, 0))
        .toVar()
      const ahead = vec3(seen.xy, seen.z.abs()).toVar()
      const sum = vec3(0).toVar()
      SIZES.forEach(({ cells, part, faint, bright, wide }, i) => {
        const place = ahead.xy
          .div(ahead.z)
          .add(1)
          .mul(cells / 2)
        const cell = floor(place).toVar()
        const seed = cell.x
          .add(cell.y.mul(cells))
          .add(side.add(6 * i).mul(CELLS * CELLS))
          .mul(8)
          .toVar()
        const chance = (n: number) => hash(seed.add(n))
        If(chance(0).lessThan(part), () => {
          const spot = cell
            .add(vec2(chance(1), chance(2)).mul(0.8).add(0.1))
            .mul(2 / cells)
            .sub(1)
          const star = normalize(vec3(spot, 1)).toVar()
          const near = ahead.sub(star).length().div(pixel.mul(0.8).max(FINEST).mul(wide)).toVar()
          If(near.lessThan(3), () => {
            // Some regions have many and others nearly none, so that groups come by chance
            const crowd = mx_noise_float(star.mul(4.5).add(side.mul(17)))
            const isThere = chance(3)
              .lessThan(smoothstep(-0.3, 0.45, crowd))
              .select(1, 0)
            const light = mix(faint, bright, chance(4).pow(3))
            const warm = smoothstep(0.86, 0.97, chance(5))
            const colour = mix(vec3(0.68, 0.8, 1), vec3(1, 0.7, 0.42), warm)
            // Each in its own time
            const beat = time.mul(chance(6).mul(3).add(2)).add(chance(7).mul(90)).toVar()
            const twinkle = sin(beat)
              .mul(cos(beat.mul(0.37)))
              .mul(low.mul(0.4).add(0.2))
            const point = exp(near.mul(near).negate())
            sum.addAssign(colour.mul(light).mul(twinkle.add(1)).mul(point).mul(isThere))
          })
        })
      })
      return sum
    })()
  }
}
