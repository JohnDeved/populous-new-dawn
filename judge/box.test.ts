// A click on the message box at any size of the window. Needs `python original/build.py wasm` and
// the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { MOUSE } from '../game/input.ts'
import { createFiles } from '../app/files/files.ts'
import { screenOf } from '../app/screen.ts'
import type { Box } from '../app/interface/items.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { messageBox, OPEN, placeButtons } from '../app/interface/messages/box.ts'
import { nameAt, placeInRules } from '../app/interface/messages/messages.ts'

const skip = !isBuilt() || !isPacked()

/** A mission whose first message box has just opened. */
async function openedBox(mission: number): Promise<Game> {
  const files = createFiles(async name => new Response(readPack(name)))
  readPicturesFrom(files.read)
  await files.load('core', `mission ${mission}`)
  const game = new Game(readProgram(), { readFile: files.read })
  game.answers.lay_out_message_box = () => placeButtons(game)
  game.boot()
  game.start(mission, 'single')
  for (let tick = 0; game.globals.message_box_state !== OPEN; tick++) {
    assert.ok(tick < 4000, 'no message box')
    game.tick({ turn: tick % 3 === 0 })
  }
  return game
}

const WINDOWS = [
  [640, 480],
  [1280, 720],
  [3440, 1440],
  [720, 1100],
] as const

for (const mission of [5, 12]) {
  test(`mission ${mission} goes on after a click on the button of its box`, { skip }, async () => {
    const game = await openedBox(mission)
    const opened = game.rules.bytes.slice()
    const { turn } = game.state
    for (const [width, height] of WINDOWS) {
      game.rules.bytes.set(opened)
      const screen = screenOf({ width, height, ratio: 1 })
      const click = (x: number, y: number) => {
        game.point({ screen: { x, y }, ...placeInRules(game, screen, x, y) })
        for (const down of [true, false])
          game.tick({ controls: () => game.mouse(MOUSE.left, down) })
      }
      const button = messageBox(game, screen).find(({ kind }) => kind === 'window') as Box
      const [x, y] = [button.x + button.width / 2, button.y + button.height / 2]
      assert.equal(nameAt(game, screen, x, y), 'messageBox')
      // Beside the button, and where it stands on the original's screen
      click(x - button.width, y)
      if (width / height > 1.5) click(230, y)
      assert.equal(game.globals.message_box_state, OPEN)
      click(x, y)
      for (let tick = 0; tick < 40; tick++) game.tick({ turn: tick % 3 === 0 })
      assert.equal(game.globals.message_box_state, 0)
      assert.ok(game.state.turn > turn)
    }
  })
}
