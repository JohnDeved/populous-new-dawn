import { floor, texture } from 'three/tsl'
import type { Game } from '../../bridge/game.ts'
import type { Moment } from '../parts.ts'
import { enlarged } from '../screen.ts'
import { crisp, Slope } from './crisp.ts'
import { Flat } from './flat.ts'
import { GlobeLand, smooth } from './globe-land.ts'
import { BIT, has, MAP } from './ground.ts'
import { Marks } from './marks.ts'
import { SmallLand, TEXELS } from './small.ts'
import { type Layer, ON_GLOBE, PASS, type Stage } from './stage.ts'
import { Stars } from './stars.ts'

/** Size of a cell when the globe lies flat: on the way out, and on the way to the ground. */
const [OUT, BACK] = [21, 18]
/** `globe_flat_goal` on the way to the ground. */
const FLAT = 0x100

export const flatCell = ({ globals }: Game): number =>
  globals.globe_flat_goal === FLAT ? BACK : OUT

/** The world view: stars, the land on a disc, and marks for everything on it. */
export function globe(stage: Stage): Layer {
  const { game, scene, banks, disc, exact, colours, ground, looks, relief } = stage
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
  /** With a screen of its own. */
  const own = {} as Moment
  const paint = () => {
    old = false
    tiles.look(game, ground)
    tiles.update()
  }
  /** The same choice as for the ground, but clean squares stay as large as they are there. */
  function restyle() {
    if (exact) return
    const size = MAP * TEXELS
    if (looks.landPixels) {
      land.restyle(cell => {
        const slope = new Slope(cell.div(MAP))
        const at = crisp(cell.mul(TEXELS)).div(size)
        return texture(tiles.withCopies(), at).grad(slope.across, slope.down).rgb
      })
    } else if (looks.land === 'ultra' && relief.ready) {
      land.restyle(cell => {
        const sea = has(ground.cell(floor(cell)).x, BIT.sea).greaterThan(0.5)
        return relief.colour(cell, sea, false)
      })
    } else land.restyle(cell => smooth(tiles.picture, cell.mul(TEXELS)))
  }
  return {
    restyle,
    mission() {
      tiles.load(colours)
      paint()
      stars.mission()
      marks.mission()
    },
    turn: () => void (old = true),
    draw(moment) {
      const { camera } = moment
      if (!camera.globe) return
      if (old) paint()
      // The globe is always as large as it can be. Only its flat map becomes as small as the ground
      const { seen } = moment.screen
      const screen = enlarged(moment.screen, seen)
      Object.assign(own, moment).screen = screen
      disc.look(own, flatCell(game) / seen)
      land.look(disc, screen)
      stars.draw(own)
      over.clear()
      marks.draw(own)
      over.show(screen.width, screen.height)
    },
  }
}
