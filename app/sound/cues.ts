import type { Game } from '../../bridge/game.ts'
import { Places } from '../../bridge/places.ts'
import type { Cue } from '../parts.ts'

/**
 * What each cue of the original plays: one of its samples, by lot. The name of a cue is its number
 * in `sound_cues`. A mod can replace one, or hook it.
 */
export function allCues(
  game: Game,
  random: (below: number) => number,
  complain?: (error: unknown, name: string) => void
): Places<Cue> {
  const cues = new Places<Cue>(complain)
  for (const [number, entry] of game.list('sound_cues', 'sound_cue').entries()) {
    cues.add(String(number), () => entry.sample + random(entry.count))
  }
  return cues
}
