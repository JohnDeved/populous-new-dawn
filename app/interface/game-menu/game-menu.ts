import type { Game } from '../../../game/game.ts'
import { MENU_OPEN, type Pointed } from '../../../game/input.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { MENU, PLAIN } from '../fonts.ts'
import { glass, type Item, sprite, text } from '../items.ts'
import { type FontOf, type Part, partsOf, type State, under } from '../menus/rows.ts'

export const isOpen = ({ globals }: Game): boolean => (globals.level_flags_1 & MENU_OPEN) !== 0

const SMALL = 1
/** Here the letters keep their colours, and what is not lit is dimmer. */
const fontOf: FontOf = size => (size === SMALL ? PLAIN : MENU)
/** Opacity of each kind of text, in thirds. */
const OPACITY: Record<State, number> = { plain: 2, lit: 3, heading: 3, off: 1 }
/** `menu_fade` when the menu is all there. */
const ALL = 512
/** Of the bar of a slider. */
const BAR_OPACITY = 170 / 255
const FILE = 'igmslidr'
const [BAR, KNOB, LIT_KNOB] = [0, 1, 2]

/** The menu stands in the middle of the whole screen. Its places count from there. */
const corner = ({ width, height }: Screen) => ({
  left: Math.floor((width - WIDTH) / 2),
  top: Math.floor((height - HEIGHT) / 2),
})

const menu: Layout = (game, screen) => {
  if (!isOpen(game)) return []
  const { globals, rules } = game
  const { left, top } = corner(screen)
  const sine = rules.data.getInt32(rules.address('sine_table') + 4 * globals.menu_fade, true)
  const all = (sine * 255) >> 16

  const itemsOf = (part: Part): Item[] => {
    const [x, y] = [left + part.x, top + part.y]
    if (part.kind === 'box') return glass(x, y, part.columns, part.rows)
    if (part.kind === 'slider') {
      const push = Number(part.held)
      const knob = [left + part.handle.x + push, top + part.handle.y + push] as const
      return [
        sprite(BAR, x, y, { file: FILE, opacity: BAR_OPACITY }),
        sprite(part.lit ? LIT_KNOB : KNOB, ...knob, { file: FILE }),
      ]
    }
    const opacity = Math.trunc((all * OPACITY[part.state]) / 3) / 255
    return [text(part.font, part.text, x, y, { opacity })]
  }
  return [...partsOf(game, globals.menu, fontOf)].flatMap(itemsOf)
}

/** The menu during a game. */
export function gameMenu(layouts: Places<Layout>): void {
  const instead = ['draw_menu_text', 'draw_fe_slider_sprite_rects']
  layouts.add('gameMenu', menu, { instead: [...instead, 'set_texture_and_draw_indexed_3'] })
}

/** What of the menu is at a place in units, and that place on the rules' screen. */
export function underGameMenu(game: Game, screen: Screen, x: number, y: number): Partial<Pointed> {
  const { left, top } = corner(screen)
  const at = { x: Math.floor(x - left), y: Math.floor(y - top) }
  // While a knob is held the pointer finds nothing else
  if (game.globals.slider_held) return { screen: at }
  return { screen: at, ...under(partsOf(game, game.globals.menu, fontOf), at.x, at.y) }
}

/** After each tick: the menu comes out of nothing (004fdbc0). */
export function stepFade(game: Game): void {
  const { globals } = game
  if (!isOpen(game)) return
  const step = Math.trunc(1000 / globals.frames_last_second)
  globals.menu_fade = Math.min(ALL, globals.menu_fade + step)
}
