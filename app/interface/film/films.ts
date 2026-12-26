import type { Game } from '../../../game/game.ts'

/** The films that the original plays: its logo, the story, the end and "Coming Soon". */
export type FilmName = 'blogo' | 'p3intro1' | 'outro' | 'trailer'

export interface Films {
  /**
   * Shows a film over everything, until it ends or somebody presses a key or button. It never fails:
   * a film that cannot be shown is left out. The original's program stands still meanwhile, so
   * the main loop must wait too, as long as `playing` is true.
   */
  play(name: FilmName): Promise<void>
  /** Also true from the moment on when the rules ask for a film with `play_video`. */
  readonly playing: boolean
}

/** `packs` is the address of the folder with the packed files. */
export function createFilms(_game: Game, _packs: string): Films {
  return { play: async () => {}, playing: false }
}
