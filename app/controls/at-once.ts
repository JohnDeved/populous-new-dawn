/**
 * Improved gameplay: what the player orders happens at once. In the original it waits for the next turn,
 * which takes it into a queue, and for the one after, which carries it out: 83 to 175 ms. Until then there
 * is room for one order, and the original drops all others.
 *
 * People, buildings and tribes only change with the turns. So for the engine this is an order at the start of
 * the next turn. The way out of a mission still goes with the turns.
 *
 * In a match `hurryOrder` also sends the order to the others, see `Match.give`.
 *
 * Nor does a click or a key wait for the next tick, up to 25 ms: see `Controls.hurries`. And a click on the
 * world needs no tick of its own: see `Controls.hear`.
 */
import type { Game } from '../../bridge/game.ts'
import {
  DEMO_PLAYS,
  IMPROVED,
  inMission,
  isMenuOpen,
  LAND_SHAPING,
  LEAVES_RESULT,
  showsBox,
} from '../../bridge/situation.ts'

/** Bit of `session_flags`: the order that waits is kept for another turn. */
const KEPT = 0x100

/** The player wants improved gameplay, and nothing speaks against it now. */
export function isAtOnce(game: Game): boolean {
  const { globals, state } = game
  if (!(globals.session_flags_2 & IMPROVED) || !inMission(game)) return false
  if (globals.session_flags & KEPT || globals.demo_flags & DEMO_PLAYS) return false
  // A held button shapes the land by one step in a turn
  if (state.game_flags & LAND_SHAPING) return false
  // Until the turns have left the mission, no menu may open
  if (globals.load_level_flags & LEAVES_RESULT) return false
  return !isMenuOpen(game) && !showsBox(game)
}

/** Carry out the order that waits, if there is one. */
export function carryOut(game: Game): void {
  if (!isAtOnce(game)) return
  game.stepBox()
  if (game.waitingOrder.command) game.hurryOrder()
}
