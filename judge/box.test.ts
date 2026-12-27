// Message box and tabs at any size of the window. Needs `python original/build.py wasm` and
// the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { MOUSE } from '../game/input.ts'
import { BOX_OPEN } from '../game/situation.ts'
import { createFiles } from '../app/files/files.ts'
import { screensOf } from '../app/interface/zoom.ts'
import { screenOf } from '../app/screen.ts'
import type { Box } from '../app/interface/items.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { messageBox, placeButtons } from '../app/interface/messages/box.ts'
import { nameAt, placeInRules } from '../app/interface/messages/messages.ts'
import { messageAt, tabBox } from '../app/interface/messages/tabs.ts'
import type { Screen } from '../app/parts.ts'

const skip = !isBuilt() || !isPacked()

async function started(mission: number): Promise<Game> {
  const files = createFiles(async name => new Response(readPack(name)))
  readPicturesFrom(files.read)
  await files.load('core', `mission ${mission}`)
  const game = new Game(readProgram(), { readFile: files.read })
  game.answers.lay_out_message_box = () => placeButtons(game)
  game.boot()
  game.start(mission, 'single')
  return game
}

/** A mission whose first message box has just opened. */
async function openedBox(mission: number): Promise<Game> {
  const game = await started(mission)
  for (let tick = 0; game.globals.message_box_state !== BOX_OPEN; tick++) {
    assert.ok(tick < 4000, 'no message box')
    game.tick({ turn: tick % 3 === 0 })
  }
  return game
}

/** The tabs from the upper to the lower one. */
function tabsOn(game: Game, screen: Screen): Box[] {
  const all: Box[] = []
  for (let at = game.globals.youngest_message; at;) {
    const message = game.view('message', at)
    all.push(tabBox(screen, message))
    at = message.younger_first_next
  }
  return all
}

const ORIGINAL = screenOf({ width: 640, height: 480, ratio: 1 })
const TALL = screenOf({ width: 720, height: 1100, ratio: 1 })

const WINDOWS = [
  [640, 480],
  [1280, 720],
  [3440, 1440],
  [720, 1100],
  // Phones, where the box is larger than the world
  [757, 248, true],
  [844, 390, true],
  [390, 844, true],
  // Where the player sees more of the world
  [1280, 720, false, 2],
  [844, 390, true, 1.6],
] as const

for (const mission of [5, 12]) {
  test(`mission ${mission} goes on after a click on the button of its box`, { skip }, async () => {
    const game = await openedBox(mission)
    const opened = game.rules.bytes.slice()
    const { turn } = game.state
    for (const [width, height, fingers = false, seen = 1] of WINDOWS) {
      game.rules.bytes.set(opened)
      const screens = screensOf(game, screenOf({ width, height, ratio: 1, fingers }, { seen }))
      const click = (x: number, y: number) => {
        game.point({ screen: { x, y }, ...placeInRules(game, screens, x, y) })
        for (const down of [true, false])
          game.tick({ controls: () => game.mouse(MOUSE.left, down) })
      }
      const button = messageBox(game, screens.box).find(({ kind }) => kind === 'window') as Box
      const zoom = screens.box.scale / screens.plain.scale
      const x = (button.x + button.width / 2) * zoom
      const y = (button.y + button.height / 2) * zoom
      assert.equal(nameAt(game, screens, x, y), 'messageBox')
      // Beside the button, and where it stands on the original's screen
      click(x - button.width * zoom, y)
      if (width / height > 1.5) click(230, y)
      assert.equal(game.globals.message_box_state, BOX_OPEN)
      click(x, y)
      for (let tick = 0; tick < 40; tick++) game.tick({ turn: tick % 3 === 0 })
      assert.equal(game.globals.message_box_state, 0)
      assert.ok(game.state.turn > turn)
    }
  })
}

test('tabs in a tall window keep their order and land on its edge', { skip }, async () => {
  const game = await started(10)
  for (let tick = 0; tick < 200; tick++) game.tick({ turn: tick % 3 === 0 })
  const before = game.globals.message_count
  for (const gap of [0, 1, 2, 5]) {
    for (let tick = 0; tick < 60; tick++) {
      for (let i = 0; i < 3; i++)
        if (tick === i * gap) game.rules.guarded(() => game.rules.call('add_message', 3))
      game.tick({ turn: tick % 3 === 0 })
      const [theirs, ours] = [tabsOn(game, ORIGINAL), tabsOn(game, TALL)]
      for (let i = 1; i < ours.length; i++) {
        const apart = (all: Box[]) => all[i]!.y - all[i - 1]!.y - all[i - 1]!.height
        assert.ok(apart(ours) >= Math.min(0, apart(theirs)), `tick ${tick}: ${apart(ours)}`)
      }
    }
    const [theirs, ours] = [tabsOn(game, ORIGINAL), tabsOn(game, TALL)]
    const more = Math.floor(TALL.height) - ORIGINAL.height
    assert.deepEqual(
      ours.map(({ y }) => y),
      theirs.map(({ y }) => y + more)
    )
  }
  assert.equal(game.globals.message_count, before + 12)
})

test('the pointer only leaves its place where the rules have a tab', { skip }, async () => {
  const game = await started(10)
  for (let tick = 0; tick < 300; tick++) game.tick({ turn: tick % 3 === 0 })
  const { globals, rules } = game
  const tall = screensOf(game, TALL)
  const ours = tabBox(TALL, messageAt(game, 0))
  const theirs = tabBox(ORIGINAL, messageAt(game, 0))
  const x = ours.x + 5
  assert.deepEqual(placeInRules(game, tall, x, ours.y + 3), { screen: { x, y: theirs.y + 3 } })
  // The controls press the land into the original's height, and centre the globe
  const [land, globe] = [0, 2]
  const scale = TALL.height / ORIGINAL.height
  const down = (TALL.height - ORIGINAL.height) / 2
  for (const [mode, y] of [
    [land, (theirs.y + 3) * scale],
    [globe, theirs.y + 3 + down],
  ] as const) {
    globals.draw_mode = mode
    assert.deepEqual(placeInRules(game, tall, x, y), { screen: { x, y: 1 } })
    assert.deepEqual(placeInRules(game, tall, x, y - 100), {})
  }
  const dragged = game.view('tex_struct_1', rules.address('globe_tex_struct'))
  dragged.dragged = 1
  for (let y = 0; y < TALL.height; y++) assert.deepEqual(placeInRules(game, tall, x, y), {})
  assert.equal(nameAt(game, tall, x, ours.y + 3), undefined)
})
