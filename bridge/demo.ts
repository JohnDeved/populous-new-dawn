/** What the page has to know of the Rolling Demo before the engine comes to it (engine/converted/demo). */
import type { Game } from './game.ts'
import { DEMO_PLAYS, DEMO_SHOWS } from './situation.ts'

/** The list begins with it. */
export const FIRST_DEMO = 1
/** Kinds of an entry in the list, and of the last record of the orders. */
const [DEMO, END] = [3, 0]

export const showsDemo = ({ globals }: Game): boolean => (globals.demo_flags & DEMO_SHOWS) !== 0

/** The demo after the one that plays. After the last one the list begins again, unless it was ended. */
export function nextDemo(game: Game): number | undefined {
  const { demo_list_place: place, demo_list_count: count } = game.globals
  const list = game.list('demo_list', 'demo_entry', count)
  const all = [...list.slice(place + 1), ...list]
  return all.find(({ kind }) => kind === DEMO)?.number
}

/** In its next turn the next one begins. */
export function demoEnds(game: Game): boolean {
  if (!(game.globals.demo_flags & DEMO_PLAYS)) return false
  const { turn, kind } = game.view('demo_record', game.engine.address('demo_next_order'))
  return kind === END && game.state.turn >= turn
}

/** The one that plays is the last. The engine leads back to the menu after it. */
export function endList(game: Game): void {
  game.globals.demo_list_count = 0
}
