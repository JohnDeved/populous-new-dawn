import type { Game, Pointed } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import type { Places } from '../../../game/places.ts'
import type { Layout, Screen } from '../../parts.ts'
import { lineHeight, widthOf } from '../fonts.ts'
import { area, type Item, sprite, text } from '../items.ts'
import { frontFont } from '../menus/menus.ts'
import { partsOf, under } from '../menus/rows.ts'

/** Bits of `star_map_flags`: the camera closes in, and a menu is open. */
const [CLOSING_IN, MENU_OPEN] = [4, 0x100]
/** Record of a level in `campaign_record`, and its flags: won, open. */
const [FIRST_RECORD, RECORD, WON, OPEN] = [0x60, 0xa4, 1, 4]
/** Pictures of the panel. The holes of the levels have two each: open, and won. */
const [PANEL, START, HOLES] = ['plspanel', 10, [5, 3, 1]] as const
const [TITLE, TOOLTIP] = ['felo20we', 'fettwe'] as const
/** Behind the lists of the menu. */
const [AMBER, AMBER_GLASS] = ['#e18100', 130 / 255] as const
/** Letters of a title that the original has room for. */
const TITLE_SIZE = 512
/** Milliseconds until a tooltip shows. */
const TOOLTIP_WAIT = 500

const half = (value: number) => Math.trunc(value / 2)

/** Where the original's screen lies in ours. The panel is at the bottom, the menu in the middle. */
const starMapCorner = ({ width, height }: Screen) => ({
  x: half(Math.floor(width) - 640),
  y: Math.floor(height) - 480,
})
const menuCorner = ({ width, height }: Screen) => ({
  x: half(Math.floor(width) - 640),
  y: half(Math.floor(height) - 480),
})
const isMenuOpen = ({ globals }: Game) => (globals.star_map_flags & MENU_OPEN) !== 0

/** Number and name of the chosen level. */
function title(game: Game): string {
  const { rules, globals } = game
  const body = globals.star_map_bodies + globals.star_map_body * game.sizeOf('star_map_body')
  return rules.borrow(TITLE_SIZE, at => {
    rules.call('level_title', at, game.view('star_map_body', body).level, 1)
    return game.words(at)
  })
}

/** Panel with a hole for each open level, the start button, and the name of the chosen level. */
const panel: Layout = (game, screen) => {
  const { globals, rules } = game
  if (isMenuOpen(game)) return []
  const { x, y } = starMapCorner(screen)
  const stone = sprite(0, x + 1, y + 419, { file: PANEL })
  // It hides space also where its picture is empty, in ten pieces of 64 units
  const { x: left, y: top } = stone
  const behind = { x: left, y: top, width: 640, height: Math.ceil(screen.height) - top }
  const items: Item[] = [area('#000000', behind), stone]
  const record = rules.address('campaign_record') + FIRST_RECORD
  game
    .list('star_map_buttons', 'star_map_button', globals.star_map_button_count)
    .forEach((button: Records['star_map_button'], i) => {
      const flags = rules.data.getUint32(record + i * RECORD, true)
      if (!(flags & (WON | OPEN))) return
      const picture = HOLES[button.kind]! + (flags & WON ? 1 : 0)
      const moved = button.pressed ? 1 : 0
      items.push(sprite(picture, x + button.x + moved, y + button.y + moved, { file: PANEL }))
    })
  const { start_button_pointed: pointed, start_button_pressed: pressed } = globals
  if (pointed || pressed) {
    const moved = pressed ? 1 : 0
    items.push(sprite(START, x + 577 + moved, y + 430 + moved, { file: PANEL }))
  }
  const words = title(game)
  items.push(text(TITLE, words, x + 320 - (widthOf(TITLE, words) >> 1), y + 400))
  return items
}

/** What a click does. The original has no box behind it, but keeps room for one. */
const tooltip: Layout = game => {
  const { globals, milliseconds } = game
  const { star_map_tooltip: number, star_map_flags: flags } = globals
  if (number < 0 || flags & (CLOSING_IN | MENU_OPEN)) return []
  if (globals.star_map_tooltip_time + TOOLTIP_WAIT >= milliseconds) return []
  const words = game.text(number)
  const [wide, high] = [widthOf(TOOLTIP, words), lineHeight(TOOLTIP)]
  const [width, height] = [4 * ((wide >> 2) + 3), 4 * ((high >> 2) + 2)]
  const keep = { x: -width / 2, y: -30, width, height }
  return [
    text(TOOLTIP, words, -(wide >> 1), height / 2 - 30 - (high >> 1), { at: 'pointer', keep }),
  ]
}

/** The menu has the letters of the menus before a game, but no wall and no shadows. Lists stand on amber glass. */
const menu: Layout = (game, screen) => {
  if (!isMenuOpen(game)) return []
  const { x, y } = menuCorner(screen)
  const items: Item[] = []
  for (const part of partsOf(game, game.globals.menu, frontFont)) {
    const place = { ...part, x: x + part.x, y: y + part.y }
    if (part.kind === 'text') items.push(text(part.font, part.text, place.x, place.y))
    if (part.kind === 'box') items.push(area(AMBER, place, { opacity: AMBER_GLASS }))
  }
  return items
}

/** Where the pointer is on the original's screen, and on which row of the menu. */
export function underStarMap(
  game: Game,
  screen: Screen,
  atX: number,
  atY: number
): Partial<Pointed> {
  const { x, y } = isMenuOpen(game) ? menuCorner(screen) : starMapCorner(screen)
  const at = { x: Math.floor(atX) - x, y: Math.floor(atY) - y }
  if (!isMenuOpen(game)) return { screen: at }
  return { screen: at, ...under(partsOf(game, game.globals.menu, frontFont), at.x, at.y) }
}

export function starMap(layouts: Places<Layout>): void {
  layouts.add('starMap', panel, { instead: ['draw_star_map_panel'] })
  layouts.add('starMap.tooltip', tooltip, { instead: ['draw_star_map_tooltip'] })
  layouts.add('starMap.menu', menu, {
    instead: ['draw_menu_text', 'set_texture_and_draw_indexed_3'],
  })
}
