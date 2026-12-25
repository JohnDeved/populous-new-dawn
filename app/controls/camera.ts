import type { Game } from '../../game/game.ts'
import type { Camera } from '../parts.ts'

/** The view preset in use, or what is between two of them. */
const VIEW = 0x88f004
/** Place of the pitch in the record of a tribe. */
const PITCH = 0x2e

/** The camera as it is shown: the original moves it with each tick, we blend. */
export class CameraMan {
  private readonly game: Game

  constructor(game: Game) {
    this.game = game
  }

  /** Before and after each tick of the rules. */
  before(): void {}
  after(): void {}

  at(_tickPart: number): Camera {
    const { game } = this
    const { player } = game
    const view = game.view('vconfig_struct', VIEW)
    // While the view changes, the original draws with the size and pitch it put into the record
    // before the last step (0047f480). Pitch has no name there
    const pitch = game.rules.data.getInt16(player.address + PITCH, true)
    return {
      x: player.camera_x,
      y: player.camera_y,
      angle: player.camera_angle,
      curvature: view.curvature,
      scale: player.camera_scale,
      pitch,
      centreX: view.centre_offset_x,
      centreY: view.centre_offset_y,
      horizon: view.horizon_row,
      preset: 0,
      globe: game.globals.draw_mode === 0 ? 0 : 1,
    }
  }
}
