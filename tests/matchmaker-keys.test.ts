// What players know from version 1.5, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Controls } from '../app/parts.ts'
import { pretendFull } from '../app/controls/pretend.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import type { Pointed } from '../bridge/game.ts'
import { IMPROVED, NO_HINTS, PAUSED } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
/** Order: choose these by their number, and add them to the others. */
const [CHOOSE, GOES, SELECTED, SHAMAN, BUILDING] = [0x2a, 0x8000, 0x80, 7, 2]
const NONE = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
const [LEFT, MIDDLE, FOURTH, FIFTH] = [0, 1, 3, 4]

const rowOf = (controls: Controls, name: string) =>
  controls.ownKeys.list().find(one => one.name === name)!
function give(controls: Controls, name: string, code: string, key = code.at(-1)!.toLowerCase()) {
  return controls.ownKeys.change(rowOf(controls, name).action, { code, key, ...NONE })
}
const shown = (controls: Controls, name: string) => rowOf(controls, name).key

async function mission(improved = true) {
  const game = await begin()
  const { globals, player } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  else globals.session_flags_2 &= ~IMPROVED
  // The first time the original explains it, and waits until that is read
  globals.session_flags_2 |= NO_HINTS
  let under: Omit<Pointed, 'screen'> = {}
  const { page, controls, camera } = connect(game, () => under)
  game.engine.call('set_up_menus')
  let ticks = 0
  const tick = (count = 1) => {
    for (; count; count--) {
      controls.move(0.025)
      controls.aim()
      game.tick({ turn: ticks++ % 3 === 0, controls: () => controls.deliver() })
    }
  }
  const tap = (code: string, more = {}) => {
    const key = code.at(-1)!.toLowerCase()
    page.fire('keydown', { code, key, ...more })
    tick()
    page.fire('keyup', { code, key, ...more })
    tick(2)
  }
  const press = (button: number, more = {}) => {
    page.fire('mousedown', { button, ...more })
    tick()
    page.fire('mouseup', { button, ...more })
    tick(2)
  }
  const people = () => {
    const all = []
    for (let at = player.people; at; at = all.at(-1)!.next_in_list)
      all.push(game.view('person', at))
    return all
  }
  const selected = () => people().filter(one => one.selection_flags & SELECTED)
  /** Chooses so many of them, and the Shaman. */
  const choose = (count: number) => {
    const wanted = people().filter(one => one.model !== SHAMAN && !one.vehicle)
    const shaman = people().find(one => one.model === SHAMAN)!
    for (const { id } of [...wanted.slice(0, count), shaman]) {
      game.order(CHOOSE, 0, id)
      tick(9)
    }
  }
  /** The pointer is on the first own building. */
  const pointAtBuilding = () => {
    for (let id = 1; id < 2000; id++) {
      const one = game.object(id, 'building')
      if (one?.class !== BUILDING || one.tribe !== globals.player_tribe) continue
      under = { thing: id, ground: { x: one.x, y: one.y } }
      page.fire('pointermove', { clientX: 300, clientY: 200 })
      tick()
      return one
    }
    throw new Error('no building')
  }
  const pointAtNothing = () => {
    under = {}
    tick()
  }
  return {
    game,
    globals,
    page,
    controls,
    camera,
    tick,
    tap,
    press,
    selected,
    choose,
    pointAtBuilding,
    pointAtNothing,
  }
}

for (const improved of [true, false]) {
  const name = improved ? 'improved' : 'original'
  test(`one or five are let go, and the Shaman last, ${name} gameplay`, { skip }, async () => {
    const { tap, tick, choose, selected } = await mission(improved)
    choose(7)
    assert.equal(selected().length, 8)
    tap('KeyU')
    tick(9)
    assert.equal(selected().length, 7)
    // Two quick presses are two people, and nobody is chosen again
    tap('KeyU')
    tap('KeyU')
    tick(12)
    assert.equal(selected().length, 5)
    tap('KeyU', { shiftKey: true })
    tick(30)
    assert.equal(selected().length, 0)
    choose(5)
    tap('KeyU', { shiftKey: true })
    tick(30)
    assert.deepEqual(
      selected().map(({ model }) => model),
      [SHAMAN]
    )
    tap('KeyU')
    tap('KeyU')
    tick(9)
    assert.equal(selected().length, 0)
  })
}

test('a key takes the building under the pointer down, and stops that', { skip }, async () => {
  const { tap, tick, pointAtBuilding, pointAtNothing, choose, selected } = await mission()
  const building = pointAtBuilding()
  const goes = () => (building.building_flags & GOES) !== 0
  assert.ok(!goes())
  tap('KeyK')
  tick(6)
  assert.ok(goes())
  tap('KeyK')
  tick(6)
  assert.ok(!goes())
  pointAtNothing()
  tap('KeyK')
  tick(6)
  assert.ok(!goes())
  // Also while people are selected, and they stay so
  choose(2)
  pointAtBuilding()
  tap('KeyK')
  tick(6)
  assert.ok(goes())
  assert.equal(selected().length, 3)
})

test('a click with Alt does it too, with nothing in hand', { skip }, async () => {
  for (const improved of [true, false]) {
    const { press, tick, globals, pointAtBuilding } = await mission(improved)
    const building = pointAtBuilding()
    const goes = () => (building.building_flags & GOES) !== 0
    press(LEFT)
    tick(6)
    assert.ok(!goes())
    press(LEFT, { altKey: true })
    tick(6)
    // The original gameplay has no such click
    assert.equal(goes(), improved)
    assert.equal(globals.pointer_tool, 0)
  }
})

test('the camera has the keys that the player wants', { skip }, async () => {
  const { controls, page, camera, tick } = await mission()
  /** Forward and to the left, in the map of a camera that looks north. */
  const way = (code: string, button?: number) => {
    const { x, y } = camera.seen
    page.fire(button ? 'mousedown' : 'keydown', { code, key: code.at(-1)!.toLowerCase(), button })
    tick(20)
    page.fire(button ? 'mouseup' : 'keyup', { code, button })
    tick(20)
    camera.at(1, 1)
    return Math.hypot(camera.seen.x - x, camera.seen.y - y) > 500
  }
  assert.ok(way('KeyW'))
  assert.ok(!way('KeyG'))
  // E turns, so that gets W now
  assert.ok(give(controls, 'Forward', 'KeyE'))
  assert.deepEqual([shown(controls, 'Forward'), shown(controls, 'Turn right')], ['E', 'W'])
  assert.ok(way('KeyE'))
  assert.ok(!way('KeyW'))
  // G guards the Shaman, F is the full screen, 7 is a spell, and the arrows are always there
  for (const code of [
    'KeyG',
    'KeyF',
    'Digit7',
    'ArrowUp',
    'Escape',
    'Numpad8',
    'KeyZ',
    'Backquote',
  ])
    assert.ok(!give(controls, 'Forward', code, code), code)
  controls.ownKeys.clear('full screen')
  assert.ok(give(controls, 'Forward', 'KeyF'))
  assert.ok(way('KeyF'))
  assert.ok(give(controls, 'Forward', 'Mouse5', 'Mouse5'))
  assert.ok(way('Mouse5', FIFTH))
  controls.ownKeys.clear('move forward')
  assert.equal(shown(controls, 'Forward'), '')
  assert.ok(!way('Mouse5', FIFTH))
  controls.ownKeys.reset()
  assert.deepEqual([shown(controls, 'Forward'), shown(controls, 'Full screen')], ['W', 'F'])
})

test('a letter comes back when the camera no longer needs it', { skip }, async () => {
  const { controls } = await mission()
  const level = 'Toggle level statistics'
  assert.equal(shown(controls, level), 'I')
  assert.ok(give(controls, 'Back', 'KeyX') === false, 'X is a place of the camera')
  assert.ok(give(controls, 'Back', 'Comma', ','))
  assert.deepEqual([shown(controls, 'Back'), shown(controls, level)], [',', 'S'])
  // And goes again
  assert.ok(give(controls, 'Back', 'KeyS'))
  assert.deepEqual([shown(controls, 'Back'), shown(controls, level)], ['S', 'I'])
  // Not if a spell has the other letter
  assert.ok(give(controls, 'Back', 'Comma', ','))
  assert.ok(give(controls, 'Lightning', 'KeyI'))
  assert.ok(!give(controls, 'Back', 'KeyS'))
})

test('the original keys have a set of their own', { skip }, async () => {
  const { controls } = await mission()
  assert.ok(give(controls, 'Forward', 'KeyE'))
  controls.originalKeys = true
  assert.deepEqual([shown(controls, 'Forward'), shown(controls, 'Turn right')], ['', ''])
  assert.ok(!give(controls, 'Back', 'KeyS'), 'the statistics')
  assert.ok(give(controls, 'Forward', 'KeyW'))
  controls.originalKeys = false
  assert.equal(shown(controls, 'Forward'), 'E')
  controls.originalKeys = true
  assert.equal(shown(controls, 'Forward'), 'W')
})

test('the buttons at the side of the mouse are keys', { skip }, async () => {
  const { controls, press, globals, page, choose, selected, tick } = await mission()
  assert.ok(give(controls, 'Deselect one', 'Mouse4', 'Mouse4'))
  assert.ok(give(controls, 'Chat message', 'Mouse5', 'Mouse5'))
  assert.deepEqual(
    [shown(controls, 'Deselect one'), shown(controls, 'Chat message')],
    ['Mouse4', 'Mouse5']
  )
  choose(2)
  const before = page.prevented()
  press(FOURTH)
  tick(6)
  assert.equal(selected().length, 2)
  // The browser does not go back a page
  assert.ok(page.prevented() >= before + 2)
  assert.ok(give(controls, 'Pause', 'Mouse5', 'Mouse5'))
  press(FIFTH)
  assert.ok(globals.session_flags & PAUSED)
  // The full screen too, which is no order of the game
  const { asked } = pretendFull()
  assert.ok(give(controls, 'Full screen', 'Mouse5', 'Mouse5') === false, 'the pause has it')
  controls.ownKeys.clear(rowOf(controls, 'Pause').action)
  assert.ok(give(controls, 'Full screen', 'Mouse5', 'Mouse5'))
  press(FIFTH)
  assert.deepEqual(asked, ['in'])
})

test(
  'more of the world is more way for the hand, and the player can have it faster',
  { skip },
  async () => {
    const wayOf = async (seen: number, speed: number) => {
      const { controls, page, camera, tick } = await mission()
      controls.dragSpeed = speed
      const screen = { ratio: 1, scale: 1, seen, width: 640, height: 480, panel: 100 }
      controls.draw!({ screen } as never)
      page.fire('pointermove', { clientX: 300, clientY: 200 })
      tick()
      const { x, y } = camera.seen
      page.fire('mousedown', { button: MIDDLE })
      tick()
      page.fire('pointermove', { clientX: 340, clientY: 200 })
      tick(4)
      page.fire('mouseup', { button: MIDDLE })
      tick(40)
      camera.at(1, 1)
      return Math.hypot(camera.seen.x - x, camera.seen.y - y)
    }
    const usual = await wayOf(1, 1)
    assert.ok(usual > 500)
    assert.ok(Math.abs((await wayOf(1.5, 1)) / usual - 1.5) < 0.05)
    assert.ok(Math.abs((await wayOf(1, 2)) / usual - 2) < 0.05)
  }
)
