import type { Game } from '../../game/game.ts'
import type { Controls, Interface, Picture } from '../parts.ts'

/** Mouse, keyboard and touch. */
export function createControls(_game: Game, _picture: Picture, _interface: Interface): Controls {
  return { move() {}, deliver() {} }
}
