// What the browser reports, and what the rules hear of it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../game/game.ts'
import type { Interface, Moment, Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'
import { createControls } from './controls.ts'

const [START, END, NEARER, HIGHER] = [0x99, 0x9a, 0x2a, 0x2b]
const [LEFT, MIDDLE, RIGHT] = [0, 1, 2]
/** An input field. */
class Field {
  matches = () => true
}

/** A page without a browser, and as much of the rules as the controls touch. */
function pretend() {
  const listeners: Record<string, ((event: object) => void)[]> = {}
  const listen = (name: string, listener: (event: object) => void) =>
    void (listeners[name] ??= []).push(listener)
  const media = { matches: false }
  Object.assign(globalThis, {
    addEventListener: listen,
    document: { documentElement: { addEventListener: listen } },
    matchMedia: () => media,
    Element: Field,
    innerWidth: 640,
    innerHeight: 480,
  })
  const globals = {
    level_flags_1: 0,
    level_flags: 0,
    draw_mode: 0,
    pointer_tool: 0,
    held_input_flags: 0,
    view_change_left: 0,
    transition_pictures: 30,
  }
  const actions: number[] = []
  const game = {
    globals,
    rules: { address: () => 1, call: () => 0 },
    list: () => [{ key: 0xc8, condition: 1, action: 1 }],
    point: () => {},
    action: (number: number) => void actions.push(number),
  }
  const moves: number[] = []
  const controls = createControls(
    game as unknown as Game,
    { pick: () => ({}) } as unknown as Picture,
    { at: (x: number) => (x < 100 ? 'panel' : undefined) } as unknown as Interface,
    {
      mission: () => {},
      move: (_: number, bits: number) => void moves.push(bits),
    } as unknown as CameraMan
  )
  controls.mission!()
  controls.draw!({ screen: { ratio: 1, scale: 1, height: 480 } } as Moment)
  let prevented = 0
  return {
    globals,
    media,
    fire(name: string, event: object = {}) {
      for (const listener of listeners[name]!) {
        listener({ timeStamp: 1000, deltaMode: 0, preventDefault: () => prevented++, ...event })
      }
    },
    /** One tick. Gives the actions that the rules get. */
    tick() {
      controls.move(0.025)
      controls.deliver()
      return actions.splice(0)
    },
    moves: () => moves.at(-1),
    prevented: () => prevented,
  }
}

test('the middle button drags beside the others and ends with its own release', () => {
  const { fire, tick } = pretend()
  fire('pointermove', { clientX: 300, clientY: 200 })
  fire('mousedown', { button: LEFT })
  fire('mousedown', { button: MIDDLE })
  assert.deepEqual(tick(), [START])
  fire('mousedown', { button: RIGHT })
  fire('mouseup', { button: LEFT })
  assert.deepEqual(tick(), [])
  fire('mouseup', { button: MIDDLE })
  fire('pointermove', { clientX: 400, clientY: 200 })
  assert.deepEqual(tick(), [END])
})

test('the right button drags after a few pixels', () => {
  const { fire, tick } = pretend()
  fire('pointermove', { clientX: 300, clientY: 200 })
  fire('mousedown', { button: RIGHT })
  fire('pointermove', { clientX: 304, clientY: 200 })
  assert.deepEqual(tick(), [])
  fire('pointermove', { clientX: 310, clientY: 200 })
  fire('mouseup', { button: RIGHT })
  assert.deepEqual(tick(), [START, END])
})

test('no drag starts on the panel or with Shift, Ctrl or Alt', () => {
  const { fire, tick } = pretend()
  fire('pointermove', { clientX: 300, clientY: 200 })
  for (const held of ['shiftKey', 'ctrlKey', 'altKey']) {
    fire('mousedown', { button: MIDDLE, [held]: true })
    fire('mouseup', { button: MIDDLE })
  }
  fire('pointermove', { clientX: 50, clientY: 200 })
  fire('mousedown', { button: MIDDLE })
  assert.deepEqual(tick(), [])
})

test('one swipe or quick turn of the wheel is one step', () => {
  const { fire, tick, globals } = pretend()
  for (let i = 0; i < 60; i++) fire('wheel', { deltaY: 4, timeStamp: 1000 + 16 * i })
  assert.deepEqual(tick(), [HIGHER])
  for (let i = 0; i < 4; i++) fire('wheel', { deltaY: 100, timeStamp: 3000 })
  assert.deepEqual(tick(), [HIGHER])
  // Back at once, and with a browser that counts lines
  fire('wheel', { deltaY: -3, deltaMode: 1, timeStamp: 3050 })
  assert.deepEqual(tick(), [NEARER])
  globals.view_change_left = 20
  fire('wheel', { deltaY: -100, timeStamp: 4000 })
  assert.deepEqual(tick(), [])
  globals.view_change_left = 15
  fire('wheel', { deltaY: -1, timeStamp: 60_000 })
  assert.deepEqual(tick(), [])
  fire('wheel', { deltaY: -100, timeStamp: 60_200 })
  assert.deepEqual(tick(), [NEARER])
})

test('the wheel with Ctrl belongs to the browser', () => {
  const { fire, tick } = pretend()
  fire('wheel', { deltaY: 100, ctrlKey: true })
  assert.deepEqual(tick(), [])
})

test('keys belong to the text that is typed', () => {
  const { fire, tick, globals, moves, prevented } = pretend()
  const type = (target?: object) => {
    for (const code of ['ArrowUp', 'KeyF', 'KeyQ', 'Equal']) {
      fire('keydown', { code, key: code === 'Equal' ? '=' : '', target })
    }
  }
  type(new Field())
  globals.pointer_tool = 4
  type()
  globals.pointer_tool = 0
  assert.deepEqual([tick(), moves(), prevented()], [[], 0, 0])
})

test('Command lets all keys go, because they never come up again', () => {
  const { fire, tick, moves } = pretend()
  fire('keydown', { code: 'ArrowUp' })
  tick()
  assert.equal(moves(), 1)
  fire('keydown', { code: 'MetaLeft', metaKey: true })
  fire('keydown', { code: 'ArrowUp', metaKey: true })
  tick()
  assert.equal(moves(), 0)
})

test('the edges of the screen scroll only in fullscreen', () => {
  const { fire, tick, moves, media } = pretend()
  fire('pointermove', { clientX: 0, clientY: 200 })
  tick()
  assert.equal(moves(), 0)
  media.matches = true
  tick()
  assert.equal(moves(), 4)
})
