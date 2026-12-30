import type { Game } from '../../bridge/game.ts'
import { playBehind } from '../front.ts'
import type { Files, Picture, Sound } from '../parts.ts'
import { allCues } from './cues.ts'
import { RATE } from './mixer.ts'
import { encode } from './samples.ts'
import { openSound } from './sound.ts'

/** What a browser takes as a wish to hear something. Of the keys not Escape. */
const WISHES = ['pointerup', 'mousedown', 'keydown'] as const
const TRIES = 3

/**
 * Browsers play nothing before the first click or key, and write a warning for each try. So the
 * sound begins with the first one. Later ones bring it back if the system has taken it away.
 */
export function createSound(game: Game, files: Files, picture: Picture): Sound {
  const cues = allCues(game, below => Math.floor(Math.random() * below), game.complain)
  let sound: ReturnType<typeof openSound> | undefined
  /** A mission or another screen has begun already. */
  let began = false
  let behind = false
  /** Some devices give no sound, or only later. */
  let tries = TRIES

  function wake() {
    if (sound) return sound.settle()
    if (navigator.userActivation?.hasBeenActive === false || !tries) return
    try {
      sound = openSound(game, files, picture, cues)
      if (began) sound.begin()
    } catch (error) {
      tries--
      game.complain(error, 'sound')
    }
  }
  function begin() {
    began = true
    sound?.begin()
  }
  // The engine switches it off while it saves, also before the first click
  game.events.on('turn_sound_on', () => (game.globals.sound_on = 1))
  for (const wish of WISHES) addEventListener(wish, wake, true)

  return {
    cues,
    get behind() {
      return behind
    },
    set behind(wanted) {
      behind = wanted
      playBehind(wanted)
      sound?.settle()
    },
    mission: begin,
    screen: begin,
    tick: () => sound?.tick(),
    draw: () => sound?.draw(),
    play: (...given) => sound?.play(...given),
    async sample(content) {
      if (content instanceof Float32Array) return encode([content], RATE)
      // The browser knows WAV, MP3, OGG and more. It needs no click for this
      const context = new OfflineAudioContext(1, 1, RATE)
      const made = await context.decodeAudioData(content.slice().buffer)
      const channels = Array.from({ length: Math.min(made.numberOfChannels, 2) }, (_, i) =>
        made.getChannelData(i)
      )
      return encode(channels, RATE)
    },
  }
}
