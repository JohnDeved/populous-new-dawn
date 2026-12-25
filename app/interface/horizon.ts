import type { Game } from '../../game/game.ts'
import type { Camera, Picture } from '../parts.ts'

/** Units of a cell, and around the world. */
const [CELL, WORLD] = [512, 65536]
/** From the point the camera looks at back to the eye, see app/picture/view.ts. */
const EYE = 13000
/** Height of the water as it is drawn, in the middle of its waves. The map has 0 there. */
const WAVES = 32
/** More rows of cells than there are before the farthest panel. */
const ROWS = 80

/** What it needs of the `View` of element.tsx. */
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
  place: { x: number; y: number },
  aside: number
): number {
  const angle = (camera.angle * Math.PI) / 1024
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  const eye = EYE / Math.cos((camera.pitch * Math.PI) / 1024)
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
    const height = game.rules.call('calc_point_height', x & 0xffff, y & 0xffff)
    const at = project(x, y, Math.max(height, WAVES))
    // Land behind the horizon can lie as low, but from there it rises
    if (!at || (at.y > screen.height && at.y > last)) break
    last = at.y
    top = Math.min(top, last)
  }
  return top
}

/** The short way around the world. */
const short = (way: number) => way - WORLD * Math.round(way / WORLD)
