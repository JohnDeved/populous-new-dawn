import type { Game } from '../../bridge/game.ts'
import type { Picture } from '../parts.ts'
import type { CameraMan } from './camera.ts'

interface Place {
  x: number
  y: number
}

const [WORLD, HALF_TURN] = [0x10000, 1024]
/** Two fingers turn the view once they have turned so far, or a pinch would turn it by accident. */
const TWIST = (8 * Math.PI) / 180
/** The land follows no faster than this, in units of the map per second. Near the horizon it would. */
const FASTEST = 200_000
/** If a finger is in the sky, it holds the first land below it. Units between two tries. */
const DOWN = 12
/** To find what is under a finger: units of the map to look aside, longest step, and tries. */
const [ASIDE, LONGEST, TRIES] = [64, 4096, 8]
/** Close enough, in units of the screen. */
const CLOSE = 0.02

/** The short way around the world. */
const short = (way: number) => way - WORLD * Math.round(way / WORLD)

/**
 * The land sticks to the fingers. A point of the map stays under the finger, or in the middle of
 * two, and two fingers also turn the land around it.
 */
export class Hold {
  private readonly game: Game
  private readonly picture: Picture
  private readonly camera: CameraMan
  /** The point that is held, and how far below the fingers. */
  private readonly held = { x: 0, y: 0, height: 0 }
  private below = 0
  private holds = false
  /** Direction from one finger to the other, and whether they turn the land already. */
  private direction = 0
  private turns = false
  /** The row in the middle of two fingers. In a free flight it tilts the view. */
  private row = 0
  /** The point of the map that is under the fingers now. */
  private readonly now = { x: 0, y: 0 }
  private readonly found: [Place, Place, Place] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]

  constructor(game: Game, picture: Picture, camera: CameraMan) {
    this.game = game
    this.picture = picture
    this.camera = camera
  }

  /** Take hold of what is under the fingers, one or two. */
  grab(one: Place, two = one, bottom = Infinity): void {
    const [x, y] = [(one.x + two.x) / 2, (one.y + two.y) / 2]
    this.direction = Math.atan2(two.y - one.y, two.x - one.x)
    this.turns = this.holds = false
    this.row = y
    for (this.below = 0; y + this.below < bottom; this.below += DOWN) {
      const { ground } = this.picture.pick(x, y + this.below)
      if (!ground) continue
      this.held.x = ground.x
      this.held.y = ground.y
      this.held.height = this.game.engine.call('calc_point_height', ground.x, ground.y)
      this.holds = true
      return
    }
  }

  /** Once per picture. */
  move(dt: number, one: Place, two = one): void {
    const { camera, held, now } = this
    const { x, y, angle } = camera.seen
    const turn = one === two ? 0 : this.twist(Math.atan2(two.y - one.y, two.x - one.x))
    if (one !== two && camera.inFlight) {
      const row = (one.y + two.y) / 2
      camera.pull(dt, 0, 0, turn, row - this.row)
      this.row = row
      return
    }
    if (!this.holds || !this.find((one.x + two.x) / 2, (one.y + two.y) / 2 + this.below))
      return camera.pull(dt, 0, 0, turn)
    // The point that is there now, ahead and to the left of the camera, and still after the turn
    const [wayX, wayY] = [short(now.x - x), short(now.y - y)]
    const [sin, cos] = [Math.sin((angle * Math.PI) / 1024), Math.cos((angle * Math.PI) / 1024)]
    const [ahead, left] = [wayX * sin + wayY * cos, wayY * sin - wayX * cos]
    const later = ((angle + turn) * Math.PI) / HALF_TURN
    const [newSin, newCos] = [Math.sin(later), Math.cos(later)]
    // There has to be the one that is held
    const moveX = short(held.x - (ahead * newSin - left * newCos) - x)
    const moveY = short(held.y - (ahead * newCos + left * newSin) - y)
    const share = Math.min(1, (FASTEST * dt) / (Math.hypot(moveX, moveY) || 1))
    camera.pull(dt, moveX * share, moveY * share, turn)
  }

  /** How far the camera has to turn, 2048 for all around. */
  private twist(direction: number): number {
    let way = direction - this.direction
    way -= 2 * Math.PI * Math.round(way / (2 * Math.PI))
    if (!this.turns) {
      if (Math.abs(way) < TWIST) return 0
      this.turns = true
      way -= Math.sign(way) * TWIST
    }
    this.direction = direction
    return (-way * HALF_TURN) / Math.PI
  }

  /** Which point at the height of the held one is at this place of the screen? */
  private find(x: number, y: number): boolean {
    const { now, held, picture, found } = this
    now.x = held.x
    now.y = held.y
    for (let i = 0; i < TRIES; i++) {
      const here = picture.project(now.x, now.y, held.height, found[0])
      const right = picture.project(now.x + ASIDE, now.y, held.height, found[1])
      const down = picture.project(now.x, now.y + ASIDE, held.height, found[2])
      if (!here || !right || !down) return false
      const [missX, missY] = [x - here.x, y - here.y]
      if (Math.abs(missX) + Math.abs(missY) < CLOSE) return true
      const [a, b] = [(right.x - here.x) / ASIDE, (down.x - here.x) / ASIDE]
      const [c, d] = [(right.y - here.y) / ASIDE, (down.y - here.y) / ASIDE]
      const area = a * d - b * c
      if (Math.abs(area) < 1e-9) return false
      const [stepX, stepY] = [(missX * d - missY * b) / area, (missY * a - missX * c) / area]
      const share = Math.min(1, LONGEST / (Math.hypot(stepX, stepY) || 1))
      now.x += stepX * share
      now.y += stepY * share
    }
    return false
  }
}
