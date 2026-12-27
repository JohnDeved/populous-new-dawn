// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { CREDITS, MENUS } from '../game/situation.ts'
import { createFiles } from '../app/files/files.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { loading } from '../app/interface/result/loading.ts'
import { screenOf } from '../app/screen.ts'

const skip = !isBuilt() || !isPacked()
const screen = screenOf({ width: 640, height: 480, ratio: 1 })
const [ESC, SET_UP] = [1, 1]

test('after the credits it is only black, after a mission the logo shows', { skip }, async () => {
  const files = createFiles(async name => new Response(readPack(name)))
  await files.load('core', 'menu', 'mission 1')
  const game = new Game(readProgram(), { readFile: files.read })
  readPicturesFrom(files.read)
  const { globals, rules } = game
  const shown = () => loading(game, screen).length
  game.boot()
  rules.call('set_interface_state', CREDITS, CREDITS, SET_UP, 0)
  assert.equal(shown(), 1)
  for (let i = 0; i < 100; i++) game.tick()
  game.tick({ controls: () => game.key(ESC, true) })
  while (!game.begins) game.tick()
  assert.equal(globals.interface_state, MENUS)
  // This is not the first menu
  globals.menus_to_set_up = 0
  assert.equal(shown(), 1)

  game.start(1, 'single')
  for (let i = 0; i < 100; i++) game.tick({ turn: true })
  rules.call('set_interface_state_2_3', MENUS)
  game.leave()
  assert.equal(globals.interface_state, MENUS)
  assert.equal(shown(), 4)

  // Also if a saved game has set the clock back to the credits
  game.milliseconds = globals.credits_time
  assert.equal(shown(), 4)
})
