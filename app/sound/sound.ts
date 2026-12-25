import type { Game } from '../../game/game.ts'
import type { Files, Picture, Sound } from '../parts.ts'

/** Voices, ambience and music. */
export function createSound(_game: Game, _files: Files, _picture: Picture): Sound {
  return { play() {} }
}
