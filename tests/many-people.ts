/** A picture with many people, without a graphics card. */
import { Game } from '../bridge/game.ts'
import { readProgram } from '../bridge/built.ts'
import { crowd, Hand } from '../app/developer/crowd.ts'
import { Banks } from '../app/picture/banks.ts'
import { Colours } from '../app/picture/colours.ts'
import { Finished } from '../app/picture/finished.ts'
import { STANDARD } from '../app/picture/looks.ts'
import { Things } from '../app/picture/objects.ts'
import { Sorted } from '../app/picture/sorted.ts'
import type { Painted } from '../app/picture/sprites.ts'
import type { Stage } from '../app/picture/stage.ts'
import { View } from '../app/picture/view.ts'
import { packedFiles } from './packs.ts'

const device = { createTexture: () => ({ destroy() {} }), queue: { writeTexture() {} } }

/** So many more people in mission 5. `create` makes what is needed to list them, each time with a list of its own. */
export async function manyPeople(isLit: boolean, many: number) {
  const files = packedFiles()
  await files.load('core', 'mission 5')
  const game = new Game(readProgram(), { readFile: files.read })
  game.crowd = true
  game.boot()
  game.start(5, 'single')
  for (let i = 0; i < 20; i++) game.turn()
  const { player } = game
  crowd(new Hand(game), many, player.camera_x / 512, player.camera_y / 512)
  for (let i = 0; i < 5; i++) game.turn()

  const colours = new Colours(game, files)
  colours.mission()
  const banks = new Banks(game, files, colours)
  banks.load()
  const things = new Things(game)
  things.mission()
  const view = new View(false)
  view.isRound = isLit
  const create = () => {
    const sorted = new Sorted(banks)
    sorted.lit = isLit
    sorted.finished = new Finished({ backend: { device } } as never, banks)
    const hd = { lamps: { add() {} }, digs: { hides: () => false } } as unknown as Stage['hd']
    const looks = { ...STANDARD, byDistance: isLit }
    const stage: Painted = {
      game,
      banks,
      things,
      view,
      looks,
      sorted,
      exact: false,
      hd: isLit ? hd : undefined,
    }
    return stage
  }
  return { game, things, view, create }
}
