import type { Game } from '../../../game/game.ts'
import { wordsAt } from '../messages/words.ts'

/** Texts with the names of missions 1 to 25. In between lie the names of their places. */
const NAMES = [
  610, 640, 647, 653, 660, 663, 667, 671, 674, 678, 683, 685, 687, 689, 691, 693, 696, 698, 700,
  706, 708, 712, 714, 716, 718,
]
/** The names in the files of the other levels, 256 bytes each. */
const OTHERS = 0x9fd108

/** Such as "09 : Fire in the Mist" (004c3c40). */
export function levelName(game: Game, level: number): string {
  const name = NAMES[level - 1]
  if (name) return `${String(level).padStart(2, '0')} : ${game.text(name)}`
  return wordsAt(game, OTHERS + 0x100 * level)
}
