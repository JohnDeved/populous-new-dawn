/**
 * Improved gameplay: what the player orders happens at once. In the original it waits for the next turn,
 * which takes it into a queue, and for the one after, which carries it out: 83 to 175 ms. Until then there
 * is room for one order, and the original drops all others.
 *
 * People, buildings and tribes only change with the turns. So for the rules this is an order at the start of
 * the next turn.
 */
import type { Game } from '../../game/game.ts'
import { DEMO_PLAYS, IMPROVED, inMission, isMenuOpen, showsBox } from '../../game/situation.ts'

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i)

/**
 * Commands of `process_tribe_cmd`. All others wait as in the original: they leave the mission, belong to
 * games with others, or shape land for as long as a button is held, one step in a turn.
 */
const AT_ONCE = new Set(
  [
    // Plans, guard posts, taking down, swamps
    [0x0e, 0x11, 0x40, 0x62, 0x69, 0x78, 0x7a],
    // Who is selected, and groups
    [0x1e, 0x2a, 0x46, 0x47, 0x48, 0x53, 0x54, 0x55, 0x61, 0x66, 0x67, 0x6d],
    [0x71, 0x72, 0x77, 0x79, 0x7b, 0x7d, 0x7f, 0x80, 0x81],
    // Orders for them, planned ones too
    [0x27, 0x2b, 0x60, 0x68, 0x7c, 0x7e, 0x82, ...range(0x37, 0x3e), ...range(0x57, 0x5e)],
    // Spells and their charging
    [0x51, 0x56, 0x6e, 0x6f, 0x74, 0x75],
    // Speed of the game, a Spy who is looked at, only nearby
    [0x15, 0x4e, 0x5f],
  ].flat()
)

/** Bits of `session_flags`: other people play too, and the order that waits is kept for another turn. */
const NOT_ALONE = 8 | 0x100

/** Carry out the order that waits, if there is one and the player wants improved gameplay. */
export function carryOut(game: Game): void {
  const { globals } = game
  if (!(globals.session_flags_2 & IMPROVED) || !inMission(game)) return
  if (globals.session_flags & NOT_ALONE || globals.demo_flags & DEMO_PLAYS) return
  if (isMenuOpen(game) || showsBox(game)) return
  if (AT_ONCE.has(game.waitingOrder.command)) game.hurryOrder()
}
