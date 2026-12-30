import type { Game } from '../../bridge/game.ts'
import type { Camera, Picture } from '../parts.ts'

/** Units of a cell, and around the world. */
const [CELL, WORLD] = [512, 65536]
/** From the point the camera looks at back to the eye, see app/picture/view.ts. */
const EYE = 13000
/** Height of the water as it is drawn, in the middle of its waves. The map has 0 there. */
const WAVES = 32
/**
 * The original paints a panel as if it hung 1024 nearer, which is four cells (00470050). Land
 * counts 112 nearer (0046e930), and its triangles by their middle, not by their upper edge.
 * So land has to be nearer than the panel by this much to cover it.
 */
const NEARER = 800
/** Place of the last corner of the land in `corners`. */
const LAST_CORNER = 10
/** More rows of cells than there are before the farthest panel. */
const ROWS = 80

/** A point of the map. */
export interface Place {
  x: number
  y: number
  height: number
}

/**
 * Cells from the camera to where the land of the original ends straight ahead: at the last row of its
 * corners, or at the edge of a disc, as in the near and the high view (0046e450, 0046e510).
 */
export function landEnd({ engine, view }: Game): number {
  const {
    bounds_kind: cornered,
    corners,
    draw_diameter: diameter,
  } = view('view_settings', engine.address('current_view'))
  return cornered ? engine.data.getInt16(corners + LAST_CORNER, true) : diameter / 2
}

/** What it needs of the `View` of element.ts. */
interface Seen {
  game: Game
  moment: { camera: Camera }
  screen: { height: number }
  project: Picture['project']
}

/**
 * The upper edge on the screen of the land between a place of the map and the eye. What hangs
 * behind that land is to be seen only above it. `aside` goes to the right, in units of the map.
 */
export function landBefore(
  { game, moment: { camera }, screen, project }: Seen,
  place: Place,
  aside: number
): number {
  const angle = (camera.angle * Math.PI) / 1024
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  const pitch = (camera.pitch * Math.PI) / 1024
  const [down, level] = [Math.sin(pitch), Math.cos(pitch)]
  const eye = EYE / level
  let [x, y] = [place.x + aside * cos, place.y - aside * sin]
  // Straight towards the eye all places are in one column of the screen
  const wayX = short(camera.x - sin * eye - x)
  const wayY = short(camera.y - cos * eye - y)
  const rows = Math.hypot(wayX, wayY) / CELL
  let top = Infinity
  let last = Infinity
  for (let row = 1; row < Math.min(rows, ROWS); row++) {
    x += wayX / rows
    y += wayY / rows
    const height = game.engine.call('calc_point_height', x & 0xffff, y & 0xffff)
    if ((row * CELL * level) / 2 + (place.height - height) * down < NEARER) continue
    const at = project(x, y, Math.max(height, WAVES), found)
    // Land behind the horizon can lie as low, but from there it rises
    if (!at || (at.y > screen.height && at.y > last)) break
    last = at.y
    top = Math.min(top, last)
  }
  return top
}

/** The last place on the screen, to need no new one for each row. */
const found = { x: 0, y: 0 }

/** The short way around the world. */
const short = (way: number) => way - WORLD * Math.round(way / WORLD)
