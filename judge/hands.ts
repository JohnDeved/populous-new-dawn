/** For input.ts: keys and mouse go through app/controls, as events of a browser. */
import type { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import type { Interface, Moment, Picture } from '../app/parts.ts'
import type { Game } from '../game/game.ts'
import { MOUSE, type Pointed } from '../game/input.ts'

/** Keys that the judge presses: place and letter by scan code. */
const KEYS: Record<number, [place: string, letter: string]> = {
  0x01: ['Escape', 'Escape'],
  0x0c: ['Minus', '-'],
  0x0d: ['Equal', '='],
  0x0e: ['Backspace', 'Backspace'],
  0x1c: ['Enter', 'Enter'],
  0x1d: ['ControlLeft', 'Control'],
  0x2a: ['ShiftLeft', 'Shift'],
  0x2b: ['Backslash', '\\'],
  0x34: ['Period', '.'],
  0x38: ['AltLeft', 'Alt'],
  0x39: ['Space', ' '],
  0x3b: ['F1', 'F1'],
  0xc7: ['Home', 'Home'],
  0xc8: ['ArrowUp', 'ArrowUp'],
  0xc9: ['PageUp', 'PageUp'],
  0xcb: ['ArrowLeft', 'ArrowLeft'],
  0xcd: ['ArrowRight', 'ArrowRight'],
  0xd0: ['ArrowDown', 'ArrowDown'],
  0xd1: ['PageDown', 'PageDown'],
  0xd2: ['Insert', 'Insert'],
  0xd3: ['Delete', 'Delete'],
}
for (const [first, row] of [
  [0x02, '123456'],
  [0x10, 'QWERTYUIOP'],
  [0x1e, 'ASDFGHJKL'],
  [0x2c, 'ZXCVBNM'],
] as const) {
  ;[...row].forEach((letter, i) => {
    KEYS[first + i] = [first === 2 ? `Digit${letter}` : `Key${letter}`, letter.toLowerCase()]
  })
}
const BUTTONS = [MOUSE.left, MOUSE.middle, MOUSE.right]

/** `kind`: W, A, S, D, Q and E move the camera (`new`), or not (`original`). */
export function createHands(game: Game, kind: 'new' | 'original') {
  const page = pretendPage()
  page.media.matches = true
  let point: Pointed
  const controls = createControls(
    game,
    { pick: () => point, through: (x: number, y: number) => ({ x, y }) } as unknown as Picture,
    // Everything is where the original has it, and the right button never turns the view
    {
      at: () => 'all',
      inPanel: () => undefined,
      ownRow: { takesKey: () => false },
      pressOwnRow: () => false,
      under: () => ({}),
    } as unknown as Interface,
    // The rules move the camera
    { mission: () => {}, move: () => {} } as unknown as CameraMan
  )
  controls.originalKeys = kind === 'original'
  controls.mission!()
  controls.draw!({ screen: { ratio: 1, scale: 1, seen: 1, width: 640, height: 480 } } as Moment)
  const keys = { ...KEYS }
  // Statistics on I, scatter on R
  if (kind === 'new') [keys[0x1f], keys[0x20]] = [keys[0x17]!, keys[0x13]!]

  function press(code: number, down: boolean) {
    const button = BUTTONS.indexOf(code)
    if (button >= 0) return page.fire(down ? 'mousedown' : 'mouseup', { button })
    if (!keys[code]) throw new Error(`No key for ${code.toString(16)}`)
    const [place, letter] = keys[code]
    page.fire(down ? 'keydown' : 'keyup', { code: place, key: letter })
  }

  // A click on the map puts the original's pointer in its middle. The player's hand goes on from
  // where it is
  const hand = { x: 0, y: 0 }
  let theirs = { x: 0, y: 0 }
  let holds = false
  game.events.on('move_mouse_pointer', (x, y) => {
    if (holds) theirs = { x, y }
  })

  return {
    tick(turn: boolean, pointed: Pointed, pressed: [code: number, down: number][]) {
      point = pointed
      const { x, y } = point.screen
      hand.x = holds ? hand.x + x - theirs.x : x
      hand.y = holds ? hand.y + y - theirs.y : y
      theirs = { x, y }
      page.fire('pointermove', { clientX: hand.x, clientY: hand.y })
      for (const [code, down] of pressed) {
        press(code, down > 0)
        if (code === MOUSE.left) holds = down > 0
      }
      controls.move(0.025)
      controls.aim()
      game.tick({ turn, controls: () => controls.deliver() })
    },
  }
}
