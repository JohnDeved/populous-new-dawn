/**
 * Improved gameplay: what the player orders happens at once. In the original it waits for the next turn,
 * which takes it into a queue, and for the one after, which carries it out: 83 to 175 ms. Until then there
 * is room for one order, and the original drops all others.
 *
 * People, buildings and tribes only change with the turns. So for the engine this is an order at the start of
 * the next turn. The way out of a mission still goes with the turns.
 *
 * One thing waits a turn longer, as in the original: a cast shortly before a hit throws the Shaman, see `carryOut`.
 *
 * In a match `hurryOrder` also sends the order to the others, see `Match.give`, and `announceCast` tells of a cast
 * that waits.
 *
 * Nor does a click or a key wait for the next tick, up to 25 ms: see `Controls.hurries`. And a click on the
 * world needs no tick of its own: see `Controls.hear`.
 */
import { comesSoon } from '../../bridge/ahead.ts'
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
/** The order for a cast. */
const CAST = 0x51
/** Bit of `flags4`: a hit has thrown this person. */
const FLIES = 0x400
/** The original carries an order out in the second turn from now. */
const LATER = 2
/** So many ticks a cast waits at most, 300 ms. A match whose line is down has no next turn. */
const WAITS = 12

/** A cast that waits until the next turn is over, `order_turn` before that, and the ticks since then. */
interface Held {
  turn: number
  ticks: number
  cast: [command: number, first: number, second: number]
}
const held = new WeakMap<Game, Held>()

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

/**
 * Carry out the order that waits, if there is one.
 *
 * A cast that is carried out in the turn in which a Blast throws the Shaman, or while she flies, saves her from
 * the hard landing. One turn earlier it does not. After the push no click counts. So players click before it, and
 * the turn that an order waits in the original brings the cast into the air. Such a cast waits here too.
 */
export function carryOut(game: Game): void {
  const atOnce = isAtOnce(game)
  if (atOnce) {
    game.stepBox()
    const { command, arg1, arg2 } = game.waitingOrder
    if (command === CAST && isThrownSoon(game)) {
      held.set(game, { turn: game.state.order_turn, ticks: 0, cast: [command, arg1, arg2] })
      game.announceCast(arg1 >>> 27)
      game.engine.call('clear_staged_packets')
    } else if (command) game.hurryOrder()
  }
  const one = held.get(game)
  if (!one) return
  if (atOnce && one.turn === game.state.order_turn && one.ticks++ < WAITS) return
  held.delete(game)
  game.order(...one.cast)
  if (atOnce) game.hurryOrder()
}

/** A cast waits for its turn. What the player does now has to wait behind it. */
export const holdsCast = (game: Game): boolean => held.has(game)

/** Another mission begins. */
export const dropCast = (game: Game): unknown => held.delete(game)

/** The Shaman of the player stands or walks, and a hit throws her before the original would carry out an order. */
function isThrownSoon(game: Game): boolean {
  const { shaman } = game.player
  if (!shaman) return false
  const flies = () => (game.view('person', shaman).flags4 & FLIES) !== 0
  // With a higher game speed the engine plays more than one turn in the time of a turn
  return !flies() && comesSoon(game, LATER * (game.globals.extra_turns + 1), flies)
}
