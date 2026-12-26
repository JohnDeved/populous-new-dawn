import type { Game } from '../../game/game.ts'
import type { Files, Picture, Sound } from '../parts.ts'
import { allCues } from './cues.ts'
import { openSound } from './sound.ts'

/** What a browser takes as a wish to hear something. Of the keys not Escape. */
const WISHES = ['pointerup', 'mousedown', 'keydown'] as const

/**
 * Browsers play nothing before the first click or key, and write a warning for each try. So the
 * sound begins with the first one.
 */
export function createSound(game: Game, files: Files, picture: Picture): Sound {
  const cues = allCues(game, below => Math.floor(Math.random() * below), game.complain)
  let sound: Sound | undefined
  /** A mission has begun already. */
  let began = false

  function open() {
    if (sound || navigator.userActivation?.hasBeenActive === false) return
    sound = openSound(game, files, picture, cues)
    if (began) void sound.mission!()
  }
  for (const wish of WISHES) addEventListener(wish, open, true)

  return {
    cues,
    mission() {
      began = true
      return sound?.mission!()
    },
    tick: tick => sound?.tick!(tick),
    draw: moment => sound?.draw!(moment),
    play: (...given) => sound?.play(...given),
  }
}
