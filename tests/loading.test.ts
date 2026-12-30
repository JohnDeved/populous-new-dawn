// Needs `python engine/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { CREDITS, MENUS, SET_UP } from '../bridge/situation.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import { createInterface } from '../app/interface/interface.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { loading } from '../app/interface/result/loading.ts'
import type { Card, Moment, Picture } from '../app/parts.ts'
import { screenOf } from '../app/screen.ts'
import { loadingPicture } from '../tools/loading-picture.ts'
import { begin } from './first.ts'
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

test('no reward stands still over the picture while files load', { skip }, async () => {
  const [files, game] = [packedFiles(), await begin()]
  await files.load('core', 'menu', 'mission 1')
  pretendPage()
  const interfaces = createInterface(game, files, {} as Picture)
  await interfaces.mission!()
  // Or the browser would have to paint the pointer
  interfaces.guide({ x: 300, y: 200 })
  let flies = 0
  const card = {
    sheet() {},
    picture: () => flies++,
    turned: () => flies++,
    triangle: () => flies++,
  }
  /** How much flies in a picture just after a tick that came early. */
  const shown = (loads: boolean) => {
    flies = 0
    const moment = { dt: 0, tickPart: -0.5, turnPart: 0.5, screen, loads, camera: {} }
    interfaces.over(card as unknown as Card, moment as Moment)
    return flies
  }
  shown(false)
  const { engine } = game
  const reward = game.view('object', engine.allocate(game.sizeOf('object')))
  engine.guarded(() => engine.call('start_reward_flight', reward.address))
  for (let i = 0; i < 10; i++) {
    game.tick()
    interfaces.tick!({ turn: false })
  }
  assert.ok(shown(false) > 0)
  assert.equal(shown(true), 0)
})

test('the picture in index.html has the logo and the words', { skip }, async () => {
  const { width, height, data } = readPng(await loadingPicture())
  assert.deepEqual([width, height], [640, 480])
  const whiteIn = (from: number, to: number) =>
    data.subarray(3 * width * from, 3 * width * to).filter(value => value === 255).length
  assert.ok(whiteIn(133, 155) > 300, 'the words')
  assert.ok(whiteIn(159, 320) > 9000, 'the logo')
})
