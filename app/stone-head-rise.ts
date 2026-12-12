import type { Shrine } from './world-types.ts'

// Mission 23 Stone Head emergence, original scenery state 0xb (004a8860 + 004a8950): relative elevation
// starts at -550 and gains 3 per world-turn visit, the linked-release turn being visit 1 (-547), so it
// clamps to 0 at visit 184.
const START_ELEVATION = -550
const RISE_PER_VISIT = 3

/** Native relative elevation of a rising Stone Head at `turn`. Returns 0 when not rising or once clamped. */
export function shrineRiseOffset(shrine: Shrine, turn: number): number {
  const start = shrine.riseStartTurn
  if (start === undefined || start === null) return 0
  const visit = ((turn - start) >>> 0) + 1 // unsigned 32-bit turn clock
  return Math.min(0, START_ELEVATION + RISE_PER_VISIT * visit)
}
