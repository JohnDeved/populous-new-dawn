// Fingers have to end in what the mouse would have told the rules.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import type { Game } from '../../game/game.ts'
import type { Interface, Moment, Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'
import { createControls } from './controls.ts'
import { pretendPage } from './pretend.ts'

const [LEFT, RIGHT] = [0, 2]
const [HUT_IN_HAND, SPELL_IN_HAND, HELD] = [7, 13, 1000]
const [CTRL, ALT, SPACE] = ['1d', '38', '39']
const PANEL = 100
/** A finger rests for longer than this. */
const LONG = 400
/** Somebody stands there. Fingers find him from around. */
const BRAVE = { x: 300, y: 200 }

interface Heard {
  what: string
  /** The place that the rules know then. */
  at: string
}

/** A page with fingers and a mouse, and as much of the rules as the controls touch. */
function pretend(context: TestContext) {
  const { timers } = context.mock
  timers.enable({ apis: ['setTimeout'] })
  const page = pretendPage()
  const globals = {
    interface_state: 2,
    level_flags_1: 0,
    message_box_state: 0,
    draw_mode: 0,
    pointer_tool: 0,
    view_change_left: 0,
    vconfig_index_start: 0,
    camera_drag: 0,
    session_flags: 0,
    player_tribe: 0,
  }
  const player = { selected_count: 0, people: 0 }
  const bytes = new Uint8Array(2000)
  let place = ''
  let heard: Heard[] = []
  const hear = (what: string) => void heard.push({ what, at: place })
  const button = (code: number, down: boolean) => {
    bytes[HELD + code] = Number(down)
    hear(`${code.toString(16)} ${down ? 'down' : 'up'}`)
  }
  const brave = { id: 7, tribe: 0, ...BRAVE, height: 0 }
  const game = {
    globals,
    player,
    mod: () => ({ hook() {}, on() {} }),
    rules: {
      bytes,
      address: (name: string) => ({ keys_held: HELD, keys_down: 1300, keys_up: 1600 })[name],
      call: (name: string, ...given: number[]) => {
        if (name === 'camera_config') hear(`zoom ${given[0]}`)
        if (name === 'change_display_setting') hear(`view ${given[1]}`)
        return 0
      },
    },
    list: () => [],
    each: (visit: (one: object) => void) => visit(brave),
    point: ({ screen }: { screen: { x: number; y: number } }) =>
      (place = `${screen.x} ${screen.y}`),
    action: (number: number) => hear(`action ${number.toString(16)}`),
    key: button,
    mouse: button,
  }
  const pulls: number[][] = []
  const interfaces = {
    at: (x: number, y: number) =>
      x < PANEL ? 'panel.buildings' : x > 600 ? (y < 100 ? 'touch.add' : 'touch.guard') : undefined,
    // One button, in the middle of the panel
    near: (x: number, y: number, room: number) =>
      Math.hypot(x - 50, y - 300) < 16 + room ? { x: 50, y: 300 } : undefined,
    inPanel: () => undefined,
    under: () => ({}),
    touch() {},
  }
  const picture = {
    // The land lies flat, and a unit of the map is one of the screen
    pick: (x: number, y: number) =>
      Math.hypot(x - BRAVE.x, y + 8 - BRAVE.y) < 10 ? { person: 7 } : { ground: { x, y } },
    project: (x: number, y: number, _height: number, found = { x: 0, y: 0 }) =>
      Object.assign(found, { x, y }),
  }
  const camera = {
    seen: { x: 0, y: 0, angle: 0 },
    mission() {},
    move() {},
    pull: (_dt: number, ...given: number[]) => void pulls.push(given),
  }
  const controls = createControls(
    game as unknown as Game,
    picture as unknown as Picture,
    interfaces as unknown as Interface,
    camera as unknown as CameraMan
  )
  controls.mission!()
  controls.draw!({
    screen: { ratio: 1, scale: 1, width: 640, height: 480, panel: PANEL },
  } as Moment)

  let time = 1000
  const finger = (name: string, id: number, x: number, y: number) =>
    page.fire(`pointer${name}`, {
      pointerType: 'touch',
      pointerId: id,
      clientX: x,
      clientY: y,
      timeStamp: time,
    })
  return {
    globals,
    player,
    controls,
    pulls,
    down: (x: number, y: number, id = 1) => finger('down', id, x, y),
    move: (x: number, y: number, id = 1) => finger('move', id, x, y),
    up: (x: number, y: number, id = 1) => finger('up', id, x, y),
    lost: (id = 1) => finger('cancel', id, 0, 0),
    wait(milliseconds: number) {
      time += milliseconds
      timers.tick(milliseconds)
    },
    mouse(name: 'down' | 'up' | 'move', x: number, y: number, which = LEFT) {
      page.fire('pointermove', { pointerType: 'mouse', clientX: x, clientY: y })
      if (name !== 'move') page.fire(`mouse${name}`, { button: which })
    },
    /** Everything that the rules hear, tick by tick. */
    listen(ticks = 8) {
      heard = []
      for (let i = 0; i < ticks; i++) {
        controls.move(0.025)
        controls.aim()
        controls.deliver()
      }
      return heard
    },
  }
}
const words = (heard: Heard[]) => heard.map(({ what }) => what)

test('a tap is a click', context => {
  const { mouse, down, up, listen } = pretend(context)
  mouse('down', 400, 250)
  mouse('up', 400, 250)
  const clicks = listen()
  assert.deepEqual(words(clicks), ['f0 down', 'f0 up'])
  down(400, 250)
  up(400, 250)
  assert.deepEqual(listen(), clicks)
})

test('a tap beside somebody means him, but not if people are selected and he is one of them', context => {
  const { down, up, listen, player } = pretend(context)
  const [x, y] = [BRAVE.x + 18, BRAVE.y - 8]
  const placeOfTap = () => {
    down(x, y)
    up(x, y)
    return listen()[0]!.at
  }
  assert.equal(placeOfTap(), `${BRAVE.x} ${BRAVE.y - 8}`)
  player.selected_count = 1
  assert.equal(placeOfTap(), `${x} ${y}`)
})

test('two fingers tap: the right button', context => {
  const { mouse, down, up, listen } = pretend(context)
  mouse('down', 400, 250, RIGHT)
  mouse('up', 400, 250, RIGHT)
  const clicks = listen()
  down(380, 250)
  down(420, 250, 2)
  up(380, 250)
  up(420, 250, 2)
  assert.deepEqual(
    listen().filter(({ what }) => what.startsWith('f')),
    clicks
  )
})

test('a finger that rests inspects, and draws a box once it moves', context => {
  const { down, move, up, wait, listen } = pretend(context)
  down(400, 250)
  wait(LONG)
  assert.deepEqual(listen(), [{ what: 'f1 down', at: '400 250' }])
  move(450, 300)
  const begins = listen()
  // The right button comes up on an empty corner of the panel, so nobody is let go
  assert.deepEqual(begins, [
    { what: 'action 73', at: '1 478' },
    { what: 'f1 up', at: '1 478' },
    { what: 'f0 down', at: '400 250' },
  ])
  up(450, 300)
  assert.deepEqual(listen(), [{ what: 'f0 up', at: '450 300' }])
})

test('one finger that moves holds the land', context => {
  const { down, move, up, listen, pulls } = pretend(context)
  down(400, 250)
  move(440, 280)
  assert.deepEqual(words(listen(1)), ['action 9a', 'action 99'])
  // The point under the finger goes with it, so the camera goes the other way
  const [x, y, turn] = pulls[0]!
  assert.ok(Math.abs(x!) < 0.1 && Math.abs(y!) < 0.1 && turn === 0)
  move(450, 300)
  listen(1)
  assert.deepEqual(pulls.at(-1)!.map(Math.round), [-10, -20, 0])
  up(450, 300)
  assert.deepEqual(words(listen()), ['action 9a'])
})

test('a second finger joins one that has rested', context => {
  const { down, move, wait, listen, pulls, controls } = pretend(context)
  down(300, 250)
  wait(LONG)
  down(400, 250, 2)
  assert.deepEqual(words(listen()), ['f1 down', 'action 73', 'f1 up', 'action 9a', 'action 99'])
  move(450, 250, 2)
  controls.move(0.025)
  assert.equal(Math.round(pulls.at(-1)![0]!), -25)
})

test('two fingers turn the view after 8 degrees, and zoom', context => {
  const { down, move, listen, pulls, controls } = pretend(context)
  down(300, 250)
  down(400, 250, 2)
  move(400, 255, 2)
  controls.move(0.025)
  assert.equal(pulls.at(-1)![2], 0)
  move(400, 290, 2)
  controls.move(0.025)
  // Clockwise fingers turn the land that way, and the camera the other way
  const way = Math.atan2(40, 100) - (8 * Math.PI) / 180
  assert.ok(Math.abs(pulls.at(-1)![2]! + (way * 1024) / Math.PI) < 1e-6)
  listen()
  move(500, 250, 2)
  controls.move(0.025)
  move(600, 250, 2)
  assert.ok(words(listen()).some(what => /^zoom -\d/.test(what)))
})

test('a building stands above the finger, is turned by another one and placed by letting go', context => {
  const { globals, down, move, up, wait, listen } = pretend(context)
  globals.pointer_tool = HUT_IN_HAND
  down(300, 300)
  move(400, 350)
  wait(LONG)
  assert.deepEqual(listen(), [])
  down(200, 100, 2)
  up(200, 100, 2)
  assert.deepEqual(words(listen()), [`${SPACE} down`, `${SPACE} up`])
  up(400, 350)
  assert.deepEqual(listen(), [
    { what: 'f0 down', at: '400 306' },
    { what: 'f0 up', at: '400 306' },
  ])
})

test('from the button straight to the land, and back to the panel to put it away', context => {
  const { globals, down, move, up, listen } = pretend(context)
  down(55, 305)
  move(200, 300)
  assert.deepEqual(listen(), [
    { what: 'f0 down', at: '50 300' },
    { what: 'f0 up', at: '50 300' },
  ])
  globals.pointer_tool = SPELL_IN_HAND
  move(300, 300)
  move(60, 300)
  up(60, 300)
  assert.deepEqual(listen(), [
    { what: 'f1 down', at: '300 256' },
    { what: 'f1 up', at: '300 256' },
  ])
})

test('a button for Ctrl counts for the next tap, or as long as a finger holds it', context => {
  const { globals, down, up, wait, listen } = pretend(context)
  globals.pointer_tool = 0xc
  down(620, 50, 3)
  up(620, 50, 3)
  assert.deepEqual(words(listen()), [`${CTRL} down`])
  down(400, 250)
  up(400, 250)
  assert.deepEqual(words(listen()), ['f0 down', 'f0 up', `${CTRL} up`])

  down(620, 200, 3)
  for (let i = 0; i < 2; i++) {
    down(400, 250)
    up(400, 250)
  }
  wait(1000)
  up(620, 200, 3)
  assert.deepEqual(words(listen(12)), [
    `${CTRL} down`,
    `${ALT} down`,
    'f0 down',
    'f0 up',
    'f0 down',
    'f0 up',
    `${CTRL} up`,
    `${ALT} up`,
  ])
})

test('what the system takes away does nothing, and mouse and fingers take turns', context => {
  const { mouse, down, move, lost, listen, controls } = pretend(context)
  down(400, 250)
  assert.equal(controls.fingers, true)
  lost()
  assert.deepEqual(listen(), [])
  down(400, 250)
  move(450, 250)
  lost()
  assert.deepEqual(words(listen()), ['action 9a', 'action 99', 'action 9a'])
  mouse('down', 300, 300)
  assert.equal(controls.fingers, false)
  assert.deepEqual(listen(), [{ what: 'f0 down', at: '300 300' }])
})
