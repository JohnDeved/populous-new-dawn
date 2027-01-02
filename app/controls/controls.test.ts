// What the browser reports, and what the engine hears of it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game, Pointed } from '../../bridge/game.ts'
import {
  DEMO_SHOWS,
  LOCKED,
  MAIN_MENU,
  MENU_OPEN,
  MENUS,
  TITLE_PAGE,
} from '../../bridge/situation.ts'
import type { Interface, Moment, Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'
import { createControls } from './controls.ts'
import { Field, pretendFull, pretendPage } from './pretend.ts'
import { DRAG_END, DRAG_START } from './touch.ts'

const [END, NEARER, HIGHER, HOME] = [0x9a, 0x2a, 0x2b, 0x96]
const [LEFT, MIDDLE, RIGHT] = [0, 1, 2]
const [UP, FORWARD, HELD] = [0xc8, 1, 1000]
const OFF_MAP = 300

/** As they stand in the original's table. */
const LETTERS = 'p-+ynmbdsg123456hlZXCV '
const row = (key: string) => ({ key: key.charCodeAt(0), events: 0x11, gate: 0 })

/** A page, and as much of the engine as the controls touch. */
function pretend(size = { width: 640, height: 480 }, refuses = false) {
  const browser = pretendPage(refuses)
  const page = pretendFull()
  Object.assign(globalThis, { innerWidth: size.width, innerHeight: size.height })
  const globals = {
    level_flags_1: 0,
    draw_mode: 0,
    pointer_tool: 0,
    view_change_left: 0,
    transition_pictures: 30,
    camera_drag: 0,
    session_flags: 0,
    interface_state: 2,
    interface_state_3: 3,
    typed_text: 0,
    menu_flags: 0,
    menu_pointer_on_row: 0,
    menu: 0,
    demo_flags: 0,
  }
  const hooks: Record<string, (call: object) => void> = {}
  const told: Record<string, (...given: number[]) => void> = {}
  const bytes = new Uint8Array(2000)
  /** It takes the wheel for itself. */
  const book = { open: false }
  let heard: unknown[] = []
  let last: Pointed | undefined
  const game = {
    globals,
    mod: () => ({
      hook: (name: string, { before }: { before(call: object): void }) => (hooks[name] = before),
      on: (name: string, listener: () => void) => (told[name] = listener),
    }),
    engine: {
      bytes,
      address: (name: string) => ({ keys_held: HELD, keys_down: 1300, keys_up: 1600 })[name],
      call(name: string) {
        if (name === 'run_held_key_bindings' && bytes[HELD + UP]) {
          hooks.merge_camera_input!({ args: [2, FORWARD] })
        }
        if (name === 'forget_input') heard.push('forget')
        if (name === 'enter_spell_placement') heard.push('spell')
        // It has a place, and a shot
        return { spell_order: 8, spell_button_state: 3 }[name] ?? 0
      },
    },
    // The page of the spells can be opened
    list: (name: string) => (name === 'buttons' ? [{ id: 38, enabled: 1 }] : [...LETTERS].map(row)),
    state: { game_flags: 0 },
    player: { people: 0 },
    point(pointed: Pointed) {
      last = pointed
      heard.push([pointed.screen.x, pointed.screen.y])
    },
    action: (...given: number[]) => heard.push(`action ${given.join(' ')}`),
    key: (code: number, down: boolean) =>
      heard.push(`${code.toString(16)} ${down ? 'down' : 'up'}`),
    mouse(code: number, down: boolean) {
      bytes[HELD + code] = Number(down)
      heard.push(`${code.toString(16)} ${down ? 'down' : 'up'}`)
    },
  }
  const moves: number[][] = []
  const picture = {
    pick: (x: number, y: number) => ({ person: x, ground: { x, y } }),
    through: (x: number, y: number) => ({ x, y }),
  } as unknown as Picture
  const camera = {
    isFar: false,
    mission: () => {},
    move: (...given: number[]) => void moves.push(given.slice(1)),
  }
  const controls = createControls(
    game as unknown as Game,
    picture,
    {
      at: (x: number) => (x < 100 ? 'panel' : x > 610 && x < 640 ? 'touch.full' : undefined),
      near: () => undefined,
      touch() {},
      inPanel: () => undefined,
      ownRow: { takesKey: () => false },
      pressOwnRow: () => false,
      under: () => ({}),
      wheel: (by: number, notches: number) =>
        book.open && heard.push(`scroll ${by} ${notches}`) > 0,
    } as unknown as Interface,
    camera as unknown as CameraMan
  )
  controls.mission!()
  controls.draw!({ screen: { ratio: 1, scale: 1, seen: 1, ...size } } as Moment)
  return {
    ...browser,
    page,
    book,
    camera,
    globals,
    picture,
    controls,
    told: (name: string, ...given: number[]) => told[name]!(...given),
    at: (x: number, y: number) => browser.fire('pointermove', { clientX: x, clientY: y }),
    key(code: string, key: string, more: object = {}) {
      browser.fire('keydown', { code, key, ...more })
      browser.fire('keyup', { code, key, ...more })
    },
    /** One picture with a tick. Gives what the engine hears in it, first the place. */
    tick() {
      controls.move(0.025)
      controls.aim()
      controls.deliver()
      const all = heard
      heard = []
      return all
    },
    moves: () => moves.at(-1)!,
    pointed: () => last!,
  }
}

const actions = (heard: unknown[]) =>
  heard
    .filter(one => typeof one === 'string' && one.startsWith('action '))
    .map(one => parseInt((one as string).slice(7)))

test('clicks keep their order and their places, one place in a tick', () => {
  const { fire, at, tick } = pretend()
  at(200, 100)
  fire('mousedown', { button: LEFT })
  fire('mouseup', { button: LEFT })
  at(300, 200)
  fire('mousedown', { button: LEFT })
  fire('keydown', { code: 'Space', key: ' ' })
  at(400, 300)
  // A press lasts for a tick at least
  assert.deepEqual(tick(), [[200, 100], 'f0 down'])
  assert.deepEqual(tick(), [[200, 100], 'f0 up'])
  assert.deepEqual(tick(), [[300, 200], 'f0 down', '39 down'])
  assert.deepEqual(tick(), [[400, 300]])
})

test('a click in a menu stays down until it has ended the typing before it', () => {
  const { fire, at, tick, globals } = pretend()
  const click = () => {
    at(200, 100)
    fire('mousedown', { button: LEFT })
    fire('mouseup', { button: LEFT })
  }
  // The last letter has switched to the keys. Then the pointer counts, and then no text is typed
  Object.assign(globals, { typed_text: 1, menu_pointer_on_row: 1 })
  click()
  assert.deepEqual(tick(), [[200, 100], 'f0 down'])
  globals.menu_flags = 0x20
  assert.deepEqual(tick(), [[200, 100]])
  globals.typed_text = 0
  assert.deepEqual(tick(), [[200, 100]])
  globals.typed_text = 1
  assert.deepEqual(tick(), [[200, 100], 'f0 up'])
  // Where it changes nothing it is as short as elsewhere
  click()
  assert.deepEqual(tick(), [[200, 100], 'f0 down'])
  assert.deepEqual(tick(), [[200, 100], 'f0 up'])
})

test('a selection box ends at the pointer, and after the release where that was', () => {
  const { fire, at, tick, camera, controls, globals, picture } = pretend()
  at(200, 100)
  fire('mousedown', { button: LEFT })
  tick()
  controls.move(0.004)
  assert.equal(picture.boxEnd, undefined)
  globals.pointer_tool = 9
  at(300, 200)
  controls.move(0.004)
  assert.deepEqual(picture.boxEnd, { x: 300, y: 200 })
  // Nothing gets orders on the whole world, so there the engine does not hear of the ground
  camera.isFar = true
  controls.move(0.004)
  assert.equal(picture.boxEnd, undefined)
  camera.isFar = false
  fire('mouseup', { button: LEFT })
  at(400, 300)
  controls.move(0.004)
  assert.deepEqual(picture.boxEnd, { x: 300, y: 200 })
})

test('keys go by letter, those that move by place', () => {
  const { key, tick, controls, globals } = pretend()
  const heard = (...given: Parameters<typeof key>) => {
    key(...given)
    const down = tick()[1] as string | undefined
    tick()
    return down?.split(' ')[0]
  }
  assert.equal(heard('KeyW', 'w'), '48')
  assert.equal(heard('KeyS', 'S'), '50')
  // Statistics and scatter
  assert.equal(heard('KeyI', 'i'), '1f')
  assert.equal(heard('KeyR', 'r'), '20')
  // German: Z and Y have changed places, and + stands elsewhere
  assert.equal(heard('KeyY', 'z'), '2c')
  assert.equal(heard('KeyZ', 'y'), '15')
  assert.equal(heard('BracketRight', '+'), 'd')
  assert.equal(heard('BracketRight', '*'), 'd')
  assert.equal(heard('Slash', '_'), 'c')
  // Swedish
  assert.equal(heard('Minus', '?'), 'd')
  // Dvorak
  assert.equal(heard('KeyB', 'x'), '2d')
  assert.equal(heard('KeyI', 'c'), '2e')
  assert.equal(heard('Period', 'v'), '2f')
  // French: Z lies where W is, so its function goes to the place where Z was
  assert.equal(heard('KeyW', 'z'), '48')
  assert.equal(heard('KeyZ', 'w'), '2c')
  assert.equal(heard('Digit6', '-'), '7')
  // Greek
  assert.equal(heard('KeyH', 'η'), '23')
  assert.equal(heard('KeyI', 'ι'), '1f')
  assert.equal(heard('KeyR', 'ρ'), '20')
  key('KeyT', 'τ')
  assert.deepEqual(actions(tick()), [HOME])
  tick()
  // Dvorak
  key('KeyK', 't')
  assert.deepEqual(actions(tick()), [HOME])
  tick()
  assert.equal(heard('Tab', 'Tab'), undefined)
  assert.equal(heard('NumpadDivide', '/'), undefined)
  // In the menus before a game it leads into a list
  const { interface_state: screen } = globals
  globals.interface_state = MENUS
  assert.equal(heard('Tab', 'Tab'), 'f')
  globals.interface_state = screen
  // Any key ends the Rolling Demo, but for the browser's own two
  globals.demo_flags = DEMO_SHOWS
  assert.equal(heard('Tab', 'Tab'), 'f')
  assert.equal(heard('NumpadDivide', '/'), 'f')
  assert.equal(heard('IntlBackslash', '<'), 'f')
  assert.equal(heard('F5', 'F5'), undefined)
  assert.equal(heard('F11', 'F11'), undefined)
  globals.demo_flags = 0

  controls.originalKeys = true
  assert.equal(heard('KeyS', 's'), '1f')
  assert.equal(heard('KeyD', 'd'), '20')
  assert.equal(heard('KeyS', 'σ'), '1f')
  assert.equal(heard('KeyI', 'i'), '17')
  controls.originalKeys = false
  assert.equal(heard('KeyS', 's'), '50')
})

test('the browser keeps its own keys, and those that the player needs are ours', () => {
  const { key, prevented } = pretend()
  key('F5', 'F5')
  key('KeyC', 'c', { ctrlKey: true })
  const before = prevented()
  key('KeyS', 's', { ctrlKey: true })
  key('Tab', 'Tab')
  key('Space', ' ')
  // Going down and coming up
  assert.deepEqual([before, prevented() - before], [1, 5])
})

test('F is the full screen on every keyboard, and nobody else hears of it', () => {
  const { fire, key, tick, globals, page, media } = pretend()
  let film = 0
  addEventListener('keydown', () => film++, true)
  key('KeyF', 'f')
  assert.deepEqual([page.asked, film], [['in'], 0])
  key('KeyF', 'F')
  // Russian, Greek and Dvorak
  key('KeyF', 'а')
  key('KeyF', 'φ')
  key('KeyY', 'f')
  assert.deepEqual(page.asked, ['in', 'out', 'in', 'out', 'in'])
  globals.level_flags_1 = LOCKED
  key('KeyF', 'f')
  assert.equal(page.asked.length, 6)
  // The browser searches, a held key repeats, and a text is typed
  key('KeyF', 'f', { ctrlKey: true })
  key('KeyF', 'f', { altKey: true })
  key('KeyF', 'f', { metaKey: true })
  key('KeyF', 'f', { repeat: true })
  fire('keydown', { code: 'KeyF', key: 'f', target: new Field('input') })
  globals.typed_text = 1
  key('KeyF', 'f')
  assert.equal(page.asked.length, 6)
  // On its own F11 the browser does not let us out, so F goes in
  globals.typed_text = 0
  media.matches = true
  key('KeyF', 'f')
  assert.equal(page.asked.at(-1), 'in')
  tick()
})

test('the button of the full screen takes the mouse, and the engine hears nothing', () => {
  const { fire, at, tick, page } = pretend()
  const click = (from: number, to: number, button = LEFT) => {
    at(from, 200)
    fire('pointerdown', { pointerId: 1, button, clientX: from, clientY: 200 })
    fire('mousedown', { button })
    at(to, 200)
    fire('pointerup', { pointerId: 1, button, clientX: to, clientY: 200 })
    fire('mouseup', { button })
    return [...tick(), ...tick()].filter(one => typeof one === 'string')
  }
  assert.deepEqual([click(625, 625), page.asked], [[], ['in']])
  // It slides away, or on to it
  assert.deepEqual([click(625, 300), page.asked], [[], ['in']])
  assert.deepEqual([click(300, 625), page.asked], [['f0 down', 'f0 up'], ['in']])
  for (const button of [MIDDLE, RIGHT]) click(625, 625, button)
  assert.deepEqual(page.asked, ['in'])
})

test('the first tap on the title page of a phone fills the screen, once in a visit', () => {
  const { fire, page, globals } = pretend()
  Object.assign(globals, { interface_state: MENUS, menu: 20 })
  const tap = (pointerType = 'touch') => {
    const finger = { pointerId: 1, pointerType, clientX: 300, clientY: 200 }
    fire('pointerdown', finger)
    fire('pointerup', finger)
  }
  tap()
  Object.assign(globalThis, { screen: { width: 390, height: 844 } })
  tap('mouse')
  globals.menu = MAIN_MENU
  tap()
  assert.deepEqual(page.asked, [])
  globals.menu = TITLE_PAGE
  // A film was here when the finger went down
  fire('pointerup', { pointerId: 1, pointerType: 'touch', clientX: 300, clientY: 200 })
  assert.deepEqual(page.asked, [])
  tap()
  assert.deepEqual(page.asked, ['in'])
  // The player leaves it by a gesture
  Object.assign(document, { fullscreenElement: null })
  tap()
  assert.deepEqual(page.asked, ['in'])
})

test('keys belong to the text that is typed', () => {
  const { fire, key, tick, globals, moves, prevented } = pretend()
  fire('keydown', { code: 'KeyW', key: 'w', target: new Field('input') })
  assert.deepEqual([tick().length, prevented()], [1, 0])
  globals.pointer_tool = 4
  key('KeyW', 'w')
  key('KeyF', 'f')
  assert.deepEqual(
    [...tick(), ...tick(), ...tick()].filter(one => typeof one === 'string'),
    ['11 down', '11 up', '21 down', '21 up']
  )
  assert.equal(moves()[0], 0)
})

test('buttons of the page can be used with the keyboard', () => {
  const { fire, tick, globals, prevented } = pretend()
  globals.interface_state_3 = 0
  fire('keydown', { code: 'Tab', key: 'Tab' })
  fire('keydown', { code: 'Enter', key: 'Enter', target: new Field('button') })
  assert.deepEqual([tick().length, prevented()], [1, 0])
})

test('keys work in a browser that keeps nothing', () => {
  const { key, tick, controls } = pretend(undefined, true)
  key('KeyW', 'w')
  assert.equal(tick()[1], '48 down')
  tick()
  controls.originalKeys = true
  key('KeyD', 'd')
  assert.equal(tick()[1], '20 down')
})

test('no key takes a spell in hand while a mouse button would cast it', () => {
  const { fire, key, at, tick } = pretend()
  key('Digit7', '7')
  assert.ok(tick().includes('spell'))
  at(300, 200)
  fire('mousedown', { button: LEFT })
  key('Digit7', '7')
  assert.ok(![...tick(), ...tick()].includes('spell'))
  fire('mouseup', { button: LEFT })
  key('Digit7', '7')
  assert.ok([...tick(), ...tick()].includes('spell'))
})

test('the key of a mod comes before the game, and its release always follows', () => {
  const { fire, controls, globals, tick } = pretend()
  const own = controls.actions!
  const heard: string[] = []
  for (const name of ['one', 'two']) own.add(name, (_, down) => void heard.push(`${name} ${down}`))
  const undo = own.bind('one', { label: 'One', key: 'h' })
  own.bind('two', { label: 'Two', key: 'Shift+Ctrl+F6', always: true })
  const press = (name: string, more: object) => fire(name, { code: 'KeyH', key: 'h', ...more })
  press('keydown', {})
  press('keydown', { repeat: true })
  press('keyup', {})
  assert.deepEqual(tick().slice(1), [])
  assert.deepEqual(heard.splice(0), ['one true', 'one false'])
  // While the game takes no input it is the game's again, unless it is for always
  globals.level_flags_1 = LOCKED
  press('keydown', {})
  press('keyup', {})
  press('keydown', { code: 'F6', key: 'F6', ctrlKey: true, shiftKey: true })
  fire('blur')
  assert.deepEqual([...tick(), ...tick()].slice(1, 3), [`action ${END}`, 'forget'])
  assert.deepEqual(heard.splice(0), ['two false'])
  globals.level_flags_1 = 0
  undo()
  press('keydown', {})
  assert.deepEqual(tick().slice(1), ['23 down'])
})

test('movement begins with the key, not with the next tick', () => {
  const { fire, controls, moves, tick, globals } = pretend()
  fire('keydown', { code: 'ArrowUp', key: 'ArrowUp' })
  controls.move(0.007)
  assert.equal(moves()[0], FORWARD)
  fire('keyup', { code: 'ArrowUp' })
  controls.move(0.007)
  assert.equal(moves()[0], 0)
  fire('keydown', { code: 'ArrowUp', key: 'ArrowUp' })
  globals.level_flags_1 = LOCKED
  controls.move(0.007)
  assert.equal(moves()[0], 0)
  assert.deepEqual([tick().slice(1), tick().slice(1)], [['c8 down'], ['c8 up', 'c8 down']])
})

test('Command lets all keys go, because they never come up again', () => {
  const { fire, tick } = pretend()
  fire('keydown', { code: 'ArrowUp', key: 'ArrowUp' })
  fire('keydown', { code: 'MetaLeft', key: 'Meta', metaKey: true })
  fire('keydown', { code: 'ArrowUp', key: 'ArrowUp', metaKey: true })
  assert.deepEqual(
    [tick().slice(1), tick().slice(1)],
    [
      ['c8 down', '1d down'],
      ['c8 up', '1d up'],
    ]
  )
})

test('without the window everything is dropped, and nothing counts as a click', () => {
  const { fire, at, tick, key, controls, globals } = pretend()
  at(200, 100)
  fire('mousedown', { button: LEFT })
  fire('keydown', { code: 'ShiftLeft', key: 'Shift' })
  fire('blur')
  assert.equal(controls.away, true)
  // Others play on
  globals.session_flags = 8
  assert.equal(controls.away, false)
  globals.session_flags = 0
  // It turns also without the window
  fire('wheel', { deltaY: 100 })
  fire('focus')
  assert.equal(controls.away, false)
  key('KeyH', 'h')
  assert.deepEqual(tick(), [[200, 100], `action ${END}`, 'forget'])
  assert.deepEqual(tick().slice(1), ['23 down'])
})

test('the way of a drag waits until the engine knows which one it is', () => {
  const { fire, at, tick, moves, globals } = pretend()
  at(300, 200)
  fire('mousedown', { button: MIDDLE })
  at(310, 200)
  assert.deepEqual(tick(), [[300, 200], 'f2 down'])
  assert.deepEqual(moves().slice(1), [0, 10, 0])
  globals.camera_drag = 1
  at(315, 204)
  tick()
  assert.deepEqual(moves().slice(1), [1, 15, 4])
  fire('mousedown', { button: RIGHT })
  fire('mouseup', { button: RIGHT })
  at(316, 204)
  fire('mouseup', { button: MIDDLE })
  at(400, 204)
  tick()
  assert.deepEqual(moves().slice(1), [1, 1, 0])
  tick()
  assert.deepEqual(moves().slice(1), [0, 0, 0])
})

test('with the free zoom the middle button turns the view, or moves it as in the original', () => {
  const { fire, at, tick, camera, controls } = pretend()
  const zooms: number[] = []
  Object.assign(camera, { isFree: true, turnWheel: (way: number) => void zooms.push(way) })
  /** Where the engine is told that the button goes down, for a place of the pointer. */
  const drag = (y: number) => {
    at(300, y)
    fire('mousedown', { button: MIDDLE })
    const heard = tick()
    fire('wheel', { deltaY: 100 })
    fire('mouseup', { button: MIDDLE })
    assert.deepEqual(actions(tick()), [DRAG_END])
    return heard.at(-1)
  }
  assert.equal(drag(200), `action ${DRAG_START} 1 478`)
  assert.equal(zooms.length, 1)
  controls.wheelMoves = true
  assert.equal(drag(200), `action ${DRAG_START} 1 100`)
  assert.equal(drag(390), `action ${DRAG_START} 1 100`)
  // Near the lower edge it turns the view, as in the original
  assert.equal(drag(391), `action ${DRAG_START} 1 478`)
  // The finger that holds the wheel turns it by accident
  assert.equal(zooms.length, 1)
  fire('wheel', { deltaY: 100 })
  assert.equal(zooms.length, 2)
})

test('the right button never turns the view, however far it moves', () => {
  const { fire, at, tick, moves } = pretend()
  at(300, 200)
  fire('mousedown', { button: RIGHT })
  at(400, 260)
  assert.deepEqual(tick(), [[300, 200], 'f1 down'])
  assert.deepEqual(moves().slice(1), [0, 0, 0])
  fire('mouseup', { button: RIGHT })
  assert.deepEqual(tick(), [[400, 260], 'f1 up'])
})

test('one swipe or quick turn of the wheel is one step', () => {
  const { fire, tick, globals } = pretend()
  const steps = () => actions(tick())
  for (let i = 0; i < 60; i++) fire('wheel', { deltaY: 4, timeStamp: 1000 + 16 * i })
  assert.deepEqual(steps(), [HIGHER])
  for (let i = 0; i < 4; i++) fire('wheel', { deltaY: 100, timeStamp: 3000 })
  assert.deepEqual(steps(), [HIGHER])
  // Back at once, and with a browser that counts lines
  fire('wheel', { deltaY: -3, deltaMode: 1, timeStamp: 3050 })
  assert.deepEqual(steps(), [NEARER])
  globals.view_change_left = 20
  fire('wheel', { deltaY: -100, timeStamp: 4000 })
  assert.deepEqual(steps(), [])
  globals.view_change_left = 15
  fire('wheel', { deltaY: -1, timeStamp: 60_000 })
  assert.deepEqual(steps(), [])
  fire('wheel', { deltaY: -100, timeStamp: 60_200 })
  assert.deepEqual(steps(), [NEARER])
  // The browser zooms the page
  fire('wheel', { deltaY: 100, ctrlKey: true, timeStamp: 70_000 })
  assert.deepEqual(steps(), [])
})

test('the wheel does not zoom for a player who does not want that, but it scrolls', () => {
  const { fire, tick, controls, book } = pretend()
  controls.wheelZooms = false
  fire('wheel', { deltaY: 100, timeStamp: 1000 })
  assert.deepEqual(actions(tick()), [])
  book.open = true
  fire('wheel', { deltaY: 2, timeStamp: 2000 })
  assert.ok(tick().includes('scroll 2 1'))
  book.open = false
  controls.wheelZooms = true
  fire('wheel', { deltaY: 100, timeStamp: 3000 })
  assert.deepEqual(actions(tick()), [HIGHER])
})

test('an open book takes the wheel, also while the engine takes no input', () => {
  const { fire, tick, globals, book } = pretend()
  book.open = true
  globals.level_flags_1 = LOCKED
  fire('wheel', { deltaY: 2 })
  fire('wheel', { deltaY: -3, deltaMode: 1 })
  // And no step nearer or farther
  assert.deepEqual(tick(), ['scroll 2 1', 'scroll -99 -1', [1, 1]])
  // One notch is one entry of a list, however far it is
  let time = 1000
  const rows = (wait: number, ...ways: number[]) => {
    for (const deltaY of ways) fire('wheel', { deltaY, timeStamp: (time += wait) })
    return tick()
      .slice(0, -1)
      .map(one => Number((one as string).split(' ')[2]))
  }
  // Slow and fast ones, as pages of 100, 125, 150 and 300 percent have them, and a slow one on a Mac
  assert.deepEqual(rows(200, 100, 80, 66.67, -33, 4), [1, 1, 1, -1, 1])
  assert.deepEqual(rows(20, 100, 80, 66.67, 300, -120), [1, 1, 1, 3, -1])
  // A notch in small steps is one too, and a trackpad collects its way
  assert.deepEqual(rows(200, 12.5), [1])
  assert.deepEqual(rows(10, ...Array<number>(8).fill(12.5)), [0, 0, 0, 0, 0, 0, 0, 1])
})

test('the edges of the screen scroll as the player wants, and wide ones have theirs further out', () => {
  const { at, tick, moves, media, controls } = pretend({ width: 853, height: 480 })
  // The pointer does not stop at the last pixel of a window
  at(4, 200)
  assert.deepEqual([tick()[0], moves()[0]], [[0, 200], 4])
  controls.edge = 'full'
  assert.deepEqual([tick()[0], moves()[0]], [[4, 200], 0])
  media.matches = true
  assert.deepEqual([tick()[0], moves()[0]], [[4, 200], 0])
  at(0, 200)
  controls.edge = 'off'
  assert.deepEqual([tick()[0], moves()[0]], [[1, 200], 0])
  controls.edge = 'on'
  assert.deepEqual([tick()[0], moves()[0]], [[0, 200], 4])
  at(700, 200)
  assert.deepEqual([tick()[0], moves()[0]], [[638, 200], 0])
  at(852, 479)
  assert.deepEqual([tick()[0], moves()[0]], [[639, 479], 10])
})

test('a held click on the map goes on from its middle', () => {
  const { fire, at, tick, told } = pretend()
  at(20, 70)
  fire('mousedown', { button: LEFT })
  tick()
  told('move_mouse_pointer', 50, 47)
  at(23, 70)
  assert.deepEqual(tick()[0], [53, 47])
  at(OFF_MAP, 70)
  told('move_mouse_pointer', 50, 47)
  assert.deepEqual(tick()[0], [OFF_MAP - 23 + 50, 47])
  fire('mouseup', { button: LEFT })
  tick()
  assert.deepEqual(tick()[0], [OFF_MAP, 70])
})

test('the menu over the game leaves the world as the pointer found it', () => {
  const { globals, at, tick, pointed } = pretend()
  at(200, 100)
  tick()
  globals.level_flags_1 = MENU_OPEN
  at(300, 200)
  assert.deepEqual(tick(), [[300, 200]])
  assert.equal(pointed().person, 200)
  globals.level_flags_1 = 0
  tick()
  assert.equal(pointed().person, 300)
})
