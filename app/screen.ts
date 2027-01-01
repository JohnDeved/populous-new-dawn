import type { Edges, Screen } from './parts.ts'

/** The original's picture. All its layouts are made for this size. */
export const WIDTH = 640
export const HEIGHT = 480
/** Width of the control panel, and the row where its lower part begins: spells, buildings, followers. */
export const PANEL = 100
const LOWER = 203
/**
 * CSS pixels for a unit of the control panel, so that a finger hits its buttons, which are 32 units
 * wide. In a window too low for LOW of them the lower part of the panel stands beside the upper one.
 * Both count for the usual size, and follow the player's wish.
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
  /** So large he wants what they press, 1 for the usual size. */
  finger?: number
  full?: Screen['full']
  talks?: boolean
  /** The control panel gets as much wider as the window is, as in the original. */
  wide?: boolean
}

/** Without the rounding error that would make 479.99999999999994 of 480. */
const units = (value: number) => Math.round(value * 1e6) / 1e6

/**
 * One scale for world and interface: 640 x 480 fits into the window. What is left shows more
 * of the world, at the sides as a rule. With `seen` above 1 the player wants to see more of the
 * world: then only that is smaller, and `zoom` enlarges what a mission has over it.
 *
 * On a small window a finger is too large for this scale. There `zoom` enlarges control panel,
 * messages and tooltips even more.
 */
export function screenOf(window: Window, { seen = 1, panel = PANEL } = {}): Screen {
  const { ratio, fingers = false, finger = 1, edges = NO_EDGES, full, talks, wide } = window
  const [width, height] = [Math.round(window.width * ratio), Math.round(window.height * ratio)]
  const own = Math.min(width / WIDTH, height / HEIGHT)
  const scale = own / seen
  const stretchAt = (zoom: number) => (wide ? Math.max(width / WIDTH / (own * zoom), 1) : 1)
  const usual = stretchAt(1)
  const screen = {
    width: units(width / scale),
    height: units(height / scale),
    scale,
    ratio,
    panel: panel * usual * seen,
    fingers,
    full,
    talks,
    zoom: seen,
    seen,
    fold: 0,
    stretch: usual,
    across: 1,
    edges: NO_EDGES,
    above: 0,
    below: 0,
  }
  if (!fingers) return screen

  const unit = own / ratio
  const free = (window.height - edges.top - edges.bottom) / unit
  const large = Math.max((finger * FINGER) / unit, 1)
  let [zoom, fold] = [Math.min(large, free / HEIGHT), 0]
  if (panel && zoom * unit < finger * LOW) {
    const room = Math.min(free / (HEIGHT - LOWER), (width * WIDEST) / (own * 2 * panel))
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
  // In two columns it is wide enough
  const stretch = fold ? 1 : stretchAt(zoom)
  const notch = Math.ceil(around.left / stretch)
  return {
    ...screen,
    finger,
    panel: panel && (panel * columns + notch) * stretch * zoom * seen,
    stretch,
    zoom: zoom * seen,
    fold,
    edges: around,
  }
}

export const sameScreen = (a: Screen | undefined, b: Screen): boolean =>
  a === b ||
  (a !== undefined &&
    a.scale === b.scale &&
    a.width === b.width &&
    a.height === b.height &&
    a.panel === b.panel &&
    a.ratio === b.ratio &&
    a.zoom === b.zoom &&
    a.seen === b.seen &&
    a.finger === b.finger &&
    a.fingers === b.fingers &&
    a.full === b.full &&
    a.talks === b.talks &&
    a.fold === b.fold &&
    a.stretch === b.stretch &&
    a.across === b.across &&
    a.above === b.above &&
    a.below === b.below &&
    a.edges.left === b.edges.left &&
    a.edges.top === b.edges.top &&
    a.edges.right === b.edges.right &&
    a.edges.bottom === b.edges.bottom)

/** The same window for what is drawn larger than the world. It has fewer units. */
export function enlarged(screen: Screen, zoom = screen.zoom): Screen {
  if (zoom === 1) return screen
  const { width, height, scale, panel, edges } = screen
  const less = screen.zoom / zoom
  return {
    ...screen,
    width: units(width / zoom),
    height: units(height / zoom),
    scale: scale * zoom,
    panel: panel / zoom,
    edges: {
      left: Math.ceil(edges.left * less),
      top: Math.ceil(edges.top * less),
      right: Math.ceil(edges.right * less),
      bottom: Math.ceil(edges.bottom * less),
    },
    zoom: 1,
    seen: 1,
  }
}

/**
 * The screen for the control panel, for one from `enlarged`. In the original everything on it gets as much
 * wider as the screen is, and its height follows the height. So its units are not square.
 */
export function panelOf(screen: Screen): Screen {
  const { stretch, width, panel, edges } = screen
  if (stretch === 1) return screen
  return {
    ...screen,
    width: units(width / stretch),
    panel: units(panel / stretch),
    edges: { ...edges, left: Math.ceil(edges.left / stretch) },
    across: stretch,
  }
}

/** The first whole unit beside the control panel. A wide panel can end within it, and lies over it. */
export const besidePanel = ({ panel, stretch }: Screen): number =>
  stretch === 1 ? Math.ceil(units(panel)) : Math.floor(units(panel))

/** The interface's own size, and for fingers larger, if the window is not too narrow for all 640 units. */
export function widened(screen: Screen): Screen {
  const { scale, ratio, fingers, width, seen } = screen
  const unit = (scale * seen) / ratio
  const more = fingers && unit < LOW ? Math.min(FINGER / unit, width / seen / WIDTH) : 1
  return enlarged(screen, seen * more)
}

/**
 * The window for a page: a menu, the encyclopaedia, the statistics. If a finger is too large for it, the
 * page is larger than the window and moves under the finger. `above`: so many of its units are above
 * the window. While a name is typed on the glass, the keyboard covers the lower part of the window, and
 * the page can move up as far as it likes.
 */
export function pageOf(screen: Screen, above = 0, types = false): Screen {
  const page = widened(screen)
  // Whole ones, or the last arrow would stay
  const most = Math.max(Math.ceil(HEIGHT - page.height), 0)
  if (!most && !types) return page
  const hidden = Math.min(Math.max(Math.round(above), 0), types ? HEIGHT : most)
  return {
    ...page,
    height: Math.max(page.height, HEIGHT),
    above: hidden,
    below: Math.max(most - hidden, 0),
  }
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
