// The worlds of the expansion and the missions of the demo: their list, their messages, and the way back.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { offerLevels } from '../bridge/levels.ts'
import { GAME_MENU, LEVELS, MAIN_MENU, MENUS } from '../bridge/situation.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
const files = packedFiles()
const [LAVA_FLOW, HUMAN_SHIELD] = [56, 57]
/** Rows of the menu over the game. */
const [LOAD, SAVE, RESTART] = [2, 3, 5]
const HIDDEN = 2

async function offered(...packs: string[]): Promise<Game> {
  await files.load('core', 'menu', ...packs)
  const game = new Game(readProgram(), {
    readFile: files.read,
    complain(error) {
      throw error
    },
  })
  offerLevels(game)
  game.boot()
  return game
}
const inMenus = (game: Game) => {
  game.engine.call('set_interface_state', MENUS, MENUS, 1, 0)
  game.globals.startup_page_seen = 1
  game.tick()
}
/** The texts of the messages at the edge of the screen. */
const said = (game: Game) =>
  game
    .list('messages', 'message', 20)
    .filter(({ kind, text }) => kind && text)
    .map(({ text }) => game.text(text))

test('a row of the main menu opens the list with all worlds and the demo', { skip }, async () => {
  const game = await offered()
  inMenus(game)
  const { rows, row_count: count } = game.list('menus', 'menu')[MAIN_MENU]!
  assert.equal(count, 12)

  const places = Array.from({ length: count }, (_, i) => {
    const item = game.view('menu_row', rows + i * game.sizeOf('menu_row')).item
    const { text, y } = game.view('menu_item', item)
    return [text, y] as const
  }).slice(1, 11)
  assert.deepEqual(
    places.map(([text]) => game.text(text)),
    [
      'New Game',
      'Single Level',
      'Tutorial',
      'Load Game',
      'Multiplayer',
      'Options',
      'Rolling Demo',
      'Credits',
      'Coming Soon',
      'Quit',
    ]
  )
  for (let i = 1; i < places.length; i++) assert.equal(places[i]![1] - places[i - 1]![1], 0x1000)

  game.engine.call('open_menu', LEVELS)
  game.tick()
  const titles = Array.from({ length: game.globals.levels_found }, (_, i) =>
    game.engine.borrow(512, at => {
      game.engine.call('level_title', at, i, 0)
      return game.words(at)
    })
  )
  assert.equal(titles.length, 15)
  assert.equal(titles[0], '01 : Aftermath')
  assert.equal(titles[11], '12 : Natural Disaster')
  assert.equal(titles[12], 'Demo 1 : The Journey Begins')
  // It begins with the first one, and not with one of the campaign
  assert.equal(game.levelTitle(game.globals.level_number), '01 : Aftermath')
  assert.equal(game.levelTitle(1), '01 : The Journey Begins')
})

test(
  'a world has its own scripts and messages, and all rows of the menu over it',
  { skip },
  async () => {
    // Mission 11 has scripts with the same numbers
    const game = await offered(`mission ${HUMAN_SHIELD}`, `mission ${LAVA_FLOW}`)
    inMenus(game)
    game.start(HUMAN_SHIELD, 'single')
    for (let i = 0; i < 30; i++) game.turn()
    assert.match(said(game)[0]!, /^The Dakini and the Chumara have long been allied/)
    assert.equal(game.levelTitle(HUMAN_SHIELD), '05 : Human Shield')
    game.engine.call('open_menu', GAME_MENU)
    const { rows } = game.list('menus', 'menu')[GAME_MENU]!
    for (const row of [LOAD, SAVE, RESTART]) {
      const { item } = game.view('menu_row', rows + row * game.sizeOf('menu_row'))
      assert.equal(game.view('menu_item', item).flags & HIDDEN, 0)
    }
    assert.equal(game.globals.level_number, HUMAN_SHIELD)

    game.start(LAVA_FLOW, 'single')
    for (let i = 0; i < 30; i++) game.turn()
    assert.match(said(game)[0]!, /^The totems on this land/)
    // Afterwards the list comes again, with the same one chosen
    inMenus(game)
    assert.deepEqual([game.globals.menu, game.globals.level_number], [LEVELS, LAVA_FLOW])
    // But after the credits or a demo the main menu
    inMenus(game)
    assert.equal(game.globals.menu, MAIN_MENU)
  }
)
