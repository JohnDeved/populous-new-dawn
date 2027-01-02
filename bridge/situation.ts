/**
 * What the engine shows now, and the numbers of its memory that say so. Such a number that several
 * files need stands here, and nowhere else.
 */
import type { Game } from './game.ts'

/** `interface_state`: a mission, the menus before one, the star map, the credits. */
export const [PLAYING, MENUS, STAR_MAP, CREDITS] = [2, 7, 10, 12]
/** `interface_state_3`: a screen is to be set up, runs, or is to be left. */
export const [SET_UP, RUNS, LEFT] = [1, 3, 5]
/**
 * `menu`: the main one, the question about the tutorial, saved games, Multiplayer, options, saving, the
 * single levels, which no row opens, the one over a game, Quit Game, the title page.
 */
export const [
  MAIN_MENU,
  FIRST_TIME,
  LOAD_MENU,
  MULTIPLAYER,
  OPTIONS,
  SAVE_MENU,
  LEVELS,
  GAME_MENU,
  QUIT_GAME,
  TITLE_PAGE,
] = [0, 2, 3, 4, 13, 14, 15, 16, 19, 20]
/** Bit of `menu_flags`: the pointer counts in menus. A key switches to the keys, a move back to it. */
export const MOUSE_MODE = 0x20
/** Missions of the campaign. */
export const MISSIONS = 25
/** `draw_mode`: on the ground, and the world view. */
export const [NEAR_GROUND, GLOBE] = [0, 2]
/** `pointer_tool`: a building in hand, a box is dragged around people, some are selected, a spell in hand. */
export const [BUILDING_IN_HAND, DRAGS_BOX, SELECTED, SPELL_IN_HAND] = [7, 9, 0xc, 0xd]
/** `pointer_tool` while the button is down: on an own person, or on what the selected people get as an order. */
export const [HOLDS_PERSON, HOLDS_ORDER] = [0xf, 0x10]
/**
 * Bits of `level_flags_1`: the statistics are open, the engine takes no input, for example while a flight
 * or a box shows, and the menu over the game is open.
 */
export const [STATISTICS_OPEN, LOCKED, MENU_OPEN] = [0x20, 0x10000000, 0x80000000]
/**
 * Bits of `session_flags`: the game is paused, the control panel is hidden, for example after the end
 * of a level, the mission is won or lost, and a question waits for yes or no.
 */
export const [PAUSED, NO_PANEL, WON, LOST, QUESTION] = [2, 4, 0x2000000, 0x4000000, 0x80000000]
/** Another one: a game with others, see match.ts. The start of a mission does not clear it. */
export const NETWORK = 8
/** Another one: the building in hand does not fit here. */
export const NO_PLACE = 0x200000
/** Bits of `tribe.flags`: a script says that the tribe has won or lost. */
export const [HAS_WON, HAS_LOST] = [0x40000, 0x20000]
/**
 * Bits of `load_level_flags`: the tutorial, the player leaves the result of a mission, and he has quit, so Esc in
 * the main menu does not lead back into it.
 */
export const [TUTORIAL, LEAVES_RESULT, HAS_QUIT] = [0x4000000, 0x8000000, 0x80000]
/** Bit of `session_flags_2`: the player wants no hints and alarms. */
export const NO_HINTS = 8
/** Bit of `session_flags_2`, ours: bugs of the original are repaired. The original never reads it. */
export const IMPROVED = 0x40000000
/** The same: there is room for thousands of people, see `Game.crowd`. */
export const CROWD = 0x20000000
/** Bits of `demo_flags`: the line of the Rolling Demo shows and a key ends it, a recorded game plays. */
export const [DEMO_SHOWS, DEMO_PLAYS] = [4, 0x10]
/** Bit of `session_flags`: the original hears the keys of its cheats. */
export const CHEATS_ON = 0x8000
/** Bits of `game_flags`: single missions, and the player shapes land and has a panel for that. */
export const [NO_CAMPAIGN, LAND_SHAPING] = [1, 0x20]
/**
 * Bits of `level_flags`, chosen by the player in the options: autocast, tooltips that scroll, flipped
 * rotation, people do not stay selected after an order, rotation.
 */
export const [AUTOCAST, SCROLLS, FLIPPED, LETS_GO, ROTATES] = [
  0x20000, 0x40000, 0x80000, 0x100000, 0x200000,
]
export const GAME_OPTIONS = AUTOCAST | SCROLLS | FLIPPED | LETS_GO | ROTATES
/** One more: the good quality of the sound. */
export const GOOD_SOUND = 0x4000000
/** Flag of a sound, ours: a match tells it when its object can be gone already. Then it is heard where that was. */
export const OUTLIVES = 0x1000
/** Bits of `level_flags_2`, chosen by the player too: sky, no footsteps, fine land. */
export const [SKY, NO_FOOTSTEPS, FINE_LAND] = [0x8000, 0x10000, 0x80000000]
/** Bits of `star_map_flags`: the camera closes in on a level, and a menu is open over the map. */
export const [CLOSING_IN, STAR_MAP_MENU] = [4, 0x100]
/** `message_box_state` */
export const [BOX_OPEN, BOX_OPENS, BOX_CLOSES] = [2, 3, 4]
/** `window_is_open`: the encyclopaedia. */
export const ENCYCLOPAEDIA = 2

/** Number or letter of the land, as names of files have it. */
export const landOf = ({ state }: Game): string => state.landscape_bank.toString(36)

export const inMission = ({ globals }: Game): boolean => globals.interface_state === PLAYING

export const isBookOpen = (game: Game): boolean =>
  inMission(game) && game.engine.call('window_is_open', ENCYCLOPAEDIA) !== 0

/** The message box is open or opens. No turn runs then. */
export const showsBox = ({ globals: { message_box_state: state } }: Game): boolean =>
  state === BOX_OPEN || state === BOX_OPENS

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

/** An entry of a table of counters in a tribe's record. */
export const counter = ({ engine }: Game, table: number, index: number) =>
  engine.data.getInt16(table + 2 * index, true)

/** Models of people who count, Braves to Firewarriors. */
export const FOLLOWERS = [2, 3, 4, 5, 6]
/** How many of them a tribe has. `nearby`: only near the camera. */
export function followersOf(game: Game, tribe: Game['player'], nearby = false): number {
  const table = nearby ? tribe.people_near_camera_by_model : tribe.people_by_model
  return FOLLOWERS.reduce((sum, model) => sum + counter(game, table, model), 0)
}
