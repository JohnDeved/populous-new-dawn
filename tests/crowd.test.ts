// Thousands of people: more than the original has room for. Needs the built engine and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crowd, Hand } from '../app/developer/crowd.ts'
import { checksum } from '../app/developer/recording.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Copy } from '../bridge/copy.ts'
import { Game } from '../bridge/game.ts'
import { canSave } from '../bridge/save.ts'
import { BOX_OPEN } from '../bridge/situation.ts'
import { createPlayer } from './original/player.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
const files = packedFiles()
/** Commands of the engine: select all, send the selected. The order to go somewhere. */
const [SELECT, ORDER, GO] = [0x48, 0x57, 3]
const [MISSION, MANY, PERSON, CELL] = [5, 5000, 1, 512]
/** Of 800 orders so many are left when people have given themselves as many as they may. */
const LEFT = 100

const newGame = async () => {
  await files.load('core', `mission ${MISSION}`)
  const game = new Game(readProgram(), {
    readFile: files.read,
    complain: error => {
      throw error
    },
  })
  game.boot()
  return game
}
const fill = (game: Game, many: number) => {
  const { player } = game
  return crowd(new Hand(game), many, player.camera_x / CELL, player.camera_y / CELL)
}
const people = (game: Game) => {
  let count = 0
  game.each(() => void count++, PERSON)
  return count
}
/** With 200 people the original has something to say, and waits. */
const answer = (game: Game) => () => {
  if (game.globals.message_box_state === BOX_OPEN) game.pressBoxButton(0)
}
const play = (game: Game, turns: number, controls = answer(game)) => {
  for (let i = 0; i < turns; i++) game.tick({ turn: true, controls })
}

test('a crowd has room, and the player can still send people', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const before = people(game)
  assert.equal(fill(game, MANY), MANY)
  assert.equal(people(game), before + MANY)
  assert.equal(canSave(game), false)

  play(game, 40)
  const { state, player } = game
  assert.ok(state.order_count > 600 && state.order_count <= 800 - LEFT)
  // Both tribes have about half of them, and some have fallen
  assert.ok(player.people_count > MANY / 4)

  // An order counts one turn later
  game.order(SELECT, 0, 0)
  play(game, 2)
  const chosen = player.selected_count
  assert.ok(chosen > MANY / 4, `${chosen} chosen`)
  const { x, y } = game.view('object', player.shaman)
  game.order(ORDER, GO, (((y >> 9) << 9) | ((x >> 9) << 1)) & 0xffff)
  play(game, 2)
  let most = 0
  for (let i = 1; i < 800; i++)
    most = Math.max(most, game.view('order', state.orders + i * game.sizeOf('order')).references)
  assert.ok(most > chosen / 2, `one order for ${most} of ${chosen}`)
})

test('a full crowd makes nobody more, and goes on', { skip }, async () => {
  const game = await newGame()
  game.crowd = true
  game.start(MISSION, 'single')
  const made = fill(game, Infinity)
  assert.ok(made > 6000 && made < game.objects, `${made} made`)
  play(game, 100, createPlayer(game, 1))
  assert.ok(people(game) > 3000)
})

test('nothing of a crowd is left in the next mission', { skip }, async () => {
  const sums = []
  for (const first of [true, false]) {
    const game = await newGame()
    // The engine takes some of its own memory over into the next mission, after every battle
    const before = new Copy(game)
    before.take()
    game.crowd = first
    game.start(MISSION, 'single')
    if (first) fill(game, MANY)
    play(game, 20)
    before.put()
    game.milliseconds = 0
    game.crowd = false
    game.start(MISSION, 'single')
    play(game, 100)
    assert.ok(people(game) < 200)
    assert.equal(canSave(game), true)
    sums.push(checksum(game))
  }
  assert.equal(sums[0], sums[1])
})
