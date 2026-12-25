import type { Game } from '../../game/game.ts'
import type { Controls, Interface, Moment, Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'
import { BACK, type Drag, FORWARD, LEFT, merge, NO_DRAG, PANS, RIGHT, TURNS_VIEW } from './hands.ts'
import { Keys, TYPES } from './keys.ts'

/** Bit of `level_flags_1`: a script, the camera or a message box holds the input. */
const INPUT_LOCKED = 0x10000000
/** `draw_mode` in the world view. */
const GLOBE = 2
/** Window of the encyclopaedia. */
const ENCYCLOPAEDIA = 2
/** The game's own screen. Its last pixels scroll, so the game never hears of them. */
const [WIDTH, HEIGHT] = [640, 480]
/** Below this row the middle button turns the view, above it moves it. */
const TURNS_BELOW = (HEIGHT * 13) >> 4
/** Way in units before a press of the right button becomes a drag. */
const DRAG_STARTS = 6
/**
 * The wheel changes the view once it has turned this far, in CSS pixels: a third of a notch
 * of most mice. Events closer together than this, in milliseconds, are one turn of it or one
 * swipe, and that is one step.
 */
const [NOTCH, SWIPE] = [30, 100]
/** CSS pixels in a line. Some browsers count the wheel in lines. */
const LINE = 33
/** Numbers of actions of the original (process_cmd), and of camera commands. */
const [DRAG_START, DRAG_END, NEARER, HIGHER, HOME] = [0x99, 0x9a, 0x2a, 0x2b, 0x96]
const [MOVES, FLIES] = [2, 0x16]
/** Bit of `selection_flags`. */
const SELECTED = 0x80
const [MIDDLE, SECOND] = [1, 2]

/** Mouse and keyboard, as far as they move the camera. */
export function createControls(
  game: Game,
  picture: Picture,
  interfaces: Interface,
  camera: CameraMan
): Controls {
  const { globals, rules } = game
  const keys = new Keys(game)
  /** The pointer in units, and its way since the last picture. */
  const pointer = { x: 0, y: 0, wayX: 0, wayY: 0, inside: false }
  /** Units per CSS pixel, and the height of the window in units. */
  let unit = 1
  let height = HEIGHT
  let drag: Drag = NO_DRAG
  /** The button that drags. */
  let dragger = MIDDLE
  /** Where the right button went down, until it drags or comes up. */
  let pressed: { x: number; y: number } | undefined
  /** The way of the wheel, the time of its last event, and whether it has made its step. */
  const wheel = { way: 0, time: 0, done: false }
  /** By the browser's own key. The page's own way there sets `fullscreenElement`. */
  const fullscreen = matchMedia('(display-mode: fullscreen)')
  /** Movement since the last tick. */
  let asked = 0
  /** What the next tick has to do, in order. */
  const waiting: (() => void)[] = []

  const locked = () => Boolean(globals.level_flags_1 & INPUT_LOCKED)
  /** The pointer on the game's own screen. */
  const column = () => Math.min(Math.max(Math.trunc(pointer.x), 1), WIDTH - 2)
  const row = () => Math.min(Math.max(Math.trunc((pointer.y * HEIGHT) / height), 1), HEIGHT - 2)

  function startDrag(kind: Drag, button: number) {
    drag = kind
    dragger = button
    pointer.wayX = pointer.wayY = 0
    // The height tells the original which of the two it is
    waiting.push(() => game.action(DRAG_START, column(), kind === TURNS_VIEW ? HEIGHT - 1 : 0))
  }
  function endDrag() {
    pressed = undefined
    if (!drag) return
    drag = NO_DRAG
    waiting.push(() => game.action(DRAG_END))
  }
  function letGo() {
    keys.release()
    endDrag()
  }

  /** The outermost pixels scroll in fullscreen. In a window they are too hard to hit. */
  function edges(): number {
    if (!pointer.inside || drag) return 0
    if (!fullscreen.matches && !document.fullscreenElement) return 0
    const { x, y } = pointer
    const [right, bottom] = [(innerWidth - 1) * unit, (innerHeight - 1) * unit]
    const sideways = x < unit ? LEFT : x >= right ? RIGHT : 0
    const bits = sideways | (y < unit ? FORWARD : y >= bottom ? BACK : 0)
    return bits && !rules.call('window_is_open', ENCYCLOPAEDIA) ? bits : 0
  }

  /** Fly to the first selected person, or home. */
  function find() {
    const { player } = game
    let at = player.people
    while (at) {
      const person = game.view('person', at)
      if (person.selection_flags & SELECTED) {
        const cell = ((person.x >> 8) & 0xfe) | (person.y & 0xfe00)
        rules.call('merge_camera_input', FLIES, cell, player.camera_angle)
        return
      }
      at = person.next_in_list
    }
    game.action(HOME)
  }

  addEventListener('keydown', event => {
    // On a Mac no key comes up again while Command is held
    if (event.metaKey) return keys.release()
    if (event.repeat || locked() || globals.pointer_tool === TYPES) return
    if (event.target instanceof Element && event.target.matches('input, textarea')) return
    if (keys.press(event.code, true)) event.preventDefault()
    else if (event.ctrlKey || event.altKey) return
    else if (event.code === 'KeyF') waiting.push(find)
    else if (event.key === '=') waiting.push(() => game.action(NEARER))
  })
  addEventListener('keyup', event => keys.press(event.code, false))
  addEventListener('blur', letGo)
  addEventListener('contextmenu', event => event.preventDefault())
  addEventListener('pointermove', event => {
    const [x, y] = [event.clientX * unit, event.clientY * unit]
    pointer.wayX += x - pointer.x
    pointer.wayY += y - pointer.y
    pointer.x = x
    pointer.y = y
    pointer.inside = true
    if (pressed && !drag && Math.hypot(x - pressed.x, y - pressed.y) > DRAG_STARTS) {
      startDrag(TURNS_VIEW, SECOND)
    }
  })
  document.documentElement.addEventListener('pointerleave', () => (pointer.inside = false))
  // A second button makes no pointerdown while the first is held, but a mousedown
  addEventListener('mousedown', event => {
    const { button, shiftKey, ctrlKey, altKey } = event
    // Else the middle button scrolls the page
    if (button === MIDDLE) event.preventDefault()
    if (locked() || globals.draw_mode === GLOBE || shiftKey || ctrlKey || altKey) return
    if (interfaces.at(pointer.x, pointer.y)) return
    if (button === MIDDLE) startDrag(row() > TURNS_BELOW ? TURNS_VIEW : PANS, MIDDLE)
    else if (button === SECOND && !drag) pressed = { x: pointer.x, y: pointer.y }
  })
  addEventListener('mouseup', ({ button }) => {
    if (button === SECOND) pressed = undefined
    if (button === dragger) endDrag()
  })

  addEventListener('wheel', ({ deltaY, deltaMode, ctrlKey, timeStamp }) => {
    // With Ctrl, and for a pinch on a trackpad, the browser zooms the page
    if (!deltaY || ctrlKey || locked()) return
    const rested = timeStamp - wheel.time > SWIPE
    wheel.time = timeStamp
    if (deltaY * wheel.way < 0 || (wheel.done && rested)) {
      wheel.way = 0
      wheel.done = false
    }
    wheel.way += deltaMode ? deltaY * LINE : deltaY
    // Until the running change is half done nothing counts but the direction
    if (globals.view_change_left * 2 > globals.transition_pictures) wheel.way = Math.sign(deltaY)
    if (wheel.done || Math.abs(wheel.way) < NOTCH) return
    waiting.push(() => game.action(deltaY < 0 ? NEARER : HIGHER))
    wheel.done = true
  })

  return {
    mission() {
      keys.mission()
      camera.mission()
      drag = NO_DRAG
      pressed = undefined
      asked = waiting.length = 0
    },

    move(dt) {
      const still = locked()
      if (still) letGo()
      const bits = still ? 0 : merge(keys.movement(), edges())
      asked |= bits
      camera.move(dt, bits, drag, pointer.wayX, pointer.wayY)
      pointer.wayX = pointer.wayY = 0
    },

    deliver() {
      game.point({
        ...picture.pick(pointer.x, pointer.y),
        // The interface has the size of the original's, only the world is larger
        screen: { x: column(), y: interfaces.at(pointer.x, pointer.y) ? pointer.y : row() },
      })
      for (const act of waiting.splice(0)) act()
      // The rules have to know that the player moves the camera, but the way is ours
      if (asked && !locked()) rules.call('merge_camera_input', MOVES, asked, 0)
      asked = 0
    },

    turn: () => camera.turn(),

    draw({ screen: { ratio, scale, height: units } }: Moment) {
      unit = ratio / scale
      height = units
    },
  }
}
