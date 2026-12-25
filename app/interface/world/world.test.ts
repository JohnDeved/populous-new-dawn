// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../../game/built.ts'
import { Game } from '../../../game/game.ts'
import { readPicturesFrom } from '../pictures.ts'
import { stepCursor } from './cursor.ts'
import { measurePanel, pointedEntry } from './info-panels.ts'

const skip = !isBuilt()
const program = skip ? undefined! : readProgram()

/** A file of so many empty pictures, each 16 wide and 23 high. */
const pictures = new Uint8Array(8 + 8 * 100 + 23)
const head = new DataView(pictures.buffer)
head.setUint32(4, 100, true)
for (let i = 0; i < 100; i++) {
  head.setUint16(8 + 8 * i, 16, true)
  head.setUint16(10 + 8 * i, 23, true)
  head.setUint32(12 + 8 * i, 808, true)
}

function newGame() {
  readPicturesFrom(() => pictures)
  const game = new Game(program)
  const { rules, globals } = game
  const object = (id: number, kind: number, model: number) => {
    const address = rules.allocate(game.sizeOf('object'))
    rules.data.setUint32(globals.object_by_id + 4 * id, address, true)
    return Object.assign(game.view('object', address), { id, class: kind, model })
  }
  return { game, object }
}

test('an entry keeps the number of its seat, and foreign people have none', { skip }, () => {
  const { game, object } = newGame()
  const { rules, globals } = game
  const boat = game.view('vehicle', object(1, 4, 1).address)
  game.list('unit_type_array_vehicle', 'unit_type_vehicle')[1]!.seats = 3
  boat.passenger_count = 2
  object(2, 10, 3)
  object(3, 1, 2)
  object(4, 1, 2).tribe = 1
  // The first seat is empty
  rules.data.setUint16(boat.seats + 2, 3, true)
  rules.data.setUint16(boat.seats + 4, 4, true)
  const [panel] = game.list('info_panels', 'info_panel')
  Object.assign(panel!, { used: 1, phase: 1, object: 1, panel_object: 2 })
  globals.info_panel_count = 1
  measurePanel(game, panel!.address, boat.address)
  // Three places and the button, up to a whole number of 8, and the smoke below
  assert.equal(panel!.width, 80)
  assert.equal(panel!.height, 28 + 23)

  const at = (x: number, y: number) =>
    pointedEntry(game, () => ({ x: 300, y: 200 }), 300 + x, 200 + y)
  assert.deepEqual(at(-30, -40).entry, { object: 1, number: 1 })
  assert.equal(at(-30, -40).panel, 0)
  assert.equal(at(-15, -40).entry, undefined)
  assert.equal(at(-15, -40).explains, 0x359)
  assert.deepEqual(at(30, -40).entry, { object: 1, number: -2 })
  assert.deepEqual(at(-30, -10), {})
})

test(
  'pictures of an order run on, or to and fro, and stop where it is not possible',
  { skip },
  () => {
    const { game } = newGame()
    const { globals, rules } = game
    Object.assign(globals, {
      interface_state: 2,
      pointer_tool: 0xc,
      click_allowed: 1,
      frames_last_second: 12,
    })
    rules.bytes[rules.address('click_choices')] = 5
    const row = game.list('order_pictures', 'order_picture')[2]!
    Object.assign(row, { count: 3, to_and_fro: 0 })
    game.list('order_types', 'order_type')[5]!.cursor = 2
    const steps = (count: number) =>
      Array.from({ length: count }, () => {
        globals.frame_counter += 2
        stepCursor(game)
        return globals.order_picture_step
      })
    assert.deepEqual(steps(4), [1, 2, 0, 1])
    row.to_and_fro = 1
    globals.order_picture_step = 0
    globals.order_picture_way = 1
    assert.deepEqual(steps(6), [1, 2, 1, 0, 1, 2])
    globals.click_allowed = 0
    assert.deepEqual(steps(2), [2, 2])
  }
)
