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
/** Part of the window that a panel in two pieces may take. */
const WIDEST = 1 / 3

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
  if (!fingers) return { ...screen, zoom: 1, fold: 0, edges: NO_EDGES, above: 0, below: 0 }

  const unit = scale / ratio
  const free = (window.height - edges.top - edges.bottom) / unit
  const large = Math.max(FINGER / unit, 1)
  let [zoom, fold] = [Math.min(large, free / HEIGHT), 0]
  if (panel && zoom * unit < LOW) {
    const room = Math.min(free / (HEIGHT - LOWER), (screen.width * WIDEST) / (2 * panel))
    if (room > zoom) [zoom, fold] = [Math.min(large, room), LOWER]
  }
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
    above: 0,
    below: 0,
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

/**
 * The window for a page of the menus. If a finger is too large for its rows, the page is larger than
 * the window and moves under the finger. `above`: so many of its units are above the window.
 */
export function pageOf(screen: Screen, above = 0): Screen {
  const { scale, ratio, fingers, width } = screen
  const unit = scale / ratio
  if (!fingers || unit >= LOW) return screen
  const page = enlarged(screen, Math.min(FINGER / unit, width / WIDTH))
  const more = HEIGHT - page.height
  if (more < 1) return page
  const hidden = Math.round(Math.min(Math.max(above, 0), more))
  return { ...page, height: HEIGHT, above: hidden, below: Math.ceil(more) - hidden }
}

/** Where the upper left corner of a page of 640 x 480 is: it stands in the middle. */
export const cornerOf = ({ width, height, above }: Screen) => ({
  left: Math.floor((width - WIDTH) / 2),
  top: Math.floor((height - HEIGHT) / 2) - above,
})

/** What a notch, round corners and the bars of the system cover, in CSS pixels. */
export function readEdges(): () => Edges {
  const probe = document.createElement('div')
  // The right side counts twice, so its size also changes if left and right change places
  probe.style.cssText = `position: fixed; visibility: hidden; pointer-events: none; padding:
    env(safe-area-inset-top, 0px) calc(2 * env(safe-area-inset-right, 0px))
    calc(2 * env(safe-area-inset-bottom, 0px)) env(safe-area-inset-left, 0px)`
  document.body.append(probe)
  let edges = NO_EDGES
  const read = () => {
    const { paddingLeft, paddingTop, paddingRight, paddingBottom } = getComputedStyle(probe)
    edges = {
      left: parseFloat(paddingLeft),
      top: parseFloat(paddingTop),
      right: parseFloat(paddingRight) / 2,
      bottom: parseFloat(paddingBottom) / 2,
    }
  }
  new ResizeObserver(read).observe(probe, { box: 'border-box' })
  return () => edges
}
