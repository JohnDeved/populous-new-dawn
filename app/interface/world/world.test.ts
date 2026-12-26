// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../../game/built.ts'
import { Game } from '../../../game/game.ts'
import type { Camera } from '../../parts.ts'
import { landBefore } from '../horizon.ts'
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
  game.view('vconfig_struct', rules.address('current_view')).draw_diameter = 50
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
  assert.equal(at(-30, -40).panel, true)
  assert.deepEqual(at(-30, -40).stays, [0])
  assert.equal(at(-15, -40).entry, undefined)
  assert.equal(at(-15, -40).explains, 0x359)
  assert.deepEqual(at(30, -40).entry, { object: 1, number: -2 })
  assert.deepEqual(at(-30, -10), {})
})

test(
  'the empty room of a panel hides nothing behind it, and does not keep it open',
  { skip },
  () => {
    const { game, object } = newGame()
    const { globals } = game
    const brave = game.view('person', object(1, 1, 2).address)
    const post = object(2, 10, 3)
    brave.life = brave.max_life = 10
    const panels = game.list('info_panels', 'info_panel')
    for (const [i, about] of [brave, post].entries()) {
      object(3 + i, 10, 3)
      const panel = panels[i]!
      Object.assign(panel, { used: 1, phase: 1, object: about.id, panel_object: 3 + i })
      measurePanel(game, panel.address, about.address)
    }
    globals.info_panel_count = 2
    // The guard post is farther away, and 60 to the right on the screen
    post.y = game.object(4)!.y = 512
    const at = (x: number, y: number) =>
      pointedEntry(game, ({ name }) => ({ x: name === 'panel 4' ? 360 : 300, y: 200 }), x, y)
    assert.deepEqual(at(360, 160), { panel: true, explains: 0x35a, stays: [1, 0] })
    assert.deepEqual(at(335, 160), { panel: true })
  }
)

/** A unit of height is a pixel, and the ground is at 300. */
const fromTheSide = (_: number, y: number, height: number) => ({
  x: 0,
  y: 300 - height - y / 5120,
})

test('land that rises before the eye covers what is behind it', { skip }, () => {
  const { game } = newGame()
  const { rules, state } = game
  const camera = { x: 0, y: 0, angle: 0, pitch: 0 } as Camera
  const view = { game, moment: { camera }, screen: { height: 480 }, project: fromTheSide }
  const edge = () => landBefore(view, { x: 256, y: 20 * 512, height: 0 }, 0)
  const flat = edge()
  assert.ok(flat > 260 && flat < 270)
  const raise = (row: number) => {
    for (let i = 0; i < 128; i++)
      rules.data.setInt16(state.cells + (128 * row + i) * 16 + 4, 200, true)
  }
  // The panel hangs a few cells before what it is about
  raise(18)
  assert.equal(edge(), flat)
  raise(10)
  assert.ok(edge() < 130)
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
