/**
 * A window for trying things: `?cheats` in the address. Time and weather of 2D-HD, which are only for the
 * eye, and the cheats of the original. It stands beside the game, which goes on. Without the address
 * nobody finds the window: there is no key and no setting for it.
 */
import { showsDemo } from '../../../bridge/demo.ts'
import type { Game } from '../../../bridge/game.ts'
import { inMission, isMenuOpen } from '../../../bridge/situation.ts'
import { late } from '../../late.ts'
import type { CheatWindow, Part, Picture, Settings, Windows } from '../../parts.ts'

/** Bit of `session_flags`: a game with others. */
const NETWORK = 8
/** `pointer_tool` while a text is typed. */
const TYPES = 4
/** The key below Escape, by both of its names. */
const [KEY, OTHER] = ['Backquote', 'IntlBackslash']
const CHEAT_WINDOW: CheatWindow = 'Cheats'

export interface Needs {
  game: Game
  windows: Windows
  settings: Settings
  picture: Pick<Picture, 'looks' | 'sky'>
}

const send = (type: 'keydown' | 'keyup', code: string) =>
  dispatchEvent(new KeyboardEvent(type, { code }))
/** Presses what the player would press: a key for cheats, held, and a digit. */
export function pressCheat(digit: number): void {
  send('keydown', CHEAT_WINDOW)
  send('keydown', `Digit${digit}`)
  send('keyup', `Digit${digit}`)
  send('keyup', CHEAT_WINDOW)
}

export function createCheats(needs: Needs): Part {
  const { game, windows } = needs
  let close: (() => void) | undefined
  const page = late(() => import('./page.tsx'))
  const load = () => Promise.all([windows.react(), page()])

  const belongs = () =>
    inMission(game) &&
    !isMenuOpen(game) &&
    !showsDemo(game) &&
    !(game.globals.session_flags & NETWORK)

  async function open() {
    let gone = false
    close = () => void (gone = true)
    const [{ createElement }, { Cheats }] = await load()
    if (!gone) close = windows.add('cheats', () => createElement(Cheats, needs))
  }
  addEventListener(
    'keydown',
    event => {
      const { code, shiftKey, ctrlKey, altKey, metaKey, repeat } = event
      if (!close || !shiftKey || ctrlKey || altKey || metaKey) return
      if (code !== KEY && code !== OTHER) return
      const { pointer_tool, typed_text } = game.globals
      if (pointer_tool === TYPES || typed_text) return
      event.stopImmediatePropagation()
      event.preventDefault()
      if (!repeat) void load().then(([, { fold }]) => fold())
    },
    true
  )
  return {
    draw() {
      if (belongs() === Boolean(close)) return
      if (close) {
        close()
        close = undefined
      } else open().catch((error: unknown) => game.complain(error, 'cheats'))
    },
  }
}
