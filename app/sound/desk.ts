/**
 * Everything the original decides about its sound while a game runs: the events of the rules, the
 * ambience and the voices of weak people. It knows nothing of Web Audio, see `Output`.
 */
import type { Game } from '../../game/game.ts'
import type { Heard } from '../parts.ts'
import { type Choose, FLAG, type Output, TREES, type Voice, Voices, WEAK } from './voices.ts'

const [GULL, SPACE, SHIELD] = [0x50, 0x54, 0xc3]
const [LAND, SHORE, HEIGHTS, STARS, SEA] = [0, 1, 2, 3, 4] as const
/** Cues of the layers. Two landscapes have others. */
const LAYERS = [0x1d, 0x1e, 0x1f, 0x21, 0x20]
const [LAND_OF_18, LAND_OF_5, LAND_OF_23] = [16, 22, 30]
const LAYERS_OF_23 = [0xc7, 0xc8, 0xc9, 0x21, 0xca]
const SEA_OF_18 = 0xd5
/** So many layers play at the same time. */
const LOUDEST = 3
/** How rare the sounds of nature are: one in so many pictures of the original. */
const [EVERY_GULL, EVERY_TREE, EVERY_SPACE] = [256, 128, 128]
/** `draw_mode`, `interface_state`, and a bit of `level_flags` and of `object.flags3`. */
const GLOBE = 2
const STAR_MAP = 10
const GOOD_SOUND = 0x4000000
const IS_WEAK = 0x1000

export class Desk {
  readonly voices: Voices
  private readonly game: Game
  private readonly heard: Heard
  private readonly weights = [0, 0, 0, 0, 0]
  /** The layers, the loudest first. */
  private readonly order = [LAND, SHORE, HEIGHTS, STARS, SEA] as number[]

  constructor(game: Game, output: Output, heard: Heard, choose: Choose, random: Voices['random']) {
    this.game = game
    this.heard = heard
    this.voices = new Voices(game, output, choose, random)
    this.voices.layer = voice => this.loudness(voice)
    const { events } = game
    const { voices } = this
    events.on('play_sound', (object, cue, flags) => void voices.play(cue, object, flags))
    events.on('stop_object_sound', (cue, object) => voices.stop(cue, object))
    events.on('update_fight_sounds', fight => voices.fight(fight))
    events.on('stop_all_sounds', fade => voices.stopAll(fade !== 0))
    events.on('stop_sounds_at_once', () => voices.silence())
    events.on('turn_sound_on', () => {
      voices.stopAll(true)
      // The rules switch it off while they save
      game.globals.sound_on = 1
    })
    events.on('pause_sounds', () => output.pause())
    events.on('resume_sounds', () => output.resume())
    // The original does it here, before it draws (004a4960)
    game.hooks.add('step_group_number_timers', { after: () => this.update() })
  }

  /** When the camera and all objects have moved, before the picture is drawn. */
  private update(): void {
    const { voices, heard, game } = this
    voices.update()
    if (game.globals.draw_mode === GLOBE) return
    heard.look()
    for (const id of heard.weak) {
      if (!voices.sounds(id)) voices.play(WEAK, game.object(id)!.address, FLAG.loop)
    }
    for (const { cue, object } of voices.all) {
      if (cue !== WEAK || !heard.sees(object)) continue
      const { flags3, address } = game.object(object)!
      if (!(flags3 & IS_WEAK)) voices.stop(WEAK, address)
    }
  }

  /** Wind, water, gulls and trees, once per picture of the original (00489770). */
  tick(): void {
    const { voices, heard, game, order, weights } = this
    const { landscape_bank: land, level_flags, interface_state } = game.globals
    const far = voices.inGlobe || interface_state === STAR_MAP
    if (level_flags & GOOD_SOUND) {
      this.weigh(far)
      for (let i = 0; i < LOUDEST; i++) {
        const cue = this.cueOf(order[i]!)
        if (weights[order[i]!] && !voices.playing(cue)) {
          voices.play(cue, 0, FLAG.layer | FLAG.everywhere)
        }
      }
    }
    if (far) {
      if (!voices.random(EVERY_SPACE)) voices.play(SPACE, 0, FLAG.everywhere)
      return
    }
    const atSea = heard.sea === heard.all
    if (atSea && !voices.random(EVERY_GULL) && land !== LAND_OF_23) {
      voices.play(GULL, 0, FLAG.everywhere)
    }
    if (!voices.random(EVERY_TREE) && heard.trees) {
      const cue =
        land === LAND_OF_5 ? TREES.mission5 : land === LAND_OF_23 ? TREES.mission23 : TREES.normal
      voices.play(cue, 0, FLAG.everywhere)
    }
    if (!heard.shield) voices.stop(SHIELD)
    else if (!voices.playing(SHIELD)) voices.play(SHIELD, 0, FLAG.everywhere | FLAG.loop)
  }

  /** How much of each layer is heard, by the land in the picture (00489a30). */
  private weigh(far: boolean): void {
    const { order, weights } = this
    const { all, sea, low, high } = this.heard
    weights.fill(0)
    if (far) weights[STARS] = 255
    else if (all) {
      weights[LAND] = Math.floor((low * 256) / all)
      weights[SHORE] = low + sea - Math.abs(sea - low)
      weights[HEIGHTS] = Math.floor((high * 256) / all)
      weights[SEA] = Math.floor((sea * 256) / all)
    }
    // Among equal ones the original's order counts: it only swaps
    for (let i = 0; i < order.length; i++) order[i] = i
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const [a, b] = [order[i]!, order[j]!]
        if (weights[a]! < weights[b]!) [order[i], order[j]] = [b, a]
      }
    }
  }

  private cueOf(layer: number): number {
    const land = this.game.globals.landscape_bank
    if (land === LAND_OF_23) return LAYERS_OF_23[layer]!
    return land === LAND_OF_18 && layer === SEA ? SEA_OF_18 : LAYERS[layer]!
  }

  /** 0 for the layers of another landscape (004895c0). */
  private loudness({ cue, full }: Voice): number {
    const layer = LAYERS.indexOf(cue)
    const own = layer >= 0 ? layer : cue === SEA_OF_18 ? SEA : LAYERS_OF_23.indexOf(cue)
    return this.cueOf(own) === cue ? ((this.weights[own]! * full) >> 8) & 255 : 0
  }
}
