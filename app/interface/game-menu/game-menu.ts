import type { Game, Pointed } from '../../../game/game.ts'
import { MENU_OPEN } from '../../../game/input.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, WIDTH } from '../../screen.ts'
import { MENU, PLAIN } from '../fonts.ts'
import { glass, type Item, sprite, text } from '../items.ts'
import { type Look, menuRows, rowAt, type Shown } from './rows.ts'

/** `interface_state` */
const IN_MISSION = 2
export const isOpen = ({ globals }: Game): boolean =>
  globals.interface_state === IN_MISSION && (globals.level_flags_1 & MENU_OPEN) !== 0

/** Opacity of each kind of text, in thirds. */
const OPACITY: Record<Look, number> = { plain: 2, lit: 3, heading: 3, grey: 1 }
/** `menu_fade` when the menu is all there. */
const ALL = 512
/** Of the bar of a slider. */
const BAR_OPACITY = 170 / 255
const FILE = 'igmslidr'
const [BAR, KNOB, LIT_KNOB] = [0, 1, 2]

/** The menu stands in the middle of the whole screen. Its places count from there. */
const corner = ({ width, height }: Screen) => ({
  x: Math.floor((width - WIDTH) / 2),
  y: Math.floor((height - HEIGHT) / 2),
})

const menu: Layout = (game, screen) => {
  if (!isOpen(game)) return []
  const { x, y } = corner(screen)
  const { data } = game.rules
  const sine = data.getInt32(game.rules.address('maybe_sin') + 4 * game.globals.menu_fade, true)
  const all = (sine * 255) >> 16

  const itemsOf = (part: Shown): Item[] => {
    const [left, top] = [x + part.x, y + part.y]
    if (part.kind === 'box') return glass(left, top, part.columns, part.rows)
    if (part.kind === 'slider') {
      const push = part.held ? 1 : 0
      const at = [x + part.knob.x + push, y + part.knob.y + push] as const
      return [
        sprite(BAR, left, top, { file: FILE, opacity: BAR_OPACITY }),
        sprite(part.lit ? LIT_KNOB : KNOB, ...at, { file: FILE }),
      ]
    }
    const opacity = Math.trunc((all * OPACITY[part.look]) / 3) / 255
    return [text(part.small ? PLAIN : MENU, part.words, left, top, { opacity })]
  }
  return menuRows(game).flatMap(itemsOf)
}

/** The menu during a game. */
export function gameMenu(layouts: Places<Layout>): void {
  layouts.add('gameMenu', menu, {
    instead: ['draw_menu_text', 'draw_fe_slider_sprite_rects', 'set_texture_and_draw_indexed_3'],
  })
}

/** What of the menu is at a place in units, and that place on the rules' screen. */
export function underMenu(game: Game, screen: Screen, x: number, y: number): Partial<Pointed> {
  const from = corner(screen)
  const at = { x: Math.trunc(x - from.x), y: Math.trunc(y - from.y) }
  // While a knob is held the pointer finds nothing else
  const found = game.globals.slider_held ? undefined : rowAt(menuRows(game), at.x, at.y)
  return { screen: at, ...(found && { row: found.row, handle: found.handle === true }) }
}

/** After each tick: the menu comes out of nothing (004fdbc0). */
export function stepFade(game: Game): void {
  const { globals } = game
  if (isOpen(game))
    globals.menu_fade = Math.min(
      ALL,
      globals.menu_fade + Math.trunc(1000 / globals.frames_last_second)
    )
}
