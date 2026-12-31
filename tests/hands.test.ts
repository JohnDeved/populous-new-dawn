// Keys and mouse through the real engine: the camera moves as far as the original's own code moves it.
// Needs the built engine and the packed files of the game.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import { Game } from '../bridge/game.ts'
import { MOUSE, type Pointed } from '../bridge/input.ts'
import {
  DEMO_PLAYS,
  HOLDS_PERSON,
  IMPROVED,
  LAND_SHAPING,
  LEAVES_RESULT,
  MENU_OPEN,
} from '../bridge/situation.ts'
import type { Moment } from '../app/parts.ts'
import { Recorder } from '../app/developer/record.ts'
import { checksum, Playback, setUp } from '../app/developer/recording.ts'
import { carryOut } from '../app/controls/at-once.ts'
import { connect } from './connect.ts'
import { begin } from './first.ts'

const [PERSON, BRAVE] = [1, 2]
/** The order of a box around people. */
const BOX = 0x6d
/** Milliseconds: while a key is held or the mouse moves, and until the camera has come to rest. */
const [HELD, REST] = [500, 700]
/** The mouse rests before its button comes up: the original forgets the last way of a drag. */
const MOVES = 450
/**
 * It rounds down each way in each tick, and most of a slow turn: 5 units of the mouse make 2 more
 * instead of 2.97. In units of the map, and of 2048 around.
 */
const [FAR, TURNED] = [50, 14]
const FROM = { x: 300, y: 200 }

/** What the player does: keys of the browser with their scan codes, or the way of a drag. */
interface Deed {
  keys?: [place: string, code: number][]
  drag?: { x: number; y: number; from: number }
}
const DEEDS: Record<string, Deed> = {
  forward: { keys: [['KeyW', 0x48]] },
  'fast and turning': {
    keys: [
      ['ShiftLeft', 0x2a],
      ['ArrowUp', 0xc8],
      ['KeyQ', 0x47],
    ],
  },
  'the same way twice': {
    keys: [
      ['KeyA', 0x4b],
      ['Delete', 0xd3],
    ],
  },
  pan: { drag: { x: 60, y: 30, from: 200 } },
  turn: { drag: { x: 80, y: 0, from: 440 } },
}

const where = ({ player: { camera_x: x, camera_y: y, camera_angle: angle } }: Game) => ({
  x,
  y,
  angle,
})
/** The short way around. */
const apart = (a: number, b: number, whole: number) =>
  Math.abs(a - b - whole * Math.round((a - b) / whole))

/** The original's code, 40 times in a second. */
function original(game: Game, { keys = [], drag }: Deed) {
  for (let time = 0; time < HELD + REST; time += 25) {
    const part = Math.min(time / MOVES, 1)
    const { x, from } = { x: 0, from: FROM.y, ...drag }
    game.point({
      screen: {
        x: Math.round(FROM.x + x * part),
        y: Math.round(from + (drag?.y ?? 0) * part),
      },
    })
    game.tick({
      controls() {
        if (time !== 0 && time !== HELD) return
        for (const [, code] of keys) game.key(code, time === 0)
        if (drag) game.mouse(MOUSE.middle, time === 0)
      },
    })
  }
  return where(game)
}

/** The page at so many pictures per second. */
function ours(game: Game, { keys = [], drag }: Deed, rate: number) {
  const { page, camera, controls } = connect(game)
  const clock = new Clock()
  let pressed = false
  const dt = 1000 / rate
  for (let time = 0; time < HELD + REST; time += dt) {
    const part = Math.min(time / MOVES, 1)
    const from = drag?.from ?? FROM.y
    page.fire('pointermove', {
      clientX: FROM.x + (drag?.x ?? 0) * part,
      clientY: from + (drag?.y ?? 0) * part,
    })
    if (pressed !== time < HELD) {
      pressed = !pressed
      for (const [place] of keys) page.fire(pressed ? 'keydown' : 'keyup', { code: place, key: '' })
      if (drag) page.fire(pressed ? 'mousedown' : 'mouseup', { button: 1 })
    }
    controls.move(dt / 1000)
    for (const due of clock.advance(time, () => 25)) {
      if (due === SHOW_TURN) continue
      camera.before()
      controls.aim()
      game.tick({ controls: () => controls.deliver() })
      camera.after()
    }
    camera.at(clock.tickPart, 1)
  }
  return where(game)
}

const skip = !isBuilt() || !isPacked()

test('a click that the window loses is no order, and no key stays down', { skip }, async () => {
  const game = await begin()
  const { globals, engine, player } = game
  const order = game.view('order_packet', engine.address('temp_tribe_command_buffer'))
  let brave: { id: number; x: number; y: number } | undefined
  game.each(({ id, model, tribe, x, y }) => {
    if (model === BRAVE && tribe === globals.player_tribe) brave = { id, x, y }
  }, PERSON)
  const { id, x, y } = brave!
  let under: Omit<Pointed, 'screen'> = { person: id, ground: { x, y } }
  const { page, controls } = connect(game, () => under)
  const tick = (turn: boolean) => {
    controls.move(0.025)
    controls.aim()
    game.tick({ turn, controls: () => controls.deliver() })
  }
  page.fire('pointermove', { clientX: 300, clientY: 200 })
  page.fire('mousedown', { button: 0 })
  page.fire('mouseup', { button: 0 })
  for (let i = 0; i < 6; i++) tick(i % 2 === 1)
  assert.equal(player.selected_count, 1)

  under = { ground: { x: x + 2000, y } }
  page.fire('mousedown', { button: 0 })
  page.fire('keydown', { code: 'ArrowUp', key: 'ArrowUp' })
  tick(false)
  assert.equal(engine.bytes[engine.address('keys_held') + 0xc8], 1)
  page.fire('blur')
  page.fire('mouseup', { button: 0 })
  tick(false)
  tick(false)
  assert.equal(engine.bytes[engine.address('keys_held') + 0xc8], 0)
  assert.deepEqual([order.command, player.selected_count], [0, 1])
})

/** A brave of the player, and clicks on him and on the ground beside him. */
function clicks(game: Game, improved: boolean) {
  const { globals, engine } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  let brave = 0
  game.each(({ address, model, tribe }) => {
    if (model === BRAVE && tribe === globals.player_tribe) brave = address
  }, PERSON)
  const person = game.view('person', brave)
  const { id, x, y } = person
  let under: Omit<Pointed, 'screen'> = {}
  let label: string | undefined
  const { page, controls } = connect(
    game,
    () => under,
    () => label
  )
  page.fire('pointermove', { clientX: 300, clientY: 200 })
  const tick = (turn = false) => {
    controls.move(0.025)
    controls.aim()
    game.tick({ turn, controls: () => controls.deliver() })
  }
  const click = (button: number, on: Omit<Pointed, 'screen'>, more = {}) => {
    under = on
    page.fire('mousedown', { button, ...more })
    tick()
    page.fire('mouseup', { button, ...more })
    tick()
  }
  return {
    page,
    controls,
    person,
    tick,
    /** The pointer goes there, and this is under it. */
    point(on: Omit<Pointed, 'screen'>, clientX: number) {
      under = on
      page.fire('pointermove', { clientX, clientY: 200 })
    },
    select: () => click(0, { person: id, ground: { x, y } }),
    /** Down and up, and no tick yet. */
    tap(on: Omit<Pointed, 'screen'>, more = {}) {
      under = on
      page.fire('mousedown', { button: 0, ...more })
      page.fire('mouseup', { button: 0, ...more })
    },
    /** The left button is down for so many ticks, and what is under the pointer goes from one to the other. */
    hold(
      from: Omit<Pointed, 'screen'>,
      to: Omit<Pointed, 'screen'>,
      ticks: number,
      then = () => {}
    ) {
      under = from
      page.fire('mousedown', { button: 0 })
      tick()
      under = to
      for (let i = 1; i < ticks; i++) tick()
      page.fire('mouseup', { button: 0 })
      then()
      tick()
    },
    /** Something of the interface comes under the pointer. */
    cover: (by?: string) => void (label = by),
    onHim: { person: id, ground: { x, y } },
    beside: (far: number) => ({ ground: { x: x + far, y: y + far } }),
    go: (far: number, more = {}) => click(0, { ground: { x: x + far, y } }, more),
    dismiss: () => click(2, { ground: { x: x + 2000, y } }),
    /** The same while the mouse moves. */
    dismissOnTheWay() {
      under = { ground: { x: x + 2000, y } }
      page.fire('mousedown', { button: 2 })
      for (const clientX of [320, 360, 420]) {
        page.fire('pointermove', { clientX, clientY: 240 })
        tick()
      }
      page.fire('mouseup', { button: 2 })
      tick()
    },
    /** Command and place of all orders that he has. */
    orders: () =>
      Array.from({ length: 8 }, (_, i) => engine.data.getUint16(person.orders + 2 * i, true))
        .filter(Boolean)
        .map(number => {
          const { command, a, b } = game.view(
            'order',
            game.state.orders + number * game.sizeOf('order')
          )
          return [command, a, b]
        }),
  }
}

test(
  'with improved gameplay an order needs no turn, and leaves room for the next',
  { skip },
  async () => {
    const game = await begin()
    const { player } = game
    const { person, tick, select, go, dismiss, orders } = clicks(game, true)
    select()
    assert.equal(player.selected_count, 1)
    // The engine lets go of nobody who is selected
    tick()
    tick(true)
    assert.equal(player.selected_count, 1)
    // An order and a right click, both between two turns
    go(2000)
    dismiss()
    assert.equal(orders().length, 1)
    assert.deepEqual([player.selected_count, person.selection_flags & 0x80], [0, 0])
  }
)

test(
  'with original gameplay an order waits for its turns, and the next is lost',
  { skip },
  async () => {
    const game = await begin()
    const { player } = game
    const { tick, select, go, dismiss, orders } = clicks(game, false)
    select()
    tick(true)
    assert.equal(player.selected_count, 0)
    tick(true)
    assert.equal(player.selected_count, 1)
    go(2000)
    dismiss()
    assert.equal(orders().length, 0)
    tick(true)
    tick(true)
    assert.deepEqual([orders().length, player.selected_count], [1, 1])
  }
)

test(
  'under a menu, in the demo, on the way out and while land is shaped an order waits',
  { skip },
  async () => {
    const game = await begin()
    const { globals, state } = game
    const NEARBY = 0x5f
    globals.session_flags_2 |= IMPROVED
    game.order(NEARBY)
    for (const [name, bit] of [
      ['level_flags_1', MENU_OPEN],
      ['demo_flags', DEMO_PLAYS],
      ['load_level_flags', LEAVES_RESULT],
      ['session_flags_2', IMPROVED],
    ] as const) {
      globals[name] ^= bit
      carryOut(game)
      assert.equal(game.waitingOrder.command, NEARBY, name)
      globals[name] ^= bit
    }
    state.game_flags |= LAND_SHAPING
    carryOut(game)
    assert.equal(game.waitingOrder.command, NEARBY)
    state.game_flags &= ~LAND_SHAPING
    carryOut(game)
    assert.equal(game.waitingOrder.command, 0)
  }
)

test('a right click that moves lets the people go, and the view stays', { skip }, async () => {
  const game = await begin()
  const { select, dismissOnTheWay } = clicks(game, true)
  select()
  assert.equal(game.player.selected_count, 1)
  const before = where(game)
  dismissOnTheWay()
  assert.equal(game.player.selected_count, 0)
  assert.deepEqual(where(game), before)
})

test('a click counts where it began, though the world moves under it', { skip }, async () => {
  const image = [{ address: 0, content: (await begin()).engine.bytes.slice() }]
  /** How many a click on a person has selected, and the orders of a click beside him. */
  function played(improved: boolean, ticks: number, moves: boolean) {
    const game = new Game(readProgram())
    game.restore(image)
    const { tick, hold, onHim, beside, orders } = clicks(game, improved)
    const rest = () => {
      for (let i = 0; i < 3; i++) tick(true)
    }
    hold(onHim, moves ? beside(0) : onHim, ticks)
    rest()
    const selected = game.player.selected_count
    hold(onHim, onHim, 2)
    rest()
    assert.equal(game.player.selected_count, 1)
    hold(beside(2000), beside(moves ? 2600 : 2000), ticks)
    rest()
    return { selected, orders: orders() }
  }
  const wanted = played(false, 3, false)
  assert.equal(wanted.selected, 1)
  assert.equal(wanted.orders.length, 1)
  assert.deepEqual(played(true, 3, true), wanted)
  assert.deepEqual(played(true, 12, true), wanted)
  // A button that is held for longer draws a box, as always in the original
  assert.deepEqual(played(true, 20, true).orders, [])
  assert.deepEqual(played(false, 3, true).orders, [])
})

test('the next click counts where it is, not where the last one began', { skip }, async () => {
  const game = await begin()
  const { page, tick, select, hold, onHim, beside } = clicks(game, true)
  select()
  // The button comes up and goes down again between two ticks, and by then he is under the pointer
  hold(beside(2000), onHim, 2, () => page.fire('mousedown', { button: 0 }))
  tick()
  assert.equal(game.globals.pointer_tool, HOLDS_PERSON)
})

test('a box takes the people as its button comes up', { skip }, async () => {
  for (const improved of [true, false]) {
    const game = await begin()
    const { hold, beside, tick } = clicks(game, improved)
    hold(beside(-1500), beside(1500), 4)
    const taken = game.player.selected_count
    assert.equal(taken > 0, improved)
    for (let i = 0; i < 3; i++) tick(true)
    if (improved) assert.equal(game.player.selected_count, taken)
    else assert.ok(game.player.selected_count > 0)
  }
})

test(
  'a box that begins and ends in one picture is no order for the selected people',
  { skip },
  async () => {
    const image = [{ address: 0, content: (await begin()).engine.bytes.slice() }]
    /** The orders of the engine, and how many are selected in the end. */
    function played(onPerson: boolean, next: 'tick' | 'none', last: 'tick' | 'hear') {
      const game = new Game(readProgram())
      game.restore(image)
      const { page, controls, tick, select, onHim, beside, point } = clicks(game, true)
      const sent: string[] = []
      select()
      game.mod().hook('process_tribe_cmd', {
        before({ args: [, packet] }) {
          const command = game.view('order_packet', packet!)
          sent.push([command.command, command.arg1, command.arg2].join())
        },
      })
      const step = () => void (next === 'tick' && tick())
      point(onPerson ? onHim : beside(-1500), 200)
      page.fire('mousedown', { button: 0 })
      step()
      point(beside(1500), 400)
      step()
      page.fire('mouseup', { button: 0 })
      if (last === 'tick') tick()
      else controls.hear!()
      return { sent, selected: game.player.selected_count }
    }
    for (const onPerson of [false, true]) {
      const wanted = played(onPerson, 'tick', 'tick')
      assert.deepEqual(
        wanted.sent.map(one => one.split(',')[0]),
        [String(BOX)]
      )
      assert.deepEqual(played(onPerson, 'none', 'tick'), wanted)
      assert.deepEqual(played(onPerson, 'none', 'hear'), wanted)
    }
  }
)

test('orders are the same in both, also planned ones', { skip }, async () => {
  const found = []
  for (const improved of [false, true]) {
    const { page, tick, select, go, orders } = clicks(await begin(), improved)
    const rest = () => {
      for (let i = 0; i < 3; i++) tick(true)
    }
    select()
    rest()
    page.fire('keydown', { code: 'ControlLeft', key: 'Control', ctrlKey: true })
    go(3000, { ctrlKey: true })
    rest()
    go(2000, { ctrlKey: true })
    rest()
    page.fire('keyup', { code: 'ControlLeft', key: 'Control' })
    go(1000)
    rest()
    found.push(orders())
  }
  assert.equal(found[0]!.length, 3)
  assert.deepEqual(found[1], found[0])
})

test(
  'only with improved gameplay, and under no menu, a click does not wait',
  { skip },
  async () => {
    const game = await begin()
    const { globals } = game
    const { page, controls } = clicks(game, true)
    page.fire('mousedown', { button: 0 })
    assert.equal(controls.hurries, true)
    globals.level_flags_1 ^= MENU_OPEN
    assert.equal(controls.hurries, false)
    globals.level_flags_1 ^= MENU_OPEN
    globals.session_flags_2 &= ~IMPROVED
    assert.equal(controls.hurries, false)
  }
)

test('a tap on a button waits until a picture has shown its press', { skip }, async () => {
  const { page, controls, tick, cover } = clicks(await begin(), true)
  const tap = () => {
    page.fire('mousedown', { button: 0 })
    page.fire('mouseup', { button: 0 })
    tick()
  }
  cover('panel')
  tap()
  assert.equal(controls.hurries, false)
  controls.draw!({ screen: { ratio: 1, scale: 1 } } as Moment)
  assert.equal(controls.hurries, true)
  tick()
  assert.equal(controls.hurries, false)
  // In the world there is nothing to see, and the release comes in the same tick
  cover()
  tap()
  assert.equal(controls.hurries, false)
})

test('every click counts at once and at its place, however many come', { skip }, async () => {
  const image = [{ address: 0, content: (await begin()).engine.bytes.slice() }]
  /** All commands with their places, when `next` runs after each click and `last` at the end. */
  function played(next: 'tick' | 'none', last: 'tick' | 'hear') {
    const game = new Game(readProgram())
    game.restore(image)
    const { page, controls, tick, tap, onHim, beside } = clicks(game, true)
    const sent: number[][] = []
    game.mod().hook('process_tribe_cmd', {
      before({ args: [tribe, packet] }) {
        const { data } = game.engine
        const all = [8, 10, 12].map(at => data.getUint16(packet! + at, true))
        if (tribe === game.player.address && all[2]) sent.push(all)
      },
    })
    const rest = () => {
      if (next === 'tick') for (let i = 0; i < 3; i++) tick()
    }
    const ctrl = { ctrlKey: true }
    tick()
    tap(onHim)
    rest()
    tap(beside(2000))
    rest()
    page.fire('keydown', { code: 'ControlLeft', key: 'Control', ...ctrl })
    tap(beside(1500), ctrl)
    rest()
    page.fire('keyup', { code: 'ControlLeft', key: 'Control' })
    tap(beside(1000))
    rest()
    if (last === 'tick') tick()
    else controls.hear!()
    assert.equal(controls.hurries, false)
    return sent
  }
  const wanted = played('tick', 'tick')
  // The brave, and three places
  assert.equal(new Set(wanted.map(String)).size, 4)
  assert.deepEqual(played('none', 'tick'), wanted)
  assert.deepEqual(played('none', 'hear'), wanted)
})

test('an order right after the key of a tab counts too', { skip }, async () => {
  const image = [{ address: 0, content: (await begin()).engine.bytes.slice() }]
  for (const ticks of [0, 1, 2])
    for (const last of ['tick', 'hear'])
      for (const held of [true, false]) {
        const game = new Game(readProgram())
        game.restore(image)
        const { page, controls, tick, tap, select, beside, orders } = clicks(game, true)
        select()
        page.fire('keydown', { code: 'Home', key: 'Home' })
        if (!held) page.fire('keyup', { code: 'Home', key: 'Home' })
        for (let i = 0; i < ticks; i++) tick()
        tap(beside(2000))
        if (last === 'hear') controls.hear!()
        // The key takes a tick, and its release too
        tick()
        tick()
        const name = `${ticks} ticks after the key, then ${last}, ${held ? 'held' : 'tapped'}`
        assert.equal(orders().length, 1, name)
      }
})

test('a recording holds that an order was carried out at once', { skip }, async () => {
  const game = await begin()
  const start = game.engine.bytes.slice()
  const { controls, tick, tap, select, go, dismiss, hold, beside } = clicks(game, true)
  const recorder = new Recorder(game, false)
  recorder.start()
  select()
  go(2000)
  dismiss()
  hold(beside(-1500), beside(1500), 4)
  // And one between two ticks
  tap(beside(2000))
  controls.hear!()
  for (let i = 0; i < 12; i++) tick(i % 3 === 0)
  const recording = recorder.result!
  const kinds = recording.moments.flatMap(({ during = [] }) => during.map(([kind]) => kind))
  assert.equal(kinds.filter(kind => kind === 'hurry').length, 4)
  const between = recording.moments.flatMap(({ before = [] }) => before.map(([kind]) => kind))
  assert.equal(between.filter(kind => kind === 'hurry').length, 1)
  const again = new Game(readProgram())
  again.restore([{ address: 0, content: start }])
  setUp(again, recording)
  const playback = new Playback(again, recording)
  while (playback.step());
  assert.equal(checksum(again), checksum(game))
})

test('a click on the map of the panel counts, however long it is', { skip }, async () => {
  const game = await begin()
  const start = game.engine.bytes.slice()
  /** For which lengths of a click, in ticks, the camera stays where it was. */
  const lost = (improved: boolean) =>
    [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(ticks => {
      const copy = new Game(readProgram())
      copy.restore([{ address: 0, content: start }])
      const { page, tick } = clicks(copy, improved)
      page.fire('pointermove', { clientX: 30, clientY: 60 })
      tick()
      const before = where(copy)
      page.fire('mousedown', { button: 0 })
      for (let i = 0; i < ticks; i++) tick()
      page.fire('mouseup', { button: 0 })
      for (let i = 0; i < 40; i++) tick()
      const { x, y } = where(copy)
      return x === before.x && y === before.y
    })
  assert.deepEqual(lost(true), [])
  // The original is like that. The engine sees the button down for one tick more
  assert.deepEqual(lost(false), [5])
})

test('Z, Y and the camera places go by the letter on a German keyboard', { skip }, async () => {
  const game = await begin()
  const { page, controls } = connect(game)
  const actions: number[] = []
  game.mod().hook('process_cmd', {
    before: call => void (call.args[0] && actions.push(call.args[0])),
  })
  for (const [code, key] of [
    ['KeyY', 'z'],
    ['KeyZ', 'y'],
    ['KeyX', 'x'],
    ['KeyC', 'c'],
    ['KeyV', 'v'],
  ] as const) {
    page.fire('keydown', { code, key })
    page.fire('keyup', { code })
    for (let i = 0; i < 3; i++) {
      controls.move(0.025)
      controls.aim()
      game.tick({ controls: () => controls.deliver() })
    }
  }
  // Y does nothing without a question
  assert.deepEqual(actions, [0x22, 0x23, 0x24, 0x25])
})

test('keys and drags move the camera as far as the original', { skip }, async t => {
  const game = await begin()
  const start = game.engine.bytes.slice()
  for (const [name, deed] of Object.entries(DEEDS)) {
    game.engine.bytes.set(start)
    const wanted = original(game, deed)
    for (const rate of [40, 60, 144]) {
      await t.test(`${name} at ${rate}`, () => {
        const copy = new Game(readProgram())
        copy.restore([{ address: 0, content: start }])
        const found = ours(copy, deed, rate)
        const far = Math.hypot(apart(found.x, wanted.x, 0x10000), apart(found.y, wanted.y, 0x10000))
        assert.ok(far < FAR, `${far} units`)
        assert.ok(apart(found.angle, wanted.angle, 2048) <= TURNED)
      })
    }
  }
})
