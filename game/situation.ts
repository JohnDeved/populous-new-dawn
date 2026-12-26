/** What the rules show now, for whoever turns clicks and touches into orders. */
import type { Game } from './game.ts'
import { MENU_OPEN } from './input.ts'

/** `interface_state`: a mission. */
export const IN_MISSION = 2
/** `draw_mode` in the world view. */
export const GLOBE = 2
/** `pointer_tool`: a building in hand, people selected, a spell in hand. */
export const [BUILDING_IN_HAND, SELECTED, SPELL_IN_HAND] = [7, 0xc, 0xd]
/** Bit of `level_flags_1` */
const STATISTICS_OPEN = 0x20
/** Window of the encyclopaedia. */
const ENCYCLOPAEDIA = 2

export const isBookOpen = ({ rules }: Game): boolean =>
  rules.call('window_is_open', ENCYCLOPAEDIA) !== 0

/** The player sees a page or another screen instead of the world, or a menu over it. */
export const isCovered = (game: Game): boolean =>
  game.globals.interface_state !== IN_MISSION ||
  (game.globals.level_flags_1 & (MENU_OPEN | STATISTICS_OPEN)) !== 0 ||
  isBookOpen(game)
