import type { Screen } from './parts.ts'

/** The original's picture. All its layouts are made for this size. */
export const WIDTH = 640
export const HEIGHT = 480
/** Width of the control panel. */
export const PANEL = 100

/** Where the original's screen begins if it stands in the middle of ours. */
export const middleOf = ({ width, height }: Pick<Screen, 'width' | 'height'>) => ({
  x: Math.floor((width - WIDTH) / 2),
  y: Math.floor((height - HEIGHT) / 2),
})

/** Without the rounding error that would make 479.99999999999994 of 480. */
const units = (value: number) => Math.round(value * 1e6) / 1e6

/**
 * One scale for world and interface: 640 x 480 fits into the window. What is left shows more
 * of the world, at the sides as a rule. A larger `size` than 640 x 480 is the player's own wish: he
 * sees more of the world, and all of it smaller.
 */
export function screenOf(
  window: { width: number; height: number; ratio: number },
  { size = [WIDTH, HEIGHT] as readonly [number, number], panel = PANEL } = {}
): Screen {
  const { ratio } = window
  const [width, height] = [Math.round(window.width * ratio), Math.round(window.height * ratio)]
  const scale = Math.min(width / size[0], height / size[1])
  return { width: units(width / scale), height: units(height / scale), scale, ratio, panel }
}
