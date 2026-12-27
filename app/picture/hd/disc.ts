/** Where sun and moon stand in the sky of the small round world. In numbers, once per picture. */
import type { Vector3 } from 'three/webgpu'
import type { Eyes, Region } from './region.ts'

const DEGREE = Math.PI / 180
/** Units once around the map. */
const MAP = 65536
/** Radians that all of the sky moves to the side and up or down at the most, as one goes over the land. */
const [SIDE, RISE] = [6 * DEGREE, 2.5 * DEGREE]
/**
 * Lower than the first the disc is as high over the edge of the land as the sun is over flat ground. Higher
 * than the second it stands exactly where the light comes from. An eye so high over a small ball sees the edge
 * of the land far below level, so without this the sun would never sink into the sea.
 */
const [LOW, TRUE] = [8 * DEGREE, 36 * DEGREE]

/**
 * How the sky has moved for this place of the camera: to the right of the map's upward way, and up where the sun
 * is. A sky so far away would stick to the screen else. It comes back where the map comes around.
 */
export function swayed(x: number, y: number, around: number): [side: number, rise: number] {
  const [east, south] = [Math.sin((2 * Math.PI * x) / MAP), Math.sin((2 * Math.PI * y) / MAP)]
  const [sin, cos] = [Math.sin(around), Math.cos(around)]
  // Whoever goes to the right sees it go to the left, and whoever goes toward it sees it rise
  return [-SIDE * (cos * east - sin * south), RISE * (sin * east + cos * south)]
}

/** The direction in the world of a disc at this height, both in radians. `out`: 1 far out in space. */
export function standing(
  into: Vector3,
  around: number,
  high: number,
  out: number,
  { up, ahead, core }: Pick<Eyes, 'up' | 'ahead' | 'core'>,
  region: Region
): void {
  const [sin, cos] = [Math.sin(around), Math.cos(around)]
  // The middle of the ball as a direction from the eye: toward the disc, and up
  const { x: under, y: before } = core.value
  const away = Math.hypot(under, before)
  const part = (axis: 'x' | 'y' | 'z') =>
    (ahead.value[axis] * before - up.value[axis] * under) / away
  const [toward, above] = [sin * part('x') + cos * part('z'), part('y')]
  const far = Math.cos(region.half + high) / Math.hypot(toward, above)
  const low = Math.atan2(above, toward) + Math.acos(Math.min(Math.max(far, -1), 1))
  const share = Math.min(Math.max((high - LOW) / (TRUE - LOW), 0), 1)
  const height = low + (high - low) * Math.max(share * share * (3 - 2 * share), out)
  into.set(sin * Math.cos(height), Math.sin(height), cos * Math.cos(height))
}
