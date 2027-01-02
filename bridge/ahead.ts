import type { Game } from './game.ts'

/**
 * Whether this comes within so many turns, if nobody gives an order. The game plays them and goes back: nothing
 * is shown or heard, no hook runs, and the memory is as it was. The scripts rest, which is right for a few turns:
 * what they order now takes longer. It copies the whole memory, a few milliseconds. So it is for a click, not for
 * every turn.
 */
export function comesSoon(game: Game, turns: number, comes: () => boolean): boolean {
  const { engine, events, hooks } = game
  game.finishTurn()
  const before = engine.bytes.slice()
  events.silent = hooks.rest = true
  try {
    for (let i = 0; i < turns; i++) {
      engine.guarded(() => engine.call('main_loop_inner'))
      if (comes()) return true
    }
    return false
  } finally {
    events.silent = hooks.rest = false
    engine.bytes.set(before)
  }
}
