import type { Screen } from './parts.ts'

/** The original's picture. All its layouts are made for this size. */
export const WIDTH = 640
export const HEIGHT = 480
/** Width of the control panel. */
export const PANEL = 100

/**
 * One scale for world and interface: 640 x 480 fits into the window. What is left shows more
 * of the world, at the sides as a rule. `wanted` is the player's own, smaller scale.
 */
export function screenOf(
  window: { width: number; height: number; ratio: number },
  { wanted = Infinity, panel = PANEL } = {}
): Screen {
  const { ratio } = window
  const [width, height] = [Math.round(window.width * ratio), Math.round(window.height * ratio)]
  const scale = Math.min(width / WIDTH, height / HEIGHT, wanted)
  return { width: width / scale, height: height / scale, scale, ratio, panel }
}
