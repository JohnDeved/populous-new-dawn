/**
 * Where the game is in the window: all of it, or as the screens of 1998 were, 4:3 with black bars. Beside
 * them the page has nothing, so there the pointer is at the edge, as on such a screen.
 */

import type { Edges } from './parts.ts'

interface Frame {
  /** In CSS pixels. */
  left: number
  top: number
  width: number
  height: number
}

/** Width of a screen of 1998 for its height. */
const SHAPE = 4 / 3

let isOld = false
/** One serves all pictures. */
const frame: Frame = { left: 0, top: 0, width: 0, height: 0 }
let told = ''

/** `old`: 4:3, whatever the window is. */
export function setFrame(old: boolean): void {
  isOld = old
}

export function frameNow(): Frame {
  // Whole pixels of the display, or the picture would be soft
  const bar = (all: number, used: number) =>
    isOld ? Math.max(Math.round(((all - used) / 2) * devicePixelRatio) / devicePixelRatio, 0) : 0
  frame.left = bar(innerWidth, innerHeight * SHAPE)
  frame.top = bar(innerHeight, innerWidth / SHAPE)
  frame.width = innerWidth - 2 * frame.left
  frame.height = innerHeight - 2 * frame.top
  return frame
}

/** The same for what CSS places. Once per picture. */
export function placeFrame(): Frame {
  const { left, top } = frameNow()
  const now = `${left} ${top}`
  if (now === told) return frame
  told = now
  const { style } = document.documentElement
  style.setProperty('--bar-x', `${left}px`)
  style.setProperty('--bar-y', `${top}px`)
  return frame
}

/** What a black bar leaves of it. */
const rest = (edge: number, bar: number) => Math.max(edge - bar, 0)

/** What is left of a notch and round corners where a black bar lies over them. */
export function besideBars(edges: Edges): Edges {
  const { left, top } = frame
  if (!left && !top) return edges
  return {
    left: rest(edges.left, left),
    top: rest(edges.top, top),
    right: rest(edges.right, left),
    bottom: rest(edges.bottom, top),
  }
}

/** In CSS pixels, which are not smaller than those of the mouse. */
const within = (way: number, size: number) => Math.min(Math.max(way, 0), size - 1)

/** A place of the window, from the corner of the frame. */
export function inFrame({ clientX, clientY }: { clientX: number; clientY: number }): {
  x: number
  y: number
} {
  const { left, top, width, height } = frameNow()
  // In the whole window a drag may go on beside it
  if (!left && !top) return { x: clientX, y: clientY }
  return { x: within(clientX - left, width), y: within(clientY - top, height) }
}

/** There is room at the sides, for a wider control panel too. */
export const isWide = (): boolean => {
  const { width, height } = frameNow()
  return width / height > SHAPE + 0.01
}
