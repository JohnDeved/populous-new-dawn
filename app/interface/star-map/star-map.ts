import type { Game, Pointed } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import type { Places } from '../../../game/places.ts'
import { STAR_MAP, STAR_MAP_MENU } from '../../../game/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { cornerOf, HEIGHT, WIDTH } from '../../screen.ts'
import { lineHeight, widthOf } from '../fonts.ts'
import { area, isIn, type Item, sprite, text } from '../items.ts'
import { frontFont } from '../menus/menus.ts'
import { partsOf, under } from '../menus/rows.ts'
import { pictureOf } from '../pictures.ts'

/** Bit of `star_map_flags`: the camera closes in. */
const CLOSING_IN = 4
/** Record of a level in `campaign_record`, and its flags: won, open. */
const [FIRST_RECORD, RECORD, WON, OPEN] = [0x60, 0xa4, 1, 4]
/** Pictures of the panel. The holes of the levels have two each: open, and won. */
const [PANEL, START, HOLES] = ['plspanel', 10, [5, 3, 1]] as const
const START_PLACE = [577, 430] as const
const [TITLE, TOOLTIP] = ['felo20we', 'fettwe'] as const
/** Behind the lists of the menu. */
const [AMBER, AMBER_GLASS] = ['#e18100', 130 / 255] as const
/** Letters of a title that the original has room for. */
const TITLE_SIZE = 512
/** Milliseconds until a tooltip shows. */
const TOOLTIP_WAIT = 500

const half = (value: number) => Math.trunc(value / 2)

/** Where the original's screen lies in ours. The panel is at the bottom, the menu in the middle. */
const starMapCorner = ({ width, height, edges }: Screen) => ({
  left: half(Math.floor(width) - WIDTH),
  top: Math.floor(height) - HEIGHT - edges.bottom,
})
const isMenuOpen = ({ globals }: Game) => (globals.star_map_flags & STAR_MAP_MENU) !== 0

/** Number and name of the chosen level. */
function title(game: Game): string {
  const { rules, globals } = game
  const body = globals.star_map_bodies + globals.star_map_body * game.sizeOf('star_map_body')
  return rules.borrow(TITLE_SIZE, at => {
    rules.call('level_title', at, game.view('star_map_body', body).level, 1)
    return game.words(at)
  })
}

/** The holes of the open levels. `won`: 1 for the levels that are won. */
function buttonsOf(game: Game): { button: Records['star_map_button']; won: number }[] {
  const { rules, globals } = game
  const record = rules.address('campaign_record') + FIRST_RECORD
  return game
    .list('star_map_buttons', 'star_map_button', globals.star_map_button_count)
    .flatMap((button, i) => {
      const flags = rules.data.getUint32(record + i * RECORD, true)
      return flags & (WON | OPEN) ? [{ button, won: flags & WON ? 1 : 0 }] : []
    })
}

/** Panel with a hole for each open level, the start button, and the name of the chosen level. */
const panel: Layout = (game, screen) => {
  const { globals } = game
  if (isMenuOpen(game)) return []
  const { left: x, top: y } = starMapCorner(screen)
  const stone = sprite(0, x + 1, y + 419, { file: PANEL })
  // It hides space also where its picture is empty, in ten pieces of 64 units
  const { x: left, y: top } = stone
  const behind = { x: left, y: top, width: WIDTH, height: Math.ceil(screen.height) - top }
  const items: Item[] = [area('#000000', behind), stone]
  for (const { button, won } of buttonsOf(game)) {
    const moved = button.pressed ? 1 : 0
    const place = [x + button.x + moved, y + button.y + moved] as const
    items.push(sprite(HOLES[button.kind]! + won, ...place, { file: PANEL }))
  }
  const { start_button_pointed: pointed, start_button_pressed: pressed } = globals
  if (pointed || pressed) {
    const moved = pressed ? 1 : 0
    items.push(
      sprite(START, x + START_PLACE[0] + moved, y + START_PLACE[1] + moved, { file: PANEL })
    )
  }
  const words = title(game)
  items.push(text(TITLE, words, x + 320 - (widthOf(TITLE, words) >> 1), y + 400))
  return items
}

/** What a click does. The original has no box behind it, but keeps room for one. */
const tooltip: Layout = game => {
  const { globals, milliseconds } = game
  const { star_map_tooltip: number, star_map_flags: flags } = globals
  if (number < 0 || flags & (CLOSING_IN | STAR_MAP_MENU)) return []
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
  const { left: x, top: y } = cornerOf(screen)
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
  const { left, top } = isMenuOpen(game) ? cornerOf(screen) : starMapCorner(screen)
  const at = { x: Math.floor(atX) - left, y: Math.floor(atY) - top }
  if (!isMenuOpen(game)) return { screen: at }
  return { screen: at, ...under(partsOf(game, game.globals.menu, frontFont), at.x, at.y) }
}

/** Whether a finger here means a level or the start button. */
export function isOnStarMapButton(game: Game, screen: Screen, x: number, y: number): boolean {
  if (game.globals.interface_state !== STAR_MAP || isMenuOpen(game)) return false
  const { left, top } = starMapCorner(screen)
  const isOn = (picture: number, atX: number, atY: number) => {
    const { width, height } = pictureOf(PANEL, picture)
    return isIn({ x: left + atX, y: top + atY, width, height }, x, y)
  }
  return (
    isOn(START, ...START_PLACE) ||
    buttonsOf(game).some(({ button, won }) => isOn(HOLES[button.kind]! + won, button.x, button.y))
  )
}

export function starMap(layouts: Places<Layout>): void {
  layouts.add('starMap', panel, { instead: ['draw_star_map_panel'] })
  layouts.add('starMap.tooltip', tooltip, { instead: ['draw_star_map_tooltip'] })
  layouts.add('starMap.menu', menu, {
    instead: ['draw_menu_text', 'set_texture_and_draw_indexed_3'],
  })
}
