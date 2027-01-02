/** A picture with many people, without a graphics card. */
import { Game, offsets } from '../bridge/game.ts'
import { readProgram } from '../bridge/built.ts'
import { crowd, Hand } from '../app/developer/crowd.ts'
import { Banks } from '../app/picture/banks.ts'
import { Colours } from '../app/picture/colours.ts'
import { Finished } from '../app/picture/finished.ts'
import { STANDARD } from '../app/picture/looks.ts'
import { PERSON, Things } from '../app/picture/objects.ts'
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
  // Some fall, and lie there from then on
  const { life } = offsets(game, 'person')
  game.each(({ id, address }) => {
    if (id % 9 === 0) game.engine.data.setInt16(address + life!, 0, true)
  }, 1)
  for (let i = 0; i < 12; i++) game.turn()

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

/** `object.render_flags` of who flies through the air, `flags3` of who is weak, and `flags4` of who is not seen himself. */
const [IN_FLIGHT, WEAK, UNSEEN] = [0x8000, 0x1000, 0x400000]
/** Some fly after a turn, some are weak, and some are only a shape for a while, as in a battle. */
export function disturb(game: Game, things: Things): void {
  const { render_flags, flags3, flags4 } = offsets(game, 'object')
  const { data } = game.engine
  for (let i = 0; i < things.count; i++) {
    if (things.kind[i] !== PERSON) continue
    const address = things.address[i]!
    const set = (at: number, flag: number, is: boolean) => {
      const now = data.getUint32(at, true)
      data.setUint32(at, is ? now | flag : now & ~flag, true)
    }
    set(address + render_flags!, IN_FLIGHT, (i + game.state.turn) % 7 === 0)
    set(address + flags3!, WEAK, (i + game.state.turn) % 5 === 0)
    set(address + flags4!, UNSEEN, (i + game.state.turn) % 11 === 0)
  }
}
