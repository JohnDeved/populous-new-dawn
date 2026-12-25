import type { Game } from '../../game/game.ts'
import type { Interface } from '../parts.ts'
import { allLayouts } from './layouts.ts'

/** Everything over the world: panel, messages, menus. */
export function createInterface(_game: Game, _root: HTMLElement): Interface {
  allLayouts()
  return { at: () => undefined, press: () => false }
}
