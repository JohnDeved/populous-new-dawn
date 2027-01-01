// What players know from version 1.5, with the real engine. Needs `python engine/build.py wasm` and the packs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Controls } from '../app/parts.ts'
import { OwnActions } from '../app/controls/actions.ts'
import { MoveKeys } from '../app/controls/move-keys.ts'
import { pretendFull } from '../app/controls/pretend.ts'
import { screenOf } from '../app/screen.ts'
import { isBuilt, isPacked } from '../bridge/built.ts'
import type { Pointed } from '../bridge/game.ts'
import { IMPROVED, LOCKED, NO_HINTS, PAUSED, STATISTICS_OPEN } from '../bridge/situation.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const skip = !isBuilt() || !isPacked()
/** Order: choose these by their number, and add them to the others. */
const [CHOOSE, GOES, SELECTED, SHAMAN, BUILDING] = [0x2a, 0x8000, 0x80, 7, 2]
const NONE = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false }
const [LEFT, MIDDLE, FOURTH, FIFTH] = [0, 1, 3, 4]
/** `pointer_tool` with a building, and actions: turn it, go to an alarm, and end the flight to a reward. */
const [BUILDS, TURNS, ALARM, REWARD] = [7, 123, 89, 90]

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
  const pointAt = (now: typeof under) => {
    under = now
    page.fire('pointermove', { clientX: 300, clientY: 200 })
    tick()
  }
  const pointAtNothing = () => pointAt({})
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
    pointAt,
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
  tap('KeyK', { shiftKey: true })
  tick(6)
  assert.ok(goes())
  tap('KeyK', { shiftKey: true })
  tick(6)
  assert.ok(!goes())
  pointAtNothing()
  tap('KeyK', { shiftKey: true })
  tick(6)
  assert.ok(!goes())
  // Also while people are selected, and they stay so
  choose(2)
  pointAtBuilding()
  tap('KeyK', { shiftKey: true })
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

test('the space bar turns a building and takes one down, as in 1.5', { skip }, async () => {
  const { game, controls, tap, tick, globals, pointAtBuilding, pointAtNothing } = await mission()
  const space = () => tap('Space', { key: ' ' })
  assert.ok(give(controls, 'Dismantle building', 'Space', ' '))
  assert.deepEqual(
    [shown(controls, 'Dismantle building'), shown(controls, 'Rotate building marker')],
    ['Space', 'Space bar']
  )
  const done: number[] = []
  game.hooks.add('process_cmd', { before: ({ args }) => void done.push(args[0]!) })
  const building = pointAtBuilding()
  const goes = () => (building.building_flags & GOES) !== 0
  space()
  tick(6)
  assert.ok(goes())
  space()
  tick(6)
  assert.ok(!goes())
  assert.deepEqual(done, [])
  // With one in hand it turns, also over an own building
  globals.pointer_tool = BUILDS
  space()
  tick(6)
  assert.ok(!goes())
  assert.deepEqual(done, [TURNS])
  globals.pointer_tool = 0
  // And it ends a flight to a reward
  const flight = game.engine.address('reward_sparkles') + 14
  game.engine.bytes[flight] = 1
  space()
  tick(6)
  game.engine.bytes[flight] = 0
  assert.ok(!goes())
  assert.deepEqual(done.splice(1), [REWARD])
  // Elsewhere it is for what the original does, such as to go to an alarm
  pointAtNothing()
  space()
  tick(6)
  assert.ok(!goes())
  assert.deepEqual(done, [TURNS, ALARM])
  // What has no moment of its own would take it from the alarm
  assert.ok(!give(controls, 'Select Shaman', 'Space', ' '))
})

test('what has its moment shares a key with anything, as in 1.5', { skip }, async () => {
  const all = ['Rotate building marker', 'Dismantle building', 'Deselect one']
  // One of ours, and one of the original
  for (const [plain, code, key] of [
    ['Select Shaman', 'F6', 'F6'],
    ['Pause', 'KeyP', 'p'],
  ] as const) {
    const { game, controls, tap, tick, globals, choose, selected, pointAtBuilding } =
      await mission()
    for (const name of [...all, plain]) assert.ok(give(controls, name, code, key), name)
    const event = { code, key, ...NONE }
    const { action } = rowOf(controls, plain)
    assert.deepEqual(controls.ownKeys.othersOn(event, action).toSorted(), all.toSorted())
    // Two with the same moment do not share it
    assert.equal(controls.ownKeys.userOf(event, 'deselect several'), 'Deselect one')
    const done: number[] = []
    game.hooks.add('process_cmd', { before: ({ args }) => void done.push(args[0]!) })
    const press = () => (tap(code, { key }), tick(9))
    const building = pointAtBuilding()
    const goes = () => (building.building_flags & GOES) !== 0
    press()
    assert.deepEqual([goes(), selected().length, done], [true, 0, []], 'on the building')
    press()
    assert.ok(!goes())
    choose(3)
    press()
    assert.deepEqual([goes(), selected().length, done], [false, 3, []], 'people are chosen')
    for (let i = 0; i < 3; i++) press()
    assert.equal(selected().length, 0)
    globals.pointer_tool = BUILDS
    press()
    assert.deepEqual([goes(), selected().length, done], [false, 0, [TURNS]], 'one in hand')
    globals.pointer_tool = 0
    building.tribe ^= 1
    press()
    building.tribe ^= 1
    if (plain === 'Pause') assert.ok(globals.session_flags & PAUSED)
    else
      assert.deepEqual(
        selected().map(({ model }) => model),
        [SHAMAN]
      )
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

const isNear = (a: number, b: number) => assert.ok(Math.abs(a / b - 1) < 0.05, `${a} ${b}`)
test('a drag goes as far as in the original at the same resolution', { skip }, async () => {
  /** What 100 pixels of the window do. */
  const wayOf = async (height: number, seen: number, speed = 1) => {
    const { controls, page, camera, tick } = await mission()
    controls.dragSpeed = speed
    const window = { width: (height * 4) / 3, height, ratio: 1 }
    controls.draw!({ screen: screenOf(window, { seen }) } as never)
    page.fire('pointermove', { clientX: 300, clientY: 200 })
    tick()
    const { x, y } = camera.seen
    page.fire('mousedown', { button: MIDDLE })
    tick()
    page.fire('pointermove', { clientX: 400, clientY: 200 })
    tick(4)
    page.fire('mouseup', { button: MIDDLE })
    tick(40)
    camera.at(1, 1)
    return Math.hypot(camera.seen.x - x, camera.seen.y - y)
  }
  const usual = await wayOf(480, 1)
  assert.ok(usual > 500)
  // The view of a resolution, in a window of this size
  for (const height of [600, 720, 1080]) isNear(await wayOf(height, height / 480), usual)
  // In the same window more of the world is more way
  isNear(await wayOf(720, 2.25), 1.5 * usual)
  isNear(await wayOf(480, 1, 2), 2 * usual)
})

test(
  'in the original gameplay the next click waits for those who are let go',
  { skip },
  async () => {
    for (const wait of [0, 3, 8]) {
      const { game, tap, tick, press, choose, selected, pointAt } = await mission(false)
      choose(8)
      const { x, y } = game.view('person', game.player.shaman)
      const orders: number[] = []
      game.hooks.add('process_tribe_cmd', {
        before: ({ args }) => void orders.push(game.engine.bytes[args[1]! + 12]!),
      })
      tap('KeyU', { shiftKey: true })
      tick(wait)
      pointAt({ ground: { x: (x + 1024) & 0xffff, y } })
      press(LEFT)
      tick(40)
      const given = orders.filter(Boolean)
      assert.deepEqual(given.slice(0, 5), Array(5).fill(CHOOSE), `${wait}`)
      assert.ok(given[5]! >= 0x57 && given[5]! <= 0x5e, `${given} after ${wait}`)
      assert.ok(selected().length <= 4)
    }
  }
)

test('nothing waits for them while the game is paused', { skip }, async () => {
  const { globals, tap, tick, choose, game } = await mission(false)
  choose(8)
  tap('KeyU', { shiftKey: true })
  // No turn comes
  game.key(0x19, true)
  game.key(0x19, false)
  globals.session_flags |= PAUSED
  tick(14)
  tap('KeyP')
  tick(20)
  assert.ok(!(globals.session_flags & PAUSED))
})

test('a crew goes together and is not chosen again', { skip }, async () => {
  for (const improved of [true, false]) {
    const { game, tap, tick, choose, selected } = await mission(improved)
    choose(3)
    const crew = selected().filter(({ model }) => model !== SHAMAN)
    // As far as the key sees: all of them ride in the same one
    for (const one of crew) one.vehicle = 1999
    const given: number[] = []
    const { order } = game
    game.order = (command, first, second) => {
      given.push(second!)
      order.call(game, command, first, second)
    }
    tap('KeyU', { shiftKey: true })
    for (const one of crew) one.vehicle = 0
    tick(20)
    assert.deepEqual(given.length, 2, 'one of the crew, and the Shaman')
  }
})

test('a click with Alt is an ordinary one where the key does nothing', { skip }, async () => {
  const { globals, game, page, press, tap, tick, pointAt, pointAtBuilding } = await mission()
  const building = pointAtBuilding()
  const stays = (why: string) => {
    tick(6)
    assert.ok(!(building.building_flags & GOES), why)
  }
  globals.level_flags_1 |= LOCKED
  press(LEFT, { altKey: true })
  stays('a script flies')
  globals.level_flags_1 &= ~LOCKED
  globals.level_flags_1 |= STATISTICS_OPEN
  press(LEFT, { altKey: true })
  stays('the statistics are open')
  assert.ok(!(globals.level_flags_1 & STATISTICS_OPEN), 'and they close')
  // Somebody stands before it
  const [x, y] = [building.x, building.y]
  const brave = game.view('person', game.player.people)
  pointAt({ person: brave.id, ground: { x, y } })
  press(LEFT, { altKey: true })
  stays('he is meant')
  // Behind the panel
  pointAtBuilding()
  page.fire('pointermove', { clientX: 50, clientY: 300 })
  tick(2)
  assert.equal(globals.pointer_on_panel, 1)
  tap('KeyK', { shiftKey: true })
  stays('nobody sees it')
})

test('a key that moves the camera does nothing else, whatever it types', { skip }, async () => {
  const { page, globals, tick, camera } = await mission()
  const { asked } = pretendFull()
  // Colemak: F lies where E is, and U where I is
  const { angle } = camera.seen
  page.fire('keydown', { code: 'KeyE', key: 'f' })
  tick(20)
  page.fire('keyup', { code: 'KeyE', key: 'f' })
  tick(10)
  camera.at(1, 1)
  assert.deepEqual(asked, [])
  assert.notEqual(camera.seen.angle, angle)
  assert.equal(globals.pointer_tool, 0)
})

test('I and R belong to statistics and scatter while they stand for them', { skip }, async () => {
  const { controls } = await mission()
  assert.ok(!give(controls, 'Forward', 'KeyI'))
  assert.ok(!give(controls, 'Left', 'KeyR'))
  // The pause has the letter that the statistics would need
  assert.ok(give(controls, 'Back', 'Comma', ','))
  assert.ok(give(controls, 'Pause', 'KeyI'))
  assert.ok(!give(controls, 'Back', 'KeyS'))
  assert.equal(shown(controls, 'Pause'), 'I')
  // Without a key for the statistics both are free
  controls.ownKeys.reset()
  controls.ownKeys.clear(rowOf(controls, 'Toggle level statistics').action)
  assert.ok(give(controls, 'Forward', 'KeyI'))
  assert.equal(shown(controls, 'Forward'), 'I')
})

/** The page is loaded again, with one new action and the key that it has then. */
function comesBack() {
  const actions = new OwnActions()
  actions.bind('take down', { label: '', key: 'K' })
  actions.gameHasOtherKeys()
  return [actions, actions.keys()[0]!.key] as const
}
test('broken keys of the camera are repaired, and a new action takes no chosen key', () => {
  const kept: Record<string, string> = {}
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const localStorage = {
    getItem: (name: string) => kept[name] ?? null,
    setItem: (name: string, value: string) => void (kept[name] = value),
    removeItem: (name: string) => void delete kept[name],
  }
  Object.defineProperty(globalThis, 'localStorage', { value: localStorage, configurable: true })
  const keys = (modern: unknown) => {
    kept['camera keys'] = JSON.stringify({ modern })
    return new MoveKeys().list().map(({ key }) => key)
  }
  try {
    const usual = ['W', 'S', 'A', 'D', 'Q', 'E']
    for (const wrong of [null, [1], 'x', { 'move forward': [] }, { 'move forward': ['KeyT', {}] }])
      assert.deepEqual(keys(wrong), usual)
    assert.deepEqual(keys({ 'move forward': ['KeyS', 'S'] }), usual)
    const [s, a] = [
      ['KeyS', 'S'],
      ['KeyA', 'A'],
    ]
    assert.deepEqual(keys({ 'move forward': s, 'move back': a, 'move left': a }), usual)
    assert.deepEqual(keys({ 'move forward': ['KeyT', 'T'] }), ['T', ...usual.slice(1)])
    assert.deepEqual(keys({ 'move forward': ['', ''] }), ['', ...usual.slice(1)])
    // The mod comes only after the game has told its keys
    kept['mod keys'] = JSON.stringify({ zoom: 'K' })
    const actions = new OwnActions()
    actions.bind('take down', { label: '', key: 'K' })
    actions.gameHasOtherKeys()
    actions.bind('zoom', { label: '', key: 'J' })
    assert.deepEqual(
      actions.keys().map(({ key }) => key),
      ['', 'K']
    )
    // That mod is gone, and the player gives its key to the new action. Or he resets the page
    for (const does of ['change', 'reset']) {
      kept['mod keys'] = JSON.stringify({ zoom: 'K' })
      const [alone, none] = comesBack()
      assert.equal(none, '')
      if (does === 'reset') alone.reset()
      else alone.change('take down', { code: 'KeyK', key: 'k', ...NONE })
      assert.equal(comesBack()[1], 'K', does)
    }
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
  }
})

test('a box that is drawn stays when somebody would be let go', { skip }, async () => {
  const { page, game, globals, tick, tap, pointAt } = await mission()
  const { x, y } = game.view('person', game.player.shaman)
  const orders: number[] = []
  game.hooks.add('process_tribe_cmd', {
    before: ({ args }) => void orders.push(game.engine.bytes[args[1]! + 12]!),
  })
  pointAt({ ground: { x: (x - 1500) & 0xffff, y: (y - 1500) & 0xffff } })
  page.fire('mousedown', { button: LEFT })
  tick(3)
  pointAt({ ground: { x: (x + 1500) & 0xffff, y: (y + 1500) & 0xffff } })
  assert.equal(globals.pointer_tool, 9)
  tap('KeyU', { shiftKey: true })
  page.fire('mouseup', { button: LEFT })
  tick(9)
  assert.ok(orders.includes(0x6d))
})
