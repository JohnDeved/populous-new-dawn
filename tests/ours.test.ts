// What we have added to the engine's own menus. The original does none of it. The list of saved games is in
// saves.test.ts. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { greyOut } from '../app/flow.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { MOUSE } from '../bridge/input.ts'
import { CLOSING_IN, MENUS, RUNS, STAR_MAP } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()

async function begin(...packs: string[]) {
  const files = packedFiles()
  const game = new Game(readProgram(), { readFile: files.read })
  await files.load('core', ...packs)
  game.boot()
  return game
}

test('the cursor keys go past the grey row of a menu', { skip }, async () => {
  const game = await begin('menu')
  const { engine, globals } = game
  const [MULTIPLAYER, MATCHUP, BACK] = [4, 4, 5]
  const [DOWN, UP] = [0x50, 0x48]
  engine.call('set_interface_state_2_3', MENUS)
  engine.call('open_menu', MULTIPLAYER)
  const press = (key: number) => {
    engine.call('menu_key', key, 1)
    return game.list('menus', 'menu')[globals.menu]!.chosen
  }
  game.list('menus', 'menu')[MULTIPLAYER]!.chosen = BACK
  assert.equal(press(UP), MATCHUP, 'as in the original')
  greyOut(game)
  assert.deepEqual([press(DOWN), press(UP), press(DOWN)], [BACK, BACK, BACK])
})

test(
  'a click on the star map counts at once, also where the pointer has only just come',
  { skip },
  async () => {
    const game = await begin('menu', 'star map', 'levels')
    const { engine, globals } = game
    engine.call('start_campaign')
    engine.call('set_interface_state_3_1')
    const tick = (x: number, y: number, clicks = false) => {
      game.point({ screen: { x, y } })
      game.tick({ controls: () => void (clicks && game.mouse(MOUSE.left, true)) })
    }
    for (let i = 0; i < 40; i++) tick(300, 300)
    assert.deepEqual([globals.interface_state, globals.interface_state_3], [STAR_MAP, RUNS])
    assert.ok(!globals.start_button_pointed && !(globals.star_map_flags & CLOSING_IN))
    tick(585, 440, true)
    assert.ok(globals.star_map_flags & CLOSING_IN)
  }
)

test(
  'the history of the encyclopaedia has room for the topic that is written behind its end',
  { skip },
  async () => {
    const { engine, view } = await begin()
    engine.call('init_help_history')
    const { topics, room } = view('help_history', engine.address('help_history'))
    assert.equal(room, 64)
    assert.ok(engine.allocate(4) >= topics + 4 * (room + 1))
  }
)
