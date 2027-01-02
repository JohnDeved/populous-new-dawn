import type { Game } from '../../bridge/game.ts'
import { landOf, PLAYING, STAR_MAP } from '../../bridge/situation.ts'
import { onFront } from '../front.ts'
import type { Files, Picture, Sound } from '../parts.ts'
import { Band } from './band.ts'
import { Desk } from './desk.ts'
import { Mixer } from './mixer.ts'
import { LEAVING, Music } from './music.ts'
import { OWN_CUE } from './voices.ts'

const random = (below: number) => Math.floor(Math.random() * below)

/**
 * Voices, ambience and music. Menus and the star map have them too.
 */
export function openSound(game: Game, files: Files, picture: Picture, cues: Sound['cues']) {
  const mixer = new Mixer(files)
  /** Cues of mods: their numbers begin with `OWN_CUE`. */
  const names: string[] = []
  const desk = new Desk(
    game,
    mixer,
    picture.heard,
    (cue, object, flags) => cues.get(names[cue - OWN_CUE] ?? String(cue))?.(game, object, flags),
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
  onFront(settle)
  // Those of the last mission have left the memory just before
  game.events.on('mission', () => mixer.forget())

  // The music ends with its screen, and that of the next one begins after it (00457a60, 004a4960)
  game.hooks.add('set_interface_state_3_1', { after: () => band.fade() })

  const leaves = () => LEAVING.includes(game.read('interface_state_3'))

  /** A mission or another screen begins. */
  function begin() {
    desk.voices.stopAll(true)
    // The mission before may have been left in a pause or in the world view
    mixer.resume()
    band.resume()
    const plays = game.read('interface_state') === PLAYING
    const packs = plays ? [`sounds ${landOf(game)}`] : ['effects', 'space']
    // Nobody waits for the sounds: a voice without its sample is left out
    files.later(...packs).catch((error: unknown) => game.complain(error, 'sound'))
  }

  return {
    /** Plays or rests, as it should now. */
    settle,
    begin,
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
      desk.voices.quiet = picture.far
      mixer.step()
      // In a mission the engine says when, see desk.ts
      if (game.read('interface_state') !== PLAYING) desk.voices.update()
      band.step()
      music.step()
    },
    play(cue: number | string, object = 0, flags = object ? 0 : 1) {
      if (typeof cue === 'string' && !names.includes(cue)) names.push(cue)
      const number = typeof cue === 'string' ? OWN_CUE + names.indexOf(cue) : cue
      desk.voices.play(number, object, flags)
    },
  }
}
