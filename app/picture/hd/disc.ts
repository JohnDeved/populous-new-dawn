/** Where sun and moon stand in the sky of the small round world. In numbers, once per picture. */
import type { Vector3 } from 'three/webgpu'
import type { Eyes, Region } from './region.ts'

const DEGREE = Math.PI / 180
/**
 * Lower than the first the disc is as high over the edge of the land as the sun is over flat ground. Higher
 * than the second it stands exactly where the light comes from. An eye so high over a small ball sees the edge
 * of the land far below level, so without this the sun would never sink into the sea.
 */
const [LOW, TRUE] = [8 * DEGREE, 36 * DEGREE]

/**
 * The direction in the world of a disc at this height, both in radians. It is far away: it stays there while the
 * camera turns or goes over the land. So `eyes` only say how steeply one looks down and from where, and the edge of
 * the land is the one below the disc, for a camera that looks toward it. `out`: 1 far out in space.
 */
export function standing(
  into: Vector3,
  around: number,
  high: number,
  out: number,
  { up, ahead, core }: Pick<Eyes, 'up' | 'ahead' | 'core'>,
  region: Region
): void {
  // The middle of the ball as a direction from the eye: toward the disc, and up
  const { x: under, y: before } = core.value
  const away = Math.hypot(under, before)
  const [level, down] = [up.value.y, ahead.value.y]
  const [toward, above] = [
    (level * before + down * under) / away,
    (down * before - level * under) / away,
  ]
  const far = Math.cos(region.half + high) / Math.hypot(toward, above)
  const low = Math.atan2(above, toward) + Math.acos(Math.min(Math.max(far, -1), 1))
  const share = Math.min(Math.max((high - LOW) / (TRUE - LOW), 0), 1)
  const height = low + (high - low) * Math.max(share * share * (3 - 2 * share), out)
  into.set(
    Math.sin(around) * Math.cos(height),
    Math.sin(height),
    Math.cos(around) * Math.cos(height)
  )
}
