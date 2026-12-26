import type { Edges, Screen } from './parts.ts'

/** The original's picture. All its layouts are made for this size. */
export const WIDTH = 640
export const HEIGHT = 480
/** Width of the control panel, and the row where its lower part begins: spells, buildings, followers. */
export const PANEL = 100
const LOWER = 203
/**
 * CSS pixels for a unit of the control panel, so that a finger hits its buttons, which are 32 units
 * wide. In a window too low for this many, the lower part of the panel stands beside the upper one.
 */
const [FINGER, LOW] = [1, 0.7]

const NO_EDGES: Edges = { left: 0, top: 0, right: 0, bottom: 0 }

interface Window {
  /** In CSS pixels. */
  width: number
  height: number
  ratio: number
  /** What a notch and round corners take, also in CSS pixels. */
  edges?: Edges
  /** The player uses his fingers. */
  fingers?: boolean
}

/**
 * One scale for world and interface: 640 x 480 fits into the window. What is left shows more
 * of the world, at the sides as a rule. `wanted` is the player's own, smaller scale.
 *
 * On a small window a finger is too large for this. There `zoom` enlarges what a mission has over
 * the world, and only that: control panel, messages, tooltips.
 */
export function screenOf(window: Window, { wanted = Infinity, panel = PANEL } = {}): Screen {
  const { ratio, fingers = false, edges = NO_EDGES } = window
  const [width, height] = [Math.round(window.width * ratio), Math.round(window.height * ratio)]
  const scale = Math.min(width / WIDTH, height / HEIGHT, wanted)
  const screen = { width: width / scale, height: height / scale, scale, ratio, panel, fingers }
  if (!fingers) return { ...screen, zoom: 1, fold: 0, edges: NO_EDGES }

  const unit = scale / ratio
  const free = (window.height - edges.top - edges.bottom) / unit
  const large = Math.max(FINGER / unit, 1)
  let [zoom, fold] = [Math.min(large, free / HEIGHT), 0]
  if (panel && zoom * unit < LOW) [zoom, fold] = [Math.min(large, free / (HEIGHT - LOWER)), LOWER]
  const inUnits = (edge: number) => Math.ceil(edge / unit / zoom)
  const around = {
    left: inUnits(edges.left),
    top: inUnits(edges.top),
    right: inUnits(edges.right),
    bottom: inUnits(edges.bottom),
  }
  const columns = fold ? 2 : 1
  return {
    ...screen,
    panel: panel && (panel * columns + around.left) * zoom,
    zoom,
    fold,
    edges: around,
  }
}

/** The same window for what is drawn larger than the world. It has fewer units. */
export function enlarged(screen: Screen, zoom = screen.zoom): Screen {
  if (zoom === 1) return screen
  const { width, height, scale, panel } = screen
  return {
    ...screen,
    width: width / zoom,
    height: height / zoom,
    scale: scale * zoom,
    panel: panel / zoom,
    zoom: 1,
  }
}

/** What a notch, round corners and the bars of the system cover, in CSS pixels. */
export function readEdges(): () => Edges {
  const probe = document.createElement('div')
  probe.style.cssText = `position: fixed; visibility: hidden; pointer-events: none; padding:
    env(safe-area-inset-top, 0) env(safe-area-inset-right, 0)
    env(safe-area-inset-bottom, 0) env(safe-area-inset-left, 0)`
  document.body.append(probe)
  let edges: Edges | undefined
  // They change with the direction of the device
  addEventListener('resize', () => (edges = undefined))
  return () => {
    if (edges) return edges
    const { paddingLeft, paddingTop, paddingRight, paddingBottom } = getComputedStyle(probe)
    const [left, top, right, bottom] = [paddingLeft, paddingTop, paddingRight, paddingBottom].map(
      parseFloat
    ) as [number, number, number, number]
    return (edges = { left, top, right, bottom })
  }
}
