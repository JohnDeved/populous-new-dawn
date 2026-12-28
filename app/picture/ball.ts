/**
 * The land of 2D-HD lies on a real ball, so that it stays the same world from close up to far out. The flat map
 * is laid around it: a place keeps its direction and its way over the ground from the point that the camera
 * looks at, which is at 0, 0, 0 on both. y is up there. Once for shaders, once in numbers.
 */
import { atan, dot, sqrt, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/** Rows of Taylor: of the sine for each unit of its angle, and of the cosine, both by the square of that. */
export const SINE = [1, -1 / 6, 1 / 120, -1 / 5040, 1 / 362_880]
export const COSINE = [1, -1 / 2, 1 / 24, -1 / 720, 1 / 40_320, -1 / 3_628_800]

/**
 * How far around the ball a flat place is, without sines: these are not exact on every card. First the sine of the
 * angle for each unit of the way, then 1 less its cosine for each squared.
 */
function around(
  square: Node<'float'>,
  radius: Node<'float'>
): { sine: Node<'float'>; less: Node<'float'> } {
  // Of half the angle, up to 75 degrees.
  const u = square.div(radius.mul(radius).mul(4)).toVar()
  const sine = row(u, SINE).toVar()
  const cosine = row(u, COSINE)
  return {
    sine: sine.mul(cosine).div(radius).toVar(),
    less: sine.mul(sine).div(radius.mul(radius).mul(2)).toVar(),
  }
}
const row = (u: Node<'float'>, numbers: number[]): Node<'float'> =>
  numbers.reduceRight<Node<'float'> | undefined>(
    (sum, number) => (sum ? sum.mul(u).add(number) : u.mul(0).add(number)),
    undefined
  )!

/** From the flat map onto the ball. */
export function wrap(point: Node<'vec3'>, radius: Node<'float'>): Node<'vec3'> {
  const square = dot(point.xz, point.xz).toVar()
  const { sine, less } = around(square, radius)
  const over = point.y.add(radius).toVar()
  const ground = point.xz.mul(over.mul(sine))
  return vec3(ground.x, point.y.sub(over.mul(less).mul(square)), ground.y)
}

/** The way back. */
export function unwrap(place: Node<'vec3'>, radius: Node<'float'>): Node<'vec3'> {
  const over = place.y.add(radius).toVar()
  const far = sqrt(dot(place.xz, place.xz).add(over.mul(over))).toVar()
  // The tangent of half the angle for each unit
  const half = far.add(over).max(0.001).toVar()
  const tangent = place.xz.length().div(half).max(0.0001).toVar()
  const ground = place.xz.mul(atan(tangent).div(tangent).mul(radius).mul(2).div(half))
  return vec3(ground.x, far.sub(radius), ground.y)
}

/** A direction on the ball as it is at this place of the flat map: y is up from the ground there. */
export function flattened(
  way: Node<'vec3'>,
  point: Node<'vec3'>,
  radius: Node<'float'>
): Node<'vec3'> {
  const square = dot(point.xz, point.xz).toVar()
  const { sine, less } = around(square, radius)
  const along = dot(way.xz, point.xz).toVar()
  const ground = way.xz.sub(point.xz.mul(along.mul(less).add(way.y.mul(sine))))
  return vec3(ground.x, along.mul(sine).add(way.y.mul(square.mul(less).oneMinus())), ground.y)
}

/** The way up from the ground there, as the point that the camera looks at has it. */
export function upAt(point: Node<'vec3'>, radius: Node<'float'>): Node<'vec3'> {
  const square = dot(point.xz, point.xz).toVar()
  const { sine, less } = around(square, radius)
  const ground = point.xz.mul(sine)
  return vec3(ground.x, square.mul(less).oneMinus(), ground.y)
}

/** The same in numbers, in place: fractions handed over one by one would be garbage. */
export function wrapped(point: Float64Array, radius: number): void {
  const x = point[0]!
  const y = point[1]!
  const z = point[2]!
  const far = Math.sqrt(x * x + z * z)
  const angle = far / radius
  const half = Math.sin(angle / 2)
  const sine = far > 1e-6 ? Math.sin(angle) / far : 1 / radius
  const over = y + radius
  point[0] = over * sine * x
  point[1] = y - over * 2 * half * half
  point[2] = over * sine * z
}
/** `out` gets three. */
export function unwrapped(
  x: number,
  y: number,
  z: number,
  radius: number,
  out: Float64Array
): void {
  const over = y + radius
  const ground = Math.sqrt(x * x + z * z)
  const share = ground > 1e-6 ? (radius * Math.atan2(ground, over)) / ground : radius / over
  out[0] = share * x
  out[1] = Math.sqrt(ground * ground + over * over) - radius
  out[2] = share * z
}

/**
 * Where a line of sight goes into a ball with this radius, or NaN. The line goes from the eye by `right`, `up`
 * and 1 ahead, and the middle of the ball is `under` below the eye and `ahead` before it.
 */
export function entry(
  right: number,
  up: number,
  under: number,
  ahead: number,
  radius: number
): number {
  const a = right * right + up * up + 1
  const b = ahead - up * under
  const inside = b * b - a * (under * under + ahead * ahead - radius * radius)
  return inside < 0 ? NaN : (b - Math.sqrt(inside)) / a
}
