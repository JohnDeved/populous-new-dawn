/**
 * The free zoom of 2D-HD as one number: how many octaves farther away the eye is than in the normal view. So -1
 * is twice as near, and all is twice as large. The lens stays the same. No browser and no game in here.
 */
import type { Camera } from '../parts.ts'
import type { View } from './views.ts'

/** The places at which the engine has its three views. The whole world is at about 2.9, see `Zoom.most`. */
export const [CLOSE, NORMAL, HIGH] = [-1, 0, 1]
/** Their numbers in the engine, and how these look down: see `Camera.pitch`. */
export const PRESETS = [3, 0, 2]
const PITCHES = [1988, 1932, 1732, 1536]
/** Pixels of the wheel for a whole step, and the most that one event counts: a part of a step. */
const [WHEEL, MOST] = [360, 0.6]
/** A pinch on a trackpad comes in much smaller numbers. */
const PINCH = 70
/** Steps in a second while the key is held, and what a short press does at least. */
const [HELD, PRESSED] = [1.6, 0.25]
/** Seconds to 1/e of the way: for the wheel and keys, for fingers, and where the engine leads. */
export const [SOFT, FINGERS, LED] = [0.09, 0.03, 0.25]
/** Steps in a second, at the most, where the engine leads. */
const FASTEST = 3.6
/** The engine gets the next view after this many seconds of rest, and so far beyond the middle between two. */
const [RESTS, PLAY] = [0.3, 0.1]
/** As `EYE` in view.ts. */
export const EYE = 6500
/**
 * At these places the camera looks down by so many degrees: little and evenly, as most of the way is distance.
 * The second is steeper all the way.
 */
const PLACES = [-1, 0, 1, 2, 2.65]
export const TILTS = { calm: [17, 23, 40, 66, 90], steep: [28, 38, 48, 68, 90] }
/** So far the player can tilt the view himself, in degrees. Farther out than this place he cannot. */
const [LEAST, LARGEST, UPRIGHT] = [12, 65, 1.5]
/** The size of the world, in cells: as the original bends its land, and smaller far out. */
const CELL = 256
const SIZES = [44.5, 44.5, 44.5, 39, 34]
/** Units of the screen from its middle down to the point that the camera looks at. Then more of the sky is seen. */
const LOWER = [44, 44, 30, 0, 0]
/** The world takes this part of the smaller side of the picture, from its middle to its edge. */
const FILLS = 0.45
/** In free flight the eye goes down to this place, and at these places the lens is so many times as wide. */
const LOWEST = -3.2
const [LOW, WIDE] = [
  [-3, -2, -1, 0],
  [2.3, 2.1, 1.5, 1],
]
/** So many degrees it can look up from the edge of the land, and down from level. */
const [SKY, DOWN] = [40, 88]
/**
 * A triangle of the land with a corner behind the eye is not drawn, and it is so long in units of the camera. So low
 * down the eye keeps a way from the land by which that is out of the picture.
 */
const TRIANGLE = 300
/** What it looks at is so many times the usual way from it, at least and at most. Beyond that it is in the air. */
const [CLOSEST, REACH] = [0.2, 1.6]
/** Seconds to 1/e in which keys change its height, and in which the lens gets wider. */
const [CLIMBS, WIDENS] = [0.2, 0.3]
const DEGREE = Math.PI / 180
/** Tries that find a place by a number that grows with it. */
const TRIES = 24

/**
 * An eye over the ball: how high, how steeply it looks down from level there, and how far around the ball the point is
 * that it looks at. Both in radians.
 */
interface Eye {
  high: number
  look: number
  ahead: number
}
function eyeOf(back: number, pitch: number, radius: number, raise: number): Eye {
  const [along, up] = [back * Math.cos(pitch), radius + raise + back * Math.sin(pitch)]
  const ahead = Math.atan2(along, up)
  return { high: Math.hypot(along, up) - radius, look: pitch + ahead, ahead }
}

/** A smooth curve through points that never turns back between them. */
export class Curve {
  private readonly at: readonly number[]
  private readonly values: readonly number[]
  private readonly slopes: number[]

  /** `last`: the slope at the end. Without it the curve ends as it comes. */
  constructor(at: readonly number[], values: readonly number[], last?: number) {
    this.at = at
    this.values = values
    const ways = at.slice(1).map((x, i) => (values[i + 1]! - values[i]!) / (x - at[i]!))
    this.slopes = at.map((_, i) => {
      const [before, after] = [ways[i - 1] ?? ways[i]!, ways[i] ?? ways[i - 1]!]
      return before * after > 0 ? (2 * before * after) / (before + after) : 0
    })
    if (last !== undefined) this.slopes[at.length - 1] = last
  }

  of(x: number): number {
    const { at, values, slopes } = this
    const end = at.length - 1
    if (x <= at[0]!) return values[0]! + slopes[0]! * (x - at[0]!)
    if (x >= at[end]!) return values[end]! + slopes[end]! * (x - at[end]!)
    let i = 0
    while (x > at[i + 1]!) i++
    const wide = at[i + 1]! - at[i]!
    const t = (x - at[i]!) / wide
    const [from, to] = [values[i]!, values[i + 1]!]
    const [a, b] = [slopes[i]! * wide, slopes[i + 1]! * wide]
    return from + t * (a + t * (3 * (to - from) - 2 * a - b + t * (2 * (from - to) + a + b)))
  }
}

export class Zoom {
  /** What is shown, and what the player wants. */
  z = NORMAL
  target = NORMAL
  /** The whole world is in the picture. */
  most = 3
  /** There the eye is so many octaves farther away than in the normal view. A view that shows more needs less. */
  private end = 3
  /** The last place among the views of the engine that the player has wanted. */
  ground = NORMAL
  /** How far the player has tilted the view, in degrees. */
  tilted = 0
  /** It goes back to the usual tilt. */
  levels = false
  /**
   * Free flight: here the place says how high the eye is, wherever it looks. `tilted` counts from how it usually looks
   * down there, and `ahead` is the way from the land under the eye to the point that it looks at, in units of the map.
   */
  flies = false
  ahead = 0
  /** 0 to 1: how much of the wider lens there is. */
  private wide = 0
  private readonly lens = new Curve(LOW, WIDE, 0)
  /** Less than `LEAST` for a moment, after a flight that has looked up. */
  private least = LEAST
  /** Seconds to 1/e of the way there. */
  private pace = SOFT
  /** Held keys: 1 out, -1 in. */
  private held = 0
  /** Seconds since the target has moved. */
  private rested = 0
  private lines = 0
  /** How far down the picture shows with the usual lens, as the tangent of an angle from its middle. */
  private below = 0
  private pitches = new Curve(PLACES, TILTS.calm, 0)
  private readonly radius = new Curve(PLACES, SIZES, 0)
  private readonly lower = new Curve(PLACES, LOWER, 0)

  set tilts(wanted: keyof typeof TILTS) {
    this.pitches = new Curve(PLACES, TILTS[wanted], 0)
  }

  /** The size of the picture in units of the screen, without the control panel, and `Camera.scale`. */
  fit(width: number, height: number, scale: number): void {
    const lines = Math.min(width, height)
    this.below = ((height / 2 - LOWER[0]!) * 32) / scale
    if (lines === this.lines) return
    const wasOut = this.lines > 0 && this.target === this.most
    this.lines = lines
    const slope = (FILLS * lines * 32) / scale
    const radius = SIZES.at(-1)! * CELL
    const back = radius * (Math.sqrt(1 + 1 / slope ** 2) - 1)
    this.end = Math.max(Math.log2(back / EYE), HIGH)
    this.most = Math.max(this.end, PLACES.at(-1)!)
    if (wasOut || this.target > this.most) this.target = this.most
  }

  /** The wheel turns by so many pixels. `pinch`: two fingers on a trackpad. */
  wheel(way: number, pinch = false): void {
    const by = way / (pinch ? PINCH : WHEEL)
    this.by(Math.max(-MOST, Math.min(MOST, by)))
  }

  /** A key goes down, 1 to go out and -1 to go in, or comes up again. */
  hold(way: number): void {
    if (way && way !== this.held) this.by(way * PRESSED, this.flies ? CLIMBS : SOFT)
    this.held = way
  }

  private by(way: number, pace = SOFT): void {
    this.go(this.target + way, pace)
  }

  /** To this place, at once with a pace of 0. */
  go(target: number, pace: number): void {
    this.target = Math.min(Math.max(target, this.flies ? LOWEST : CLOSE), this.most)
    if (this.target <= HIGH) this.ground = this.target
    this.pace = pace
    this.rested = 0
    if (!pace) this.z = this.target
  }

  /** One picture. */
  step(dt: number): void {
    if (this.held) this.by(this.held * HELD * dt, this.flies ? CLIMBS : SOFT)
    this.rested += dt
    const left = this.target - this.z
    if (Math.abs(left) < 1e-4) this.z = this.target
    else {
      const way = left * (1 - Math.exp(-dt / this.pace))
      const most = this.pace === LED ? FASTEST * dt : Infinity
      this.z += Math.min(Math.max(way, -most), most)
    }
    if (this.flies) this.wide += (1 - this.wide) * (1 - Math.exp(-dt / WIDENS))
    else if (this.wide) this.wide = this.wide > 1e-3 ? this.wide * Math.exp(-dt / WIDENS) : 0
    if (this.z > UPRIGHT) this.levels = true
    if (!this.levels) return
    const stays = Math.exp(-dt / LED)
    this.tilted *= stays
    this.least += (LEAST - this.least) * (1 - stays)
    this.levels = Math.abs(this.tilted) > 0.01
  }

  /** Whether the player's hands move it now. */
  get moves(): boolean {
    return this.z !== this.target
  }

  /** The view that the engine should have, if it is not this one. */
  due(preset: number): number | undefined {
    if (this.rested < RESTS || this.held) return undefined
    const now = PRESETS.indexOf(preset) - 1
    const wanted = Math.min(Math.max(this.target, CLOSE), HIGH)
    if (now < CLOSE || Math.abs(wanted - now) < 0.5 + PLAY) return undefined
    return PRESETS[Math.round(wanted) + 1]!
  }

  /** The player tilts the view by so many degrees, down if above 0. */
  tilt(by: number): void {
    if (this.z > UPRIGHT) return
    this.levels = false
    if (this.flies) {
      const { look } = this.usual()
      const [least, most] = [this.edge - SKY - look / DEGREE, DOWN - look / DEGREE]
      this.tilted = Math.min(Math.max(this.tilted + by, least), most)
      return
    }
    const own = this.pitches.of(this.z)
    this.tilted = Math.min(Math.max(own + this.tilted + by, LEAST), LARGEST) - own
  }

  /** The place at which the engine looks down like this. */
  placeOf(pitch: number): number {
    const next = PITCHES.findIndex(one => pitch >= one)
    if (next <= 0) return next ? this.most : CLOSE
    const [from, to] = [PITCHES[next - 1]!, PITCHES[next]!]
    const end = next === PITCHES.length - 1 ? this.most : next - 1
    return next - 2 + ((from - pitch) / (from - to)) * (end - next + 2)
  }

  /** How the camera looks down now, in degrees. */
  get pitch(): number {
    const own = this.pitches.of(this.z)
    const most = Math.max(own, LARGEST)
    return Math.min(Math.max(own + this.tilted, this.least), most)
  }

  /** How far away the eye is from what it looks at. */
  private backAt(z: number): number {
    const beyond = Math.max(z - HIGH, 0) / (this.most - HIGH)
    return EYE * 2 ** (Math.min(z, HIGH) + beyond * (this.end - HIGH))
  }

  // Free flight

  private usual(z = this.z): Eye {
    return eyeOf(this.backAt(z), this.pitches.of(z) * DEGREE, this.radius.of(z) * CELL, 0)
  }
  /** How high it is over the sea, in units of the camera. */
  get high(): number {
    return this.usual().high
  }
  /** So many times as wide is the lens. */
  private get wider(): number {
    return 1 + (this.lens.of(Math.min(this.z, 0)) - 1) * this.wide
  }
  /** So high over the land the picture has no holes, wherever it looks. */
  get over(): number {
    const down = this.below * this.wider
    return (TRIANGLE * (down + Math.hypot(down, 1))) / 2
  }
  /** The place at which it is so high. */
  placeAt(high: number): number {
    return this.search(z => this.usual(z).high, high)
  }
  private search(of: (z: number) => number, wanted: number): number {
    let [from, to] = [LOWEST, this.most]
    for (let i = 0; i < TRIES; i++) {
      const middle = (from + to) / 2
      if (of(middle) < wanted) from = middle
      else to = middle
    }
    return (from + to) / 2
  }
  /** It goes up by this, or down. */
  rise(by: number): void {
    const z = this.placeAt(this.high + by)
    this.target = Math.min(Math.max(this.target + z - this.z, LOWEST), this.most)
    this.z = z
  }
  /** How many degrees below level the edge of the land is, and how many it looks down. */
  private get edge(): number {
    const radius = this.radius.of(this.z) * CELL
    return Math.acos(radius / (radius + this.high)) / DEGREE
  }
  private get look(): number {
    const own = this.usual().look / DEGREE
    return Math.min(own + this.tilted, Math.max(own, DOWN))
  }
  /**
   * What of a way ahead goes up: nothing while it looks as usual or up to the edge of the land. So one flies along the
   * land, down where one looks down, and up into the sky.
   */
  get climbs(): number {
    const { look, edge } = this
    const own = this.usual().look / DEGREE
    return Math.sin(Math.max(edge - look, 0) * DEGREE) - Math.sin(Math.max(look - own, 0) * DEGREE)
  }

  /** Begins and ends it, and nothing jumps. `last`: the last picture. */
  takeOff({ back, pitch, radius = 0, raise = 0 }: Partial<Camera>): void {
    this.flies = true
    if (!back) return
    const eye = eyeOf(back, ((2048 - pitch!) / 1024) * Math.PI, radius, raise)
    const left = this.target - this.z
    this.go(this.placeAt(eye.high), 0)
    // It may be on its way
    this.go(this.z + left, LED)
    this.tilted = (eye.look - this.usual().look) / DEGREE
    this.ahead = 2 * radius * eye.ahead
  }
  land({ back, pitch }: Partial<Camera>): void {
    this.flies = false
    this.held = 0
    if (!back) return
    this.z = this.search(z => this.backAt(z), back)
    const now = ((2048 - pitch!) / 1024) * 180
    this.tilted = now - this.pitches.of(this.z)
    this.least = Math.min(now, LEAST)
    this.levels = true
    this.go(this.target, LED)
  }

  /**
   * Puts its view into a camera. `normal`: the one of the engine. `steeper`: it looks down at least so much. `raise`:
   * how high the land is in the middle.
   */
  show(camera: Camera, normal: View, steeper = 0, raise = 0): void {
    const { z } = this
    const pitch = Math.max(this.pitch, steeper)
    camera.scale = normal.scale / this.wider
    camera.pitch = 2048 - (pitch * 1024) / 180
    camera.curvature = normal.curvature
    camera.centreX = 0
    camera.centreY = this.lower.of(z) * normal.seen
    camera.back = this.backAt(z)
    camera.far = EYE * 2 ** z
    camera.radius = this.radius.of(z) * CELL
    camera.raise = raise
    camera.sharp = this.wide
    if (this.flies) this.aim(camera, raise)
  }
  /** The eye stays where it is, and looks at a point on the land, or in the air as far away as the land usually is. */
  private aim(camera: Camera, raise: number): void {
    const radius = camera.radius!
    const look = this.look * DEGREE
    const over = radius + this.high
    const before = over * Math.sin(look)
    const inside = before ** 2 - over ** 2 + (radius + raise) ** 2
    const land = before - Math.sqrt(inside)
    const usual = camera.back!
    const back = land > 0 ? Math.min(Math.max(land, CLOSEST * usual), REACH * usual) : REACH * usual
    const [along, up] = [back * Math.cos(look), over - back * Math.sin(look)]
    const ahead = Math.atan2(along, up)
    camera.back = back
    camera.pitch = 2048 - ((look - ahead) * 1024) / Math.PI
    camera.raise = Math.hypot(along, up) - radius
    this.ahead = 2 * radius * ahead
  }
}
