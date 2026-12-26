import type { Game } from '../../game/game.ts'
import type { Files, Picture, Sound } from '../parts.ts'
import { Band } from './band.ts'
import { allCues } from './cues.ts'
import { Desk } from './desk.ts'
import { Mixer } from './mixer.ts'
import { LEAVING, Music } from './music.ts'

/** What the browser takes as a wish to hear something. */
const WISHES = ['pointerup', 'mousedown', 'keydown'] as const

const random = (below: number) => Math.floor(Math.random() * below)
/** `interface_state`: a mission runs, star map. The other screens have no ambience. */
const [PLAYING, STAR_MAP] = [2, 10]
/** Bit of `level_flags`: the option Sound Quality, with ambience and fades. */
const GOOD_SOUND = 0x4000000

/**
 * Voices, ambience and music. Menus and the star map have them too: they need `mission` once and `draw`,
 * and the star map also `tick`.
 */
export function createSound(game: Game, files: Files, picture: Picture): Sound {
  const cues = allCues(game, random, game.complain)
  const mixer = new Mixer(files)
  const desk = new Desk(
    game,
    mixer,
    picture.heard,
    (cue, object, flags) => cues.get(String(cue))?.(game, object, flags),
    random
  )
  mixer.next = voice => desk.voices.next(voice)
  mixer.done = voice => desk.voices.done(voice)
  mixer.level = voice => desk.voices.level(voice)
  const band = new Band(game, files)
  const music = new Music(game, band, random)
  band.next = parts => music.next(parts)
  band.done = () => music.done()

  const settle = () => {
    mixer.settle()
    band.settle()
  }
  document.addEventListener('visibilitychange', settle)
  for (const wish of WISHES) addEventListener(wish, () => !mixer.ready && settle(), true)

  // The music ends with its screen, and that of the next one begins after it (00457a60, 004a4960)
  game.hooks.add('set_interface_state_3_1', { after: () => band.fade() })

  let first = true
  const leaves = () => LEAVING.includes(game.read('interface_state_3'))

  return {
    cues,
    mission() {
      // The original measures the processor before, and gives it to a fast one
      if (first) game.globals.level_flags |= GOOD_SOUND
      first = false
      desk.voices.stopAll(true)
      // The mission before may have been left in a pause or in the world view
      mixer.resume()
      band.resume()
      const plays = game.read('interface_state') === PLAYING
      const packs = plays ? [`sounds ${game.read('level_number')}`] : ['effects', 'space']
      // Nobody waits for the sounds: a voice without its sample is left out
      files.load(...packs).catch((error: unknown) => game.complain(error, 'sound'))
    },
    tick() {
      if (!leaves()) {
        const screen = game.read('interface_state')
        if (screen === PLAYING || screen === STAR_MAP) desk.tick()
        return
      }
      desk.voices.stopAll(true)
      band.fade()
    },
    draw() {
      mixer.step()
      // In a mission the rules say when, see desk.ts
      if (game.read('interface_state') !== PLAYING) desk.voices.update()
      band.step()
      music.step()
    },
    play: (cue, object = 0, flags = 1) => void desk.voices.play(cue, object, flags),
  }
}
