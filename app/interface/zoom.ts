/** For elements that are larger than the world, on small windows: see `screenOf` in app/screen.ts. */
import type { Game } from '../../game/game.ts'
import type { Card, Screen } from '../parts.ts'
import { enlarged, PANEL } from '../screen.ts'
import type { View } from './element.tsx'
import { screenOfBox } from './messages/box.ts'

/** On a large window all three are the same. */
export interface Screens {
  /** For what covers the whole window, and what belongs to the world. The panel is the original's. */
  plain: Screen
  /** For what a mission shows over the world. */
  large: Screen
  /** For the message box, which may have less room. */
  box: Screen
}

export function screensOf(game: Game, screen: Screen): Screens {
  if (screen.zoom === 1 && screen.panel <= PANEL)
    return { plain: screen, large: screen, box: screen }
  const plain = { ...screen, panel: Math.min(screen.panel, PANEL) }
  return { plain, large: enlarged(screen), box: screenOfBox(game, screen) }
}

/** A place of the window on one of its screens. */
export function placeOn({ plain }: Screens, on: Screen, x: number, y: number) {
  const less = plain.scale / on.scale
  return { x: x * less, y: y * less }
}

/** The same picture in the units of another screen. */
export function viewOn(view: View, screen: Screen): View {
  const zoom = screen.scale / view.screen.scale
  if (zoom === 1) return view
  const { pointer, drag, project, drawOver } = view
  const less = (point: View['pointer']) => point && { x: point.x / zoom, y: point.y / zoom }
  return {
    ...view,
    screen,
    pointer: less(pointer),
    drag: less(drag),
    project(...given) {
      const found = project(...given)
      if (!found) return undefined
      found.x /= zoom
      found.y /= zoom
      return found
    },
    drawOver: (target, draw) =>
      drawOver(target, (card, moment) => draw(new LargeCard(card, zoom), moment)),
  }
}

class LargeCard implements Card {
  private readonly card: Card
  private readonly zoom: number
  private readonly corners = new Float64Array(12)

  constructor(card: Card, zoom: number) {
    this.card = card
    this.zoom = zoom
  }

  picture(...given: Parameters<Card['picture']>): void {
    const [number, x, y, width, height, ...more] = given
    const { card, zoom } = this
    card.picture(number, x * zoom, y * zoom, width * zoom, height * zoom, ...more)
  }

  turned(...given: Parameters<Card['turned']>): void {
    const [number, part, x, y, width, height, ...more] = given
    const { card, zoom } = this
    card.turned(number, part, x * zoom, y * zoom, width * zoom, height * zoom, ...more)
  }

  triangle(corners: ArrayLike<number>, tile: number, light: number, opacity: number): void {
    for (let i = 0; i < 12; i++) this.corners[i] = corners[i]! * (i % 4 < 2 ? this.zoom : 1)
    this.card.triangle(this.corners, tile, light, opacity)
  }
}

/** Directions in which `nearestPlace` looks. */
const AROUND = Array.from({ length: 12 }, (_, i) => [
  Math.cos((i * Math.PI) / 6),
  Math.sin((i * Math.PI) / 6),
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
