/**
 * Improved gameplay: what the player orders happens at once. In the original it waits for the next turn,
 * which takes it into a queue, and for the one after, which carries it out: 83 to 175 ms. Until then there
 * is room for one order, and the original drops all others.
 *
 * People, buildings and tribes only change with the turns. So for the rules this is an order at the start of
 * the next turn. The way out of a mission still goes with the turns.
 */
import type { Game } from '../../game/game.ts'
import {
  DEMO_PLAYS,
  IMPROVED,
  inMission,
  isMenuOpen,
  LAND_SHAPING,
  LEAVES_RESULT,
  showsBox,
} from '../../game/situation.ts'

/** Bits of `session_flags`: other people play too, and the order that waits is kept for another turn. */
const NOT_ALONE = 8 | 0x100

/** Carry out the order that waits, if there is one and the player wants improved gameplay. */
export function carryOut(game: Game): void {
  const { globals, state } = game
  if (!(globals.session_flags_2 & IMPROVED) || !inMission(game)) return
  if (globals.session_flags & NOT_ALONE || globals.demo_flags & DEMO_PLAYS) return
  // A held button shapes the land by one step in a turn
  if (state.game_flags & LAND_SHAPING) return
  // Until the turns have left the mission, no menu may open
  if (globals.load_level_flags & LEAVES_RESULT) return
  if (isMenuOpen(game) || showsBox(game)) return
  if (game.waitingOrder.command) game.hurryOrder()
}
