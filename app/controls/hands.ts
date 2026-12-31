/**
 * How the player's hands move the camera, with the original's numbers at any frame rate. No
 * browser and no game here. Units: 512 per cell, 2048 per full turn. app/docs/controls.md 2.2.
 */

/** Seconds of one picture of the original. All its numbers count pictures. */
const TICK = 1 / 40
/** Per second: 15 cells, or a turn of 112.5 degrees. */
const MOVE = 7680
const SPIN = 640
const FASTER = 4
/** Units per pixel of the 640 x 480 picture while the middle button pans. */
const PAN = 12

/** Up to so many times as far away as in the normal view keys keep their speed on the screen. */
const WIDE = 2
/** Units per second that are nothing. */
const STILL = 2

/** The original's bits for a movement (merge_camera_input). */
export const [FORWARD, BACK, LEFT, RIGHT, TURN_LEFT, TURN_RIGHT, FAST] = [1, 2, 4, 8, 16, 32, 64]
/** Bits of two movements together. The same direction asked twice is fast. */
export const merge = (bits: number, more: number) => bits | more | (bits & more ? FAST : 0)

/** What the middle mouse button does, numbered like `middle_drag`. */
export type Drag = 0 | 1 | 2
export const [NO_DRAG, PANS, TURNS_VIEW] = [0, 1, 2] as const

/**
 * A speed on its way to the wanted one, with so many seconds to 1/e. Gives the new one, and the way that is made
 * meanwhile.
 */
export function soften(dt: number, speed: number, wanted: number, soft: number): [number, number] {
  const stays = Math.exp(-dt / soft)
  const before = speed - wanted
  return [wanted + before * stays, wanted * dt + before * soft * (1 - stays)]
}

/** One axis: forward, sideways or turn. */
class Glide {
  private speed = 0
  /** Still to travel after letting go. */
  private left = 0
  /** The pictures of a drag, newest last, as far as the last tick reaches. */
  private readonly times: number[] = []
  private readonly ways: number[] = []

  /** A key held at `speed` per second, or 0 to glide on. Gives the way of this picture. */
  step(dt: number, speed: number, keep: number): number {
    this.times.length = this.ways.length = 0
    if (speed) {
      this.speed = speed
      return speed * dt
    }
    if (this.speed) this.left = rest(this.speed * TICK, keep)
    this.speed = 0
    if (!this.left) return 0
    const way = this.left * (1 - keep ** (dt / TICK))
    this.left -= way
    if (Math.abs(this.left) >= 0.5) return way
    const last = this.left
    this.left = 0
    return way + last
  }

  /**
   * Dragged by `units`. The original moves by them and in the same picture by `keep` times
   * as much. What glides on after letting go comes from the last tick: mice report less
   * often than a fast screen draws.
   */
  drag(dt: number, units: number, keep: number): number {
    const { times, ways } = this
    this.speed = 0
    times.push(dt)
    ways.push(units)
    let time = 0
    let way = 0
    let i = times.length
    while (i > 0 && time < TICK) {
      const length = times[--i]!
      const used = Math.min(1, (TICK - time) / length)
      time += length * used
      way += ways[i]! * used
    }
    for (; i > 0; i--) {
      times.shift()
      ways.shift()
    }
    this.left = rest(Math.trunc(way * keep), keep)
    return units * (1 + keep)
  }

  stop(): void {
    this.speed = this.left = 0
  }

  /** The key is taken over by another movement, so nothing of it glides on. */
  give(): void {
    this.speed = 0
  }
}

/** What a speed per tick still travels: the original multiplies and cuts off in each tick. */
function rest(speed: number, keep: number): number {
  let sum = 0
  for (let v = Math.trunc(speed * keep); v; v = Math.trunc(v * keep)) sum += v
  return sum
}

export class Hands {
  /** Moved, but not yet handed to the engine. */
  x = 0
  y = 0
  angle = 0
  /** Part of the speed that is left after a tick, from the option for scrolling. */
  keep = 0.59375
  /** So much farther away than in the normal view is the eye. */
  far = 1
  /**
   * Over the whole world and in free flight keys start and stop softly, with so many seconds to 1/e. With 0 they act
   * at once and glide on, as in the original.
   */
  soft = 0
  /** How fast keys move now: forward, to the left, and turning, per second. */
  private readonly speeds = new Float64Array(3)
  private readonly forward = new Glide()
  private readonly left = new Glide()
  private readonly turn = new Glide()

  /**
   * One picture. `heading` is the angle of the camera before it, `dx` and `dy` the way of
   * the mouse in units of the screen if a button drags.
   */
  move(dt: number, heading: number, bits: number, drag: Drag = NO_DRAG, dx = 0, dy = 0): void {
    if (dt <= 0) return
    const { keep, far } = this
    // The same part of the picture in a second, and over the whole world a little less
    const wide = far > WIDE ? WIDE * (far / WIDE) ** 0.6 : far
    const move = (bits & FAST ? MOVE * FASTER : MOVE) * wide
    let forward, left
    if (drag === PANS) {
      forward = this.forward.drag(dt, dy * PAN * far, keep)
      left = this.left.drag(dt, dx * PAN * far, keep)
    } else {
      forward = this.held(0, this.forward, dt, side(bits, FORWARD, BACK) * move)
      left = this.held(1, this.left, dt, side(bits, LEFT, RIGHT) * move)
    }
    const turn =
      drag === TURNS_VIEW
        ? this.turn.drag(dt, dx, keep)
        : this.held(2, this.turn, dt, side(bits, TURN_RIGHT, TURN_LEFT) * SPIN)
    // The original turns first and then moves along the new angle: it leads by half a tick
    const along = ((heading + turn * (0.5 + TICK / (2 * dt))) * Math.PI) / 1024
    const sin = Math.sin(along)
    const cos = Math.cos(along)
    this.x += forward * sin - left * cos
    this.y += forward * cos + left * sin
    this.angle += turn
  }

  /** The way of a key that asks for this speed. What glides on after a drag is added. */
  private held(axis: number, glide: Glide, dt: number, wanted: number): number {
    const { keep, speeds, soft } = this
    if (!soft) {
      speeds[axis] = wanted
      return glide.step(dt, wanted, keep)
    }
    glide.give()
    const [speed, way] = soften(dt, speeds[axis]!, wanted, soft)
    speeds[axis] = wanted || Math.abs(speed) >= STILL ? speed : 0
    return way + glide.step(dt, 0, keep)
  }

  /**
   * One picture in which fingers hold the land: it moves by exactly this, in units of the map. What
   * glides on afterwards is the same as after a drag.
   */
  pull(dt: number, heading: number, x: number, y: number, turn: number): void {
    if (dt <= 0) return
    const along = (heading * Math.PI) / 1024
    const [sin, cos] = [Math.sin(along), Math.cos(along)]
    const { keep } = this
    const share = 1 / (1 + keep)
    this.forward.drag(dt, (x * sin + y * cos) * share, keep)
    this.left.drag(dt, (y * sin - x * cos) * share, keep)
    this.turn.drag(dt, turn * share, keep)
    this.x += x
    this.y += y
    this.angle += turn
  }

  /** End every glide and forget what the engine has not got yet. */
  stop(): void {
    this.x = this.y = this.angle = 0
    this.forward.stop()
    this.left.stop()
    this.turn.stop()
    this.speeds.fill(0)
  }
}

/** 1 or -1 for a direction, 0 for none. If both are asked, the first one wins. */
const side = (bits: number, plus: number, minus: number) =>
  bits & plus ? 1 : bits & minus ? -1 : 0
