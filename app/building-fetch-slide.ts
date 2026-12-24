import type { Point } from './world-types.ts'
import { wrappedPlanarDelta } from './world-coordinates.ts'

// Compatibility fallback for a rejected diagonal substep. Keep both positions in
// the same 512-unit collision cell and sample every crossed 64-unit coastal bit.
export function supportedFetchSlide(
  from: Point,
  proposed: Point,
  next: Point,
  supports: (p: Point) => boolean
) {
  const d = wrappedPlanarDelta(from, next)
  for (const axis of ['x', 'z'] as const) {
    const end = { x: from.x, z: from.z, [axis]: proposed[axis] }
    const a = Math.round(from[axis] * 256),
      b = Math.round(end[axis] * 256)
    const cell = (n: number) => ((axis === 'x' ? n + 2048 : -n - 2048) & 65535) >>> 9
    if (a === b || cell(a) !== cell(b)) continue
    const left = wrappedPlanarDelta(end, next)
    if (left.x ** 2 + left.z ** 2 >= d.x ** 2 + d.z ** 2) continue
    const steps = Math.ceil(Math.abs(b - a) / 64)
    let safe = true
    for (let i = 1; i <= steps; i++) {
      if (!supports({ ...end, [axis]: Math.round(a + ((b - a) * i) / steps) / 256 })) {
        safe = false
        break
      }
    }
    if (safe) return end
  }
  return null
}
