import type { Game } from '../../bridge/game.ts'
import { STAR_MAP } from '../../bridge/situation.ts'
import type { Part, Saves } from '../parts.ts'

const EVERY = 3 * 60_000

/**
 * The automatic save: every few minutes, when the page is hidden or closed, and on the star map
 * after a mission, so a won mission stays won. A hidden page stands still, so once is enough there.
 */
export function saveByItself(game: Game, saves: Saves): Part {
  setInterval(() => {
    if (!document.hidden) void saves.auto()
  }, EVERY)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void saves.auto(true)
  })
  // When a page closes, browsers often drop what it writes after this moment
  addEventListener('beforeunload', () => void saves.auto(true))
  let screen = 0
  return {
    tick() {
      const { interface_state: now } = game.globals
      if (now === STAR_MAP && screen !== STAR_MAP) void saves.auto()
      screen = now
    },
  }
}
