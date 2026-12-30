/** The first mission, for tests of the controls. Needs the built engine and the packed files. */
import assert from 'node:assert/strict'
import { readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { BOX_OPEN, LOCKED } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'

const ENTER = 0x1c
const MIDDLE = { x: 300, y: 200 }

/** Mission 1, once the player has it and the camera rests. */
export async function begin() {
  const files = packedFiles()
  await files.load('core', 'mission 1')
  const game = new Game(readProgram(), { readFile: files.read })
  game.boot()
  game.start(1, 'single')
  let still = 0
  for (let tick = 0; still < 40; tick++) {
    assert.ok(tick < 4000, 'the input stays locked')
    const { camera_x: x, camera_y: y } = game.player
    game.point({ screen: MIDDLE })
    game.tick({
      turn: tick % 3 === 0,
      controls() {
        if (game.globals.message_box_state !== BOX_OPEN) return
        game.key(ENTER, true)
        game.key(ENTER, false)
      },
    })
    const { camera_x, camera_y } = game.player
    const moves = camera_x !== x || camera_y !== y || game.globals.level_flags_1 & LOCKED
    still = moves ? 0 : still + 1
  }
  return game
}
