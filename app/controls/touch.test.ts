// Fingers have to end in what the mouse would have told the engine.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import type { Game } from '../../bridge/game.ts'
import {
  BUILDING_IN_HAND,
  LOCKED,
  MENU_OPEN,
  MOUSE_MODE,
  SELECTED,
  SPELL_IN_HAND,
  STATISTICS_OPEN,
  WON,
} from '../../bridge/situation.ts'
import type { Interface, Moment, Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'
import { createControls } from './controls.ts'
import { pretendFull, pretendPage } from './pretend.ts'

const [LEFT, RIGHT] = [0, 2]
const HELD = 1000
const [CTRL, ALT, SPACE, ESC] = ['1d', '38', '39', '1']
const PANEL = 100
/** Buttons for fingers from top to bottom, 100 units each. */
const BUTTONS = ['touch.add', 'touch.turn', 'touch.guard', 'touch.menu', 'touch.full', 'touch.chat']
/** A finger rests for longer than this. */
const LONG = 400
/** Somebody stands there. Fingers find him from around. */
const BRAVE = { x: 300, y: 200 }

interface Heard {
  what: string
  /** The place that the engine knows then. */
  at: string
}

/** A page with fingers and a mouse, and as much of the engine as the controls touch. */
function pretend(context: TestContext) {
  const { timers } = context.mock
  timers.enable({ apis: ['setTimeout'] })
  const browser = pretendPage()
  const page = { larger: false, above: 0 }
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
    typed_text: 0,
    menu_flags: 0,
    menu_pointer_on_row: 0,
    player_tribe: 0,
  }
  const player = { selected_count: 0, people: 0 }
  const bytes = new Uint8Array(2000)
  /** What is to be told when the engine sets a view. */
  let setsView: ((call: { args: number[] }) => void) | undefined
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
    mod: () => ({
      hook(name: string, { before }: { before: typeof setsView }) {
        if (name === 'change_display_setting') setsView = before
      },
      on() {},
    }),
    engine: {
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
      x < PANEL ? 'panel.buildings' : x > 600 ? BUTTONS[Math.floor(y / 100)] : undefined,
    // One button, in the middle of the panel
    near: (x: number, y: number, room: number) =>
      Math.hypot(x - 50, y - 300) < 16 + room ? { x: 50, y: 300 } : undefined,
    inPanel: () => undefined,
    ownRow: { takesKey: () => false },
    pressOwnRow: () => false,
    under: () => ({}),
    touch() {},
    movePage(way: number) {
      if (page.larger) page.above += way
      return page.larger
    },
  }
  const picture = {
    // The land lies flat, and a unit of the map is one of the screen
    pick: (x: number, y: number) =>
      Math.hypot(x - BRAVE.x, y + 8 - BRAVE.y) < 10 ? { person: 7 } : { ground: { x, y } },
    through: (x: number, y: number) => ({ x, y }),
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
    screen: { ratio: 1, scale: 1, seen: 1, width: 640, height: 480, panel: PANEL },
  } as Moment)

  let time = 1000
  const finger = (name: string, id: number, x: number, y: number) =>
    browser.fire(`pointer${name}`, {
      pointerType: 'touch',
      pointerId: id,
      button: 0,
      clientX: x,
      clientY: y,
      timeStamp: time,
    })
  return {
    browser,
    globals,
    player,
    controls,
    pulls,
    page,
    setView: (view: number) => setsView!({ args: [12, view, 1] }),
    down: (x: number, y: number, id = 1) => finger('down', id, x, y),
    move: (x: number, y: number, id = 1) => finger('move', id, x, y),
    up: (x: number, y: number, id = 1) => finger('up', id, x, y),
    blur() {
      browser.fire('blur')
      browser.fire('focus')
    },
    lost: (id = 1) => finger('cancel', id, 0, 0),
    wait(milliseconds: number) {
      time += milliseconds
      timers.tick(milliseconds)
    },
    mouse(name: 'down' | 'up' | 'move', x: number, y: number, which = LEFT) {
      browser.fire('pointermove', { pointerType: 'mouse', clientX: x, clientY: y })
      if (name !== 'move') browser.fire(`mouse${name}`, { button: which })
    },
    /** What the engine has heard since the last look, without a tick. */
    heardAtOnce: () => words(heard.splice(0)),
    /** Everything that the engine hears, tick by tick. */
    listen(ticks = 8) {
      heard = []
      for (let i = 0; i < ticks; i++) {
        controls.move(0.025)
        controls.aim()
        controls.deliver()
        // As every picture does
        void controls.fingers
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
  globals.pointer_tool = BUILDING_IN_HAND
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
  globals.pointer_tool = SELECTED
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
  lost()
  assert.equal(controls.fingers, true)
  assert.deepEqual(listen(), [])
  down(400, 250)
  move(450, 250)
  lost()
  assert.deepEqual(words(listen()), ['action 9a', 'action 99', 'action 9a'])
  mouse('down', 300, 300)
  assert.equal(controls.fingers, false)
  assert.deepEqual(listen(), [{ what: 'f0 down', at: '300 300' }])
})

test('the land is let go once a script or the menu takes the camera', context => {
  const { globals, down, move, up, listen, pulls } = pretend(context)
  down(400, 250)
  move(440, 280)
  listen(1)
  const before = pulls.length
  globals.level_flags_1 = LOCKED
  move(500, 300)
  assert.deepEqual(words(listen()), ['action 9a'])
  // Nor does the same finger go on afterwards
  globals.level_flags_1 = 0
  move(520, 300)
  up(520, 300)
  assert.deepEqual(listen(), [])
  assert.equal(pulls.length, before)
})

type Pretended = ReturnType<typeof pretend>
const INTERRUPTS: [string, (all: Pretended) => void][] = [
  ['the input is locked', ({ globals }) => (globals.level_flags_1 = LOCKED)],
  ['another window comes to the front', ({ blur }) => blur()],
]
for (const [what, interrupt] of INTERRUPTS)
  test(`a pinch ends in one of the views, also if ${what}`, context => {
    const all = pretend(context)
    const { down, move, up, listen } = all
    down(300, 250)
    down(400, 250, 2)
    // Beyond the first step, but not half way to the next view
    move(410, 250, 2)
    listen(1)
    move(430, 250, 2)
    assert.match(words(listen(1)).join(), /zoom -/)
    interrupt(all)
    listen(1)
    up(300, 250)
    up(430, 250, 2)
    assert.equal(words(listen(12)).at(-1), 'view 0')
  })

test('a pinch gives way to a view that the engine sets meanwhile', context => {
  const { down, move, up, listen, setView } = pretend(context)
  down(300, 250)
  down(400, 250, 2)
  move(410, 250, 2)
  listen(1)
  move(430, 250, 2)
  listen(1)
  up(300, 250)
  up(430, 250, 2)
  assert.match(words(listen(2)).join(), /zoom -/)
  setView(2)
  assert.deepEqual(listen(), [])
})

test('a building is turned and the menu opens while Ctrl waits', context => {
  const { globals, down, up, listen } = pretend(context)
  globals.pointer_tool = BUILDING_IN_HAND
  const tap = (y: number) => {
    down(620, y, 3)
    up(620, y, 3)
    return words(listen())
  }
  assert.deepEqual(tap(50), [`${CTRL} down`])
  assert.deepEqual(tap(150), [`${CTRL} up`, `${SPACE} down`, `${SPACE} up`, `${CTRL} down`])
  assert.deepEqual(tap(350), [`${CTRL} up`, `${ESC} down`, `${ESC} up`])
})

test('three fingers that tap let nobody go', context => {
  const { down, up, listen } = pretend(context)
  for (const id of [1, 2, 3]) down(300 + 40 * id, 250, id)
  for (const id of [1, 2, 3]) up(300 + 40 * id, 250, id)
  assert.ok(words(listen()).every(what => what.startsWith('action')))
})

test('a page that is larger than the window moves under the finger, and a tap takes a row', context => {
  const { globals, page, down, move, up, listen } = pretend(context)
  globals.level_flags_1 = MENU_OPEN
  page.larger = true
  down(300, 250)
  move(300, 220)
  move(300, 200)
  up(300, 200)
  assert.equal(page.above, 50)
  assert.deepEqual(listen(), [])
  down(300, 250)
  up(300, 250)
  assert.deepEqual(words(listen()), ['f0 down', 'f0 up'])
})

test('the page fills the screen if a finger has gone down on that button', context => {
  const { down, up, listen } = pretend(context)
  const { asked } = pretendFull()
  // A film was here when it went down, and the film has kept that
  up(620, 450)
  assert.deepEqual(asked, [])
  down(620, 450)
  up(620, 450)
  assert.deepEqual(asked, ['in'])
  // Another film, and a browser that gives fingers the same number again
  up(620, 450)
  assert.deepEqual(asked, ['in'])
  assert.deepEqual(listen(), [])
})

/** What a browser tells of a pen. `touches`: as on a tablet, where a click only comes at the end. */
function penOf({ browser, wait }: ReturnType<typeof pretend>, touches: boolean) {
  let place = {}
  const pointer = (name: string, buttons: number) =>
    browser.fire(name, { pointerType: 'pen', pointerId: 5, button: 0, buttons, ...place })
  /** The browser makes a click, if nobody is against it. */
  let clicks = !touches
  const click = (name: string) => clicks && browser.fire(name, { button: LEFT })
  const touch = (name: string) => {
    if (!touches) return
    const before = browser.prevented()
    browser.fire(name, { cancelable: true })
    clicks &&= browser.prevented() === before
  }
  return {
    move(x: number, y: number, buttons = 1) {
      place = { clientX: x, clientY: y }
      pointer('pointermove', buttons)
    },
    down(x: number, y: number) {
      place = { clientX: x, clientY: y }
      pointer('pointerdown', 1)
      clicks = true
      touch('touchstart')
      if (!touches) click('mousedown')
    },
    up() {
      pointer('pointerup', 0)
      touch('touchend')
      if (touches) click('mousedown')
      click('mouseup')
      wait(1000)
    },
  }
}

test('a pen is a finger where the browser makes touches of it, else a mouse', context => {
  const page = pretend(context)
  const { controls, mouse, down, up, listen } = page
  const click = ['f0 down', 'f0 up']
  const tablet = penOf(page, true)
  const tap = (pen: typeof tablet) => {
    pen.down(400, 270)
    // Whatever the page looks like, it stays like this until the click is there
    const before = controls.fingers
    pen.up()
    assert.equal(controls.fingers, before)
    const heard = listen()
    assert.deepEqual([words(heard), heard[0]!.at], [click, '400 270'])
    return before
  }
  down(400, 250)
  up(400, 250)
  listen()
  assert.equal(tap(tablet), true)
  mouse('move', 300, 60)
  assert.equal(controls.fingers, false)
  tablet.move(400, 270, 0)
  assert.equal(controls.fingers, true)
  assert.equal(tap(tablet), true)
  // It moves the land, as a finger
  tablet.down(400, 250)
  tablet.move(440, 250)
  tablet.up()
  assert.deepEqual(words(listen()), ['action 9a', 'action 99', 'action 9a'])
})

for (const type of ['finger', 'pen'])
  test(`the page stays one for the mouse until the first tap of a ${type} has counted`, context => {
    const page = pretend(context)
    const { controls, mouse, down, up, listen } = page
    const pen = penOf(page, true)
    // The browser has made touches of it before
    pen.down(400, 250)
    pen.up()
    listen()
    mouse('move', 300, 60)
    assert.equal(controls.fingers, false)
    if (type === 'pen') pen.down(400, 270)
    else down(400, 270)
    listen()
    assert.equal(controls.fingers, false)
    // Another one comes and goes meanwhile
    down(500, 270, 2)
    up(500, 270, 2)
    assert.equal(controls.fingers, false)
    if (type === 'pen') pen.up()
    else up(400, 270)
    assert.equal(controls.fingers, true)
  })

test('a finger that the system takes, or that is forgotten, does not hold the page', context => {
  const { controls, mouse, down, lost, blur } = pretend(context)
  for (const ends of [lost, blur]) {
    mouse('move', 300, 60)
    assert.equal(controls.fingers, false)
    down(400, 270)
    assert.equal(controls.fingers, false)
    ends()
    assert.equal(controls.fingers, true)
  }
})

for (const touches of [false, true])
  test(`a pen that hovers over a page for the mouse clicks like one${touches ? ' on a tablet too' : ''}`, context => {
    const page = pretend(context)
    const { controls, listen } = page
    const pen = penOf(page, touches)
    pen.move(400, 270, 0)
    pen.down(400, 270)
    pen.move(401, 270)
    assert.equal(controls.fingers, false)
    pen.up()
    assert.equal(controls.fingers, false)
    assert.deepEqual(words(listen()), ['f0 down', 'f0 up'])
    // From now on it is known
    pen.move(400, 270, 0)
    assert.equal(controls.fingers, touches)
  })

test('a pen on a page for fingers counts once, also if the browser makes clicks at once', context => {
  const page = pretend(context)
  const { controls, down, up, listen } = page
  down(400, 250)
  up(400, 250)
  listen()
  const pen = penOf(page, false)
  pen.down(400, 270)
  assert.equal(controls.fingers, true)
  pen.up()
  assert.deepEqual(words(listen()), ['f0 down', 'f0 up'])
  pen.move(400, 270, 0)
  assert.equal(controls.fingers, false)
})

/** The fields for the keyboard on the glass: how many there are, and were made. */
function countFields() {
  const fields = { now: 0, made: 0 }
  Object.assign(document, {
    body: {
      append() {
        fields.now++
        fields.made++
      },
    },
    createElement: () => ({
      style: {},
      setAttribute() {},
      addEventListener() {},
      focus() {},
      blur() {},
      remove: () => fields.now--,
    }),
  })
  return fields
}

test('the field for the keyboard on the glass goes once a mouse moves', context => {
  const { globals, down, up, mouse, listen } = pretend(context)
  const fields = countFields()
  globals.typed_text = 1
  down(400, 250)
  up(400, 250)
  listen()
  assert.equal(fields.now, 1)
  mouse('move', 300, 60)
  listen()
  assert.equal(fields.now, 0)
})

test('only a tap that ends the typing of a name keeps the keyboard on the glass', context => {
  const { globals, down, up, listen } = pretend(context)
  const fields = countFields()
  const tap = () => {
    down(400, 250)
    up(400, 250)
  }
  // A key was the last in this menu, then the pointer counts again
  Object.assign(globals, { menu_flags: 0, menu_pointer_on_row: 1 })
  tap()
  listen(1)
  globals.menu_flags = MOUSE_MODE
  listen()
  assert.equal(fields.made, 0)

  // A tap from one name to the next
  globals.typed_text = 1
  tap()
  listen(1)
  assert.equal(fields.now, 1)
  globals.typed_text = 0
  listen(1)
  assert.equal(fields.now, 1)
  listen()
  assert.equal(fields.now, 0)
  assert.equal(fields.made, 1)
})

test('a tap goes on after the end of a mission', context => {
  const { globals, down, up, listen } = pretend(context)
  globals.session_flags = WON
  down(400, 250)
  up(400, 250)
  globals.level_flags_1 = STATISTICS_OPEN
  down(400, 250)
  up(400, 250)
  const space = [`${SPACE} down`, `${SPACE} up`]
  assert.deepEqual(words(listen()), [...space, ...space])
})

test('a finger that rests on the button of the menu asks for the statistics', context => {
  const { down, up, wait, listen } = pretend(context)
  down(620, 350)
  wait(LONG)
  up(620, 350)
  assert.deepEqual(words(listen()), ['1f down', '1f up'])
})

test('the button of the chat counts as the finger comes up, before any tick', context => {
  const { down, up, lost, listen, heardAtOnce } = pretend(context)
  heardAtOnce()
  down(620, 550)
  assert.deepEqual(heardAtOnce(), [])
  up(620, 550)
  assert.deepEqual(heardAtOnce(), ['action 5f'])
  down(620, 550)
  lost()
  assert.deepEqual(words(listen()), [])
})
