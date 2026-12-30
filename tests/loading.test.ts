// Needs `python engine/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { CREDITS, MENUS, SET_UP } from '../bridge/situation.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { loading } from '../app/interface/result/loading.ts'
import { screenOf } from '../app/screen.ts'
import { loadingPicture } from '../tools/loading-picture.ts'
import { packedFiles } from './packs.ts'
import { readPng } from './png.ts'

const skip = !isBuilt() || !isPacked()
const screen = screenOf({ width: 640, height: 480, ratio: 1 })
const ESC = 1

test('after the credits it is only black, after a mission the logo shows', { skip }, async () => {
  const files = packedFiles()
  await files.load('core', 'menu', 'mission 1')
  const game = new Game(readProgram(), { readFile: files.read })
  readPicturesFrom(files.read)
  const { globals, engine } = game
  const shown = () => loading(game, screen).length
  game.boot()
  engine.call('set_interface_state', CREDITS, CREDITS, SET_UP, 0)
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
  engine.call('set_interface_state_2_3', MENUS)
  game.leave()
  assert.equal(globals.interface_state, MENUS)
  assert.equal(shown(), 4)

  // Also if a saved game has set the clock back to the credits
  game.milliseconds = globals.credits_time
  assert.equal(shown(), 4)
})

test('the picture in index.html has the logo and the words', { skip }, async () => {
  const { width, height, data } = readPng(await loadingPicture())
  assert.deepEqual([width, height], [640, 480])
  const whiteIn = (from: number, to: number) =>
    data.subarray(3 * width * from, 3 * width * to).filter(value => value === 255).length
  assert.ok(whiteIn(133, 155) > 300, 'the words')
  assert.ok(whiteIn(159, 320) > 9000, 'the logo')
})
