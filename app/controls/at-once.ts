/**
 * Improved gameplay: what the player orders happens at once. In the original it waits for the next turn,
 * which takes it into a queue, and for the one after, which carries it out: 83 to 175 ms. Until then there
 * is room for one order, and the original drops all others.
 *
 * People, buildings and tribes only change with the turns. So for the engine this is an order at the start of
 * the next turn. The way out of a mission still goes with the turns.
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

/** Bits of `session_flags`: other people play too, and the order that waits is kept for another turn. */
const NOT_ALONE = 8 | 0x100

/** First byte of `camera_command`: a selection box begins, goes on or ends. */
const [BOX_BEGINS, BOX_ENDS] = [0x6a, 0x6c]

/** The player wants improved gameplay, and nothing speaks against it now. */
export function isAtOnce(game: Game): boolean {
  const { globals, state } = game
  if (!(globals.session_flags_2 & IMPROVED) || !inMission(game)) return false
  if (globals.session_flags & NOT_ALONE || globals.demo_flags & DEMO_PLAYS) return false
  // A held button shapes the land by one step in a turn
  if (state.game_flags & LAND_SHAPING) return false
  // Until the turns have left the mission, no menu may open
  if (globals.load_level_flags & LEAVES_RESULT) return false
  return !isMenuOpen(game) && !showsBox(game)
}

/** Carry out the order that waits, if there is one. */
export function carryOut(game: Game): void {
  if (!isAtOnce(game)) return
  stepBox(game)
  if (game.waitingOrder.command) game.hurryOrder()
}

/**
 * When its button comes up, a selection box only notes a command for the camera. The order comes from that
 * after the input was read, too late for `carryOut`: it would wait for the turns. And when the button goes
 * down, the place of the box is only noted there too, and a release in the same tick would overwrite it.
 */
function stepBox({ engine, player }: Game): void {
  const command = engine.address('camera_command')
  const kind = engine.bytes[command]!
  if (kind < BOX_BEGINS || kind > BOX_ENDS) return
  engine.call('step_box_drag', player.address, command)
  engine.call('clear_rddata_chunk')
}
