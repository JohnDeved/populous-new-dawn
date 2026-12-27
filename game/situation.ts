/** What the rules show now, and the numbers that say so. */
import type { Game } from './game.ts'

/** `interface_state`: a mission, the menus before one, the star map, the credits. */
export const [PLAYING, MENUS, STAR_MAP, CREDITS] = [2, 7, 10, 12]
/** `draw_mode`: the world view. */
export const GLOBE = 2
/** `pointer_tool`: a building in hand, people selected, a spell in hand. */
export const [BUILDING_IN_HAND, SELECTED, SPELL_IN_HAND] = [7, 0xc, 0xd]
/**
 * Bits of `level_flags_1`: the statistics are open, the rules take no input, for example while a flight
 * or a box shows, and the menu over the game is open.
 */
export const [STATISTICS_OPEN, LOCKED, MENU_OPEN] = [0x20, 0x10000000, 0x80000000]
/**
 * Bits of `session_flags`: the control panel is hidden, for example after the end of a level, and the
 * mission is won or lost.
 */
export const [NO_PANEL, WON, LOST] = [4, 0x2000000, 0x4000000]
/** Bit of `star_map_flags`: a menu is open over it. */
export const STAR_MAP_MENU = 0x100
/** `message_box_state`: the box is open. */
export const BOX_OPEN = 2
/** `menu`: the options of the original. */
export const OPTIONS = 13
/** `window_is_open`: the encyclopaedia. */
const ENCYCLOPAEDIA = 2

export const inMission = ({ globals }: Game): boolean => globals.interface_state === PLAYING

export const isBookOpen = (game: Game): boolean =>
  inMission(game) && game.rules.call('window_is_open', ENCYCLOPAEDIA) !== 0

export const isMenuOpen = ({ globals }: Game): boolean => (globals.level_flags_1 & MENU_OPEN) !== 0

/** The options are open. We have settings of our own in their place, see app/windows/settings. */
export const showsOptions = (game: Game): boolean =>
  game.globals.menu === OPTIONS &&
  (game.globals.interface_state === MENUS || (inMission(game) && isMenuOpen(game)))

/** The player sees a page or another screen instead of the world, or a menu over it. */
export const isCovered = (game: Game): boolean =>
  !inMission(game) ||
  (game.globals.level_flags_1 & (MENU_OPEN | STATISTICS_OPEN)) !== 0 ||
  isBookOpen(game)
