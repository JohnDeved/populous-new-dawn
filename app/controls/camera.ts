import type { Game } from '../../game/game.ts'
import type { Camera } from '../parts.ts'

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
    const { player } = this.game
    return {
      x: player.camera_x,
      y: player.camera_y,
      angle: player.camera_angle,
      curvature: 0,
      scale: 0,
      pitch: 0,
      centreX: 0,
      centreY: 0,
      horizon: 0,
      preset: 0,
      globe: 0,
    }
  }
}
