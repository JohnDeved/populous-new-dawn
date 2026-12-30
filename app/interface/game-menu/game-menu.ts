import type { Game } from '../../../bridge/game.ts'
import type { Pointed } from '../../../bridge/input.ts'
import type { Places } from '../../../bridge/places.ts'
import { isMenuOpen } from '../../../bridge/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { cornerOf } from '../../screen.ts'
import { MENU, PLAIN } from '../fonts.ts'
import { glass, type Item, text } from '../items.ts'
import { type FontOf, type Part, partsOf, type State, under } from '../menus/rows.ts'
import type { OwnMenuRow } from './own-row.ts'

const SMALL = 1
/** Here the letters keep their colours, and what is not lit is dimmer. */
const fontOf: FontOf = size => (size === SMALL ? PLAIN : MENU)
/** Opacity of each kind of text, in thirds. */
const OPACITY: Record<State, number> = { plain: 2, lit: 3, heading: 3, column: 1, off: 1 }
/** `menu_fade` when the menu is all there. */
const ALL = 512

const menu = (game: Game, screen: Screen, own?: OwnMenuRow): Item[] => {
  if (!isMenuOpen(game)) return []
  const { globals, engine } = game
  // The menu stands in the middle of the whole screen. Its places count from there
  const { left, top } = cornerOf(screen)
  const sine = engine.data.getInt32(engine.address('sine_table') + 4 * globals.menu_fade, true)
  const all = (sine * 255) >> 16

  const itemsOf = (part: Part): Item[] => {
    const [x, y] = [left + part.x, top + part.y]
    if (part.kind === 'box') return glass(x, y, part.columns, part.rows)
    const opacity = Math.trunc((all * OPACITY[part.state]) / 3) / 255
    return [text(part.font, part.text, x, y, { opacity })]
  }
  const parts = [...partsOf(game, globals.menu, fontOf)]
  return (own ? own.among(parts, MENU) : parts).flatMap(itemsOf)
}

/** The menu during a game. */
export function gameMenu(layouts: Places<Layout>, own?: OwnMenuRow): void {
  layouts.add('gameMenu', (game, screen) => menu(game, screen, own), {
    instead: ['draw_menu_text', 'set_texture_and_draw_indexed_3'],
  })
}

/** What of the menu is at a place in units, and that place on the engine's screen. */
export function underGameMenu(game: Game, screen: Screen, x: number, y: number): Partial<Pointed> {
  const { left, top } = cornerOf(screen)
  const at = { x: Math.floor(x - left), y: Math.floor(y - top) }
  return { screen: at, ...under(partsOf(game, game.globals.menu, fontOf), at.x, at.y) }
}

/** After each tick: the menu comes out of nothing (004fdbc0). */
export function stepFade(game: Game): void {
  const { globals } = game
  if (!isMenuOpen(game)) return
  const step = Math.trunc(1000 / globals.frames_last_second)
  globals.menu_fade = Math.min(ALL, globals.menu_fade + step)
}
