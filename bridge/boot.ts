import type { Game } from './game.ts'
import { readImage } from './image.ts'

/** Written by tools/pack.ts: the tables of the program, without any of its code. */
export const TABLES = 'start.bin'
/** As in the original without an entry in the registry. */
const TICKS_PER_SECOND = 40
/** Bit of `load_level_flags` that the original sets before it reads its options. */
const STARTED = 0x100
const ENGLISH = 0

/**
 * What the original does between its start and the main menu (004a4450), as far as the engine
 * needs it. The files of the pack `core` must be in memory.
 */
export function boot(game: Game, readFile: (path: string) => Uint8Array | undefined): void {
  const tables = readFile(TABLES)
  if (!tables) throw new Error(`${TABLES} is missing`)
  game.restore(readImage(tables).image)
  game.write('frame_rate_limit', TICKS_PER_SECOND)
  // It measures this in the menu
  game.write('frames_last_second', TICKS_PER_SECOND)
  game.write('frame_rate_without_limit', TICKS_PER_SECOND)
  game.write('menu_tribe_count', 2)
  game.write('load_level_flags', game.read('load_level_flags') | STARTED)
  game.engine.guarded(() => {
    game.engine.call('apply_default_options')
    game.engine.call('init_lang', ENGLISH)
    game.engine.call('init_all')
    // This belongs to the first picture of the main menu
    game.engine.call('set_up_menus')
  })
}
