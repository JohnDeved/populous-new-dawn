/**
 * What the original's music plays: a long, quiet drone, and drums that follow the mood of the
 * fights. What plays them is a `Player`.
 */
import type { Game } from '../../game/game.ts'

export interface Player {
  /** Starts a drone, 1 to 5, and with it a set of drums, 0 to 9. It asks `next` for each part. */
  start(drone: number, drums?: number): void
  /** Quieter and quieter, then `done`. */
  fade(): void
  pause(): void
  resume(): void
}

/** The drone of the menus. A mission has one of the others. */
const MENU_DRONE = 1
const [DRONES, SETS] = [4, 10]
/** `interface_state`: a mission runs, menus. The star map is silent. */
const [PLAYING, MENUS] = [2, 7]
/** `interface_state_3`: this screen ends, and the next one may be set up already. */
export const LEAVING = [4, 5]
/** `draw_mode`: the world view. */
const GLOBE = 2
/** `combat_mood` */
const [QUIET, MARCHING] = [0, 1]
/** Parts of a set of drums. The first is silence, and not every set has the last. */
const [SILENCE, MARCH, FIGHT, FIERCE] = [1, 2, 3, 4]

export class Music {
  private readonly game: Game
  private readonly player: Player
  private readonly random: (below: number) => number
  private plays = false
  /** Fight parts in a row. */
  private rounds = 0
  /** After a fight comes a march, and then silence. */
  private fought = false
  private calms = false

  constructor(game: Game, player: Player, random: (below: number) => number) {
    this.game = game
    this.player = player
    this.random = random
    const { events } = game
    events.on('start_level_music', () => this.start())
    events.on('stop_music', () => player.fade())
    events.on('pause_music', () => player.pause())
    events.on('resume_music', () => player.resume())
    // The end of a pause wakes everything, also the music that waits for the end of the world view
    events.on('resume_sounds', () => player.resume())
  }

  /** Once per picture: the original starts its music whenever there is none (004a4960). */
  step(): void {
    const { interface_state: screen, draw_mode, world_view_step } = this.game.globals
    const inWorld = draw_mode !== GLOBE && !world_view_step
    if (screen === MENUS || (screen === PLAYING && inWorld)) this.start()
  }

  /** 0048b500 */
  private start(): void {
    const { music_mode, interface_state, interface_state_3 } = this.game.globals
    if (this.plays || !music_mode || LEAVING.includes(interface_state_3)) return
    this.plays = true
    this.fought = this.calms = false
    const drone = 2 + this.random(DRONES)
    const drums = this.random(SETS)
    if (interface_state === MENUS) this.player.start(MENU_DRONE)
    else this.player.start(drone, drums)
  }

  /** The next part of a set with so many (0048c230). */
  next(parts: number): number {
    const { combat_mood: mood } = this.game.globals
    if (this.calms) {
      this.calms = false
      return SILENCE
    }
    if (mood === QUIET || mood === MARCHING) this.rounds = 0
    if (mood === MARCHING) return MARCH
    if (mood === QUIET) {
      this.calms = this.fought
      this.fought = false
      return this.calms ? MARCH : SILENCE
    }
    this.fought = true
    this.rounds = (this.rounds % FIERCE) + 1
    return this.rounds === FIERCE && parts === FIERCE ? FIERCE : FIGHT
  }

  /** The music has faded away. */
  done(): void {
    this.plays = false
  }
}
