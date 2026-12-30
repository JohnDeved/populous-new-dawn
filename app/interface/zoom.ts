/** For elements that are larger than the world, on small windows: see `screenOf` in app/screen.ts. */
import type { Game } from '../../bridge/game.ts'
import { inMission } from '../../bridge/situation.ts'
import type { Card, Moment, Screen } from '../parts.ts'
import { enlarged, pageOf, PANEL, sameScreen, widened } from '../screen.ts'
import type { View } from './element.ts'
import { screenOfBox } from './messages/box.ts'

/** All five are the same on a large window that shows as much of the world as the original. */
export interface Screens {
  /** The world's. */
  plain: Screen
  /** The interface's own size: for the pointer, and what covers the whole window. */
  own: Screen
  /** For what a mission shows over the world, for the panel of the star map, and for our buttons. */
  large: Screen
  /** For the message box, which may have less room. */
  box: Screen
  /** For what is a page, see `pageOf`. */
  page: Screen
}

/** `above`: a page is open, and so many of its rows are above the window. `types`: see `pageOf`. */
export function screensOf(game: Game, screen: Screen, above?: number, types = false): Screens {
  const page = above === undefined ? screen : pageOf(screen, above, types)
  if (page === screen && screen.zoom === 1 && screen.panel <= PANEL)
    return { plain: screen, own: screen, large: screen, box: screen, page }
  const { seen } = screen
  const plain = { ...screen, panel: Math.min(screen.panel, PANEL * seen) }
  const over = inMission(game) ? enlarged(screen) : widened(screen)
  const large = { ...over, above: page.above, below: page.below }
  return {
    plain,
    own: enlarged(plain, seen),
    large,
    box: screenOfBox(game, screen),
    // It lies over the panel, and stands where it stands beside the original's
    page: { ...page, panel: Math.min(screen.panel, PANEL) },
  }
}

/** What is as before stays the same object, or every element would be laid out anew in every tick. */
export function keepSame(before: Screens | undefined, now: Screens): Screens {
  if (!before) return now
  const same = (kind: keyof Screens) =>
    sameScreen(before[kind], now[kind]) ? before[kind] : now[kind]
  return {
    plain: same('plain'),
    own: same('own'),
    large: same('large'),
    box: same('box'),
    page: same('page'),
  }
}

/** A place of the window on one of its screens. */
export function placeOn({ plain }: Screens, on: Screen, x: number, y: number) {
  const less = plain.scale / on.scale
  return { x: x * less, y: y * less }
}

/** The same picture in the units of another screen. One serves all pictures. */
export class ScreenView implements View {
  game!: Game
  screen!: Screen
  moment!: Moment
  pointer: View['pointer']
  drag: View['drag']
  private view!: View
  private zoom = 1
  private readonly points = { pointer: { x: 0, y: 0 }, drag: { x: 0, y: 0 } }

  of(view: View, screen: Screen): View {
    const zoom = screen.scale / view.screen.scale
    if (zoom === 1) return view
    const { game, moment } = view
    this.view = view
    this.screen = screen
    this.zoom = zoom
    this.game = game
    this.moment = moment
    this.pointer = this.point('pointer')
    this.drag = this.point('drag')
    return this
  }

  private point(which: 'pointer' | 'drag'): View['pointer'] {
    const from = this.view[which]
    if (!from) return undefined
    const point = this.points[which]
    point.x = from.x / this.zoom
    point.y = from.y / this.zoom
    return point
  }

  readonly project: View['project'] = (x, y, height, given) => {
    const found = this.view.project(x, y, height, given)
    if (!found) return undefined
    found.x /= this.zoom
    found.y /= this.zoom
    return found
  }
}

/** Draws in the units of a larger screen. One serves all pictures. */
export class LargeCard implements Card {
  private card!: Card
  private zoom = 1
  private readonly corners = new Float64Array(12)

  on(card: Card, zoom: number): Card {
    this.card = card
    this.zoom = zoom
    return this
  }

  /** Its places are pixels. */
  sheet: Card['sheet'] = (sheet, x, y, width, height, left, right) =>
    this.card.sheet(sheet, x, y, width, height, left, right)

  picture: Card['picture'] = (number, x, y, width, height, opacity, tint) => {
    const { card, zoom } = this
    card.picture(number, x * zoom, y * zoom, width * zoom, height * zoom, opacity, tint)
  }

  turned: Card['turned'] = (number, x, y, width, height, angle, opacity) => {
    const { card, zoom } = this
    card.turned(number, x * zoom, y * zoom, width * zoom, height * zoom, angle, opacity)
  }

  triangle(corners: ArrayLike<number>, tile: number, light: number, opacity: number): void {
    for (let i = 0; i < 12; i++) this.corners[i] = corners[i]! * (i % 4 < 2 ? this.zoom : 1)
    this.card.triangle(this.corners, tile, light, opacity)
  }
}

/** Directions in which `nearestPlace` looks. */
const AROUND = Array.from({ length: 16 }, (_, i) => [
  Math.cos((i * Math.PI) / 8),
  Math.sin((i * Math.PI) / 8),
]) as [number, number][]
const RINGS = 6

/** The place itself if it is right, or the nearest right one around it. */
export function nearestPlace(
  x: number,
  y: number,
  room: number,
  isRight: (x: number, y: number) => boolean
): { x: number; y: number } | undefined {
  if (isRight(x, y)) return { x, y }
  for (let ring = 1; ring <= RINGS; ring++) {
    const away = (room * ring) / RINGS
    for (const [right, down] of AROUND) {
      const place = { x: x + right * away, y: y + down * away }
      if (isRight(place.x, place.y)) return place
    }
  }
  return undefined
}
