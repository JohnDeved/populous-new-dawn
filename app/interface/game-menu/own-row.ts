import type { Game } from '../../../bridge/game.ts'
import { GAME_MENU, isMenuOpen, MOUSE_MODE } from '../../../bridge/situation.ts'
import type { OwnRow } from '../../parts.ts'
import { WIDTH } from '../../screen.ts'
import { widthOf } from '../fonts.ts'
import type { Box } from '../items.ts'
import { holds, type Part } from '../menus/rows.ts'
import { pictureOf } from '../pictures.ts'

const WORDS = 'Report a Bug'
/** Rows of the menu that it stands between, and the way from one row to the next. */
const [QUIT, BACK, STEP] = [7, 8, 30]
/** Scan codes: on the keypad and beside it. */
const KEYS = { up: [0x48, 0xc8], down: [0x50, 0xd0], enter: [0x1c, 0x9c] }

export interface OwnMenuRow extends OwnRow {
  /** All that shows of the menu: nothing, or the engine's rows and ours. */
  among(parts: Part[], font: string): Part[]
  /** Whether this place of the engine's screen is on it. */
  holds(x: number, y: number): boolean
}

/** See `OwnRow`. The keys find it between Quit Game and Back, as if it were a row of the menu. */
export function createOwnRow(game: Game): OwnMenuRow {
  const { globals } = game
  /** The keys have chosen it, and the pointer was there then. */
  let chosen: { x: number; y: number } | undefined
  /** Where it was drawn last. */
  let box: Box = { x: 0, y: 0, width: 0, height: 0 }

  const isShown = () =>
    row.act !== undefined && !row.covered && isMenuOpen(game) && globals.menu === GAME_MENU
  /** The pointer takes over when it moves, as in the original. */
  function isChosen(): boolean {
    const { menu_pointer_x: x, menu_pointer_y: y } = globals
    if (!isShown() || chosen?.x !== x || chosen.y !== y) chosen = undefined
    return chosen !== undefined
  }

  const row: OwnMenuRow = {
    covered: false,
    among(parts, font) {
      if (row.covered) return []
      const above = parts.find(part => part.row === QUIT)
      if (!isShown() || !above) return parts
      const width = widthOf(font, WORDS)
      const { height } = pictureOf(font, WORDS.charCodeAt(0) - 32)
      box = { x: (WIDTH - width) >> 1, y: above.y + STEP, width, height }
      const ours = isChosen()
      const { menu_pointer_x: x, menu_pointer_y: y, menu_flags } = globals
      const isLit = ours || ((menu_flags & MOUSE_MODE) !== 0 && holds(box, x, y))
      const text = { kind: 'text', row: BACK, text: WORDS, font, ...box } as const
      return [
        ...parts.map(part =>
          ours && part.kind === 'text' && part.state === 'lit'
            ? { ...part, state: 'plain' as const }
            : part
        ),
        { ...text, state: isLit ? 'lit' : 'plain' },
      ]
    },
    holds: (x, y) => isShown() && holds(box, x, y),
    takesKey(code) {
      // The window over it may still be on its way
      if (row.covered) return true
      if (!isShown()) return false
      const { chosen: at } = game.list('menus', 'menu')[GAME_MENU]!
      const [up, down] = [KEYS.up.includes(code), KEYS.down.includes(code)]
      if (!isChosen()) {
        if (!(down && at === QUIT) && !(up && at === BACK)) return false
        chosen = { x: globals.menu_pointer_x, y: globals.menu_pointer_y }
        return true
      }
      if (KEYS.enter.includes(code)) row.act!()
      else if (!up && !down) return false
      else {
        chosen = undefined
        // The engine is still on the row that the keys came from
        return at === (down ? BACK : QUIT)
      }
      return true
    },
  }
  return row
}
