/**
 * Where the control panel stands on our screen. The original has it in one piece in the corner. Ours
 * leaves room for a notch, and in a low window its lower part stands beside the upper one.
 */
import type { Screen } from '../../parts.ts'
import { HEIGHT, PANEL, panelOf } from '../../screen.ts'
import type { Item } from '../items.ts'

type Place = { x: number; y: number }

/** From a row of the original's panel to its place on our screen. */
export function movedBy({ edges, fold }: Screen, y: number): Place {
  const beside = fold > 0 && y >= fold
  return { x: edges.left + (beside ? PANEL : 0), y: edges.top - (beside ? fold : 0) }
}

/** A place of the original's panel on the screen of what lies beside it or flies to it, see `panelOf`. */
export function besideAt(screen: Screen, x: number, y: number): Place {
  const own = panelOf(screen)
  const by = movedBy(own, y)
  return { x: (x + by.x) * own.across, y: y + by.y }
}

const isMoved = ({ edges, fold }: Screen) => fold > 0 || edges.left > 0 || edges.top > 0

/** Items of the panel at their place on our screen. */
export function moved(screen: Screen, items: Item[]): Item[] {
  if (!isMoved(screen)) return items
  return items.map(item => {
    if (item.kind === 'triangles') {
      const by = movedBy(screen, 0)
      return { ...item, points: item.points.map(([x, y]) => [x! + by.x, y! + by.y]) }
    }
    const by = movedBy(screen, item.y)
    return { ...item, x: item.x + by.x, y: item.y + by.y }
  })
}

/** On the background, where no button is. */
const NO_BUTTON = { x: 1, y: HEIGHT - 2 }

/**
 * The other way around: the place in the original for one on our screen, or nothing beside the panel.
 * `beyond`: a drag that began on the map goes on beside it.
 */
export function inPanel(screen: Screen, x: number, y: number, beyond = false): Place | undefined {
  const { edges, fold, panel } = screen
  const [right, down] = [x - edges.left, y - edges.top]
  if (beyond) return { x: right, y: down }
  if (x >= panel) return undefined
  const second = fold > 0 && right >= PANEL
  const place = second ? { x: right - PANEL, y: down + fold } : { x: right, y: down }
  // The background goes on where the original's screen ends, and there are no buttons
  const isOutside = right < 0 || down < 0 || place.y >= HEIGHT || (fold && !second && down >= fold)
  return isOutside ? NO_BUTTON : place
}
