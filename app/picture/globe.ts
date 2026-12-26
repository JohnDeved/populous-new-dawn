import type { Game } from '../../game/game.ts'
import type { Part } from '../parts.ts'
import { Flat } from './flat.ts'
import { GlobeLand } from './globe-land.ts'
import { Marks } from './marks.ts'
import { SmallLand } from './small.ts'
import { ON_GLOBE, PASS, type Stage } from './stage.ts'
import { Stars } from './stars.ts'

/** Size of a cell when the globe lies flat: on the way out, and on the way to the ground. */
const [OUT, BACK] = [21, 18]
/** `globe_flat_goal` on the way to the ground. */
const FLAT = 0x100

export const flatCell = ({ globals }: Game): number =>
  globals.globe_flat_goal === FLAT ? BACK : OUT

/** The world view: stars, the land on a disc, and marks for everything on it. */
export function globe(stage: Stage): Part {
  const { game, scene, banks, disc, exact, colours, ground } = stage
  const tiles = new SmallLand()
  const stars = new Stars(game, new Flat(banks, exact), exact)
  const land = new GlobeLand(tiles.picture, exact)
  const over = new Flat(banks, exact)
  const marks = new Marks(stage, over)
  ;[stars.flat.mesh, land.mesh, over.mesh].forEach((mesh, i) => {
    mesh.layers.set(ON_GLOBE)
    mesh.renderOrder = PASS.over + i / 4
    scene.add(mesh)
  })
  /** The land may have changed since it was painted. */
  let old = true
  const paint = () => {
    old = false
    tiles.look(game, ground)
    tiles.update()
  }
  return {
    mission() {
      tiles.load(colours)
      paint()
      stars.mission()
      marks.mission()
    },
    turn: () => void (old = true),
    draw(moment) {
      const { camera, screen } = moment
      if (!camera.globe) return
      if (old) paint()
      disc.look(moment, flatCell(game))
      land.look(disc, screen)
      stars.draw(moment)
      over.clear()
      marks.draw(moment)
      over.show(screen.width, screen.height)
    },
  }
}
