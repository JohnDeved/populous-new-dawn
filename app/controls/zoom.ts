/**
 * The free zoom of 2D-HD as one number: -1 close up, 0 the normal view, 1 the high one, and more far out.
 * No browser and no game in here. app/docs/2d-hd.md says why.
 */
import type { View } from './views.ts'

/** The three views of the rules. */
export const [CLOSE, NORMAL, HIGH] = [-1, 0, 1]
/** Their numbers in the rules, from close to high. */
export const PRESETS = [3, 0, 2]
/** Pixels of the wheel for a whole step, and the most that one event counts: a part of a step. */
const [WHEEL, MOST] = [360, 0.6]
/** A pinch on a trackpad comes in much smaller numbers. */
const PINCH = 70
/** Steps in a second while the key is held, and what a short press does at least. */
const [HELD, PRESSED] = [1.6, 0.25]
/** Seconds to 1/e of the way: for the wheel and keys, for fingers, and where the rules lead. */
export const [SOFT, FINGERS, LED] = [0.09, 0.03, 0.25]
/** The rules get the next view after this many seconds of rest, and so far beyond the middle between two. */
const [RESTS, PLAY] = [0.3, 0.1]
/** The high view shows this much more than the original's, or the zoom would nearly stand still before it. */
const MORE = 0.25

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
  /** Seconds to 1/e of the way there. */
  private pace = SOFT
  /** Held keys: 1 out, -1 in. */
  private held = 0
  /** Seconds since the target has moved. */
  private rested = 0
  /** Octaves that all is smaller than in the normal view, and the other numbers of the views. */
  private smaller = new Curve([-1, 0, 1], [-0.957, 0, 0.305])
  private curves: Record<'pitch' | 'centreY' | 'horizon' | 'curvature', Curve> | undefined
  private normal = 0
  private known: readonly View[] = []

  /** The three views, from close to high. They depend on how much of the world the player wants to see. */
  learn(views: readonly View[]): void {
    if (views === this.known) return
    this.known = views
    const steps = [CLOSE, NORMAL, HIGH]
    const curve = (value: (view: View) => number) => new Curve(steps, views.map(value))
    this.normal = views[1]!.scale
    this.smaller = new Curve(
      steps,
      views.map(({ scale }, i) => Math.log2(this.normal / scale) + (i === 2 ? MORE : 0))
    )
    const { curvature } = views[1]!
    this.curves = {
      pitch: curve(({ pitch }) => pitch),
      centreY: curve(({ centreY }) => centreY),
      horizon: curve(({ horizon }) => horizon),
      // The world is round from high above too
      curvature: curve(view => view.curvature || curvature),
    }
  }

  /** The wheel turns by so many pixels. `pinch`: two fingers on a trackpad. */
  wheel(way: number, pinch = false): void {
    const by = way / (pinch ? PINCH : WHEEL)
    this.by(Math.max(-MOST, Math.min(MOST, by)))
  }

  /** A key goes down, 1 to go out and -1 to go in, or comes up again. */
  hold(way: number): void {
    if (way && way !== this.held) this.by(way * PRESSED)
    this.held = way
  }

  private by(way: number): void {
    this.go(this.target + way, SOFT)
  }

  /** To this place, at once with a pace of 0. */
  go(target: number, pace: number): void {
    this.target = Math.min(Math.max(target, CLOSE), HIGH)
    this.pace = pace
    this.rested = 0
    if (!pace) this.z = this.target
  }

  /** One picture. Gives the part of the way to a held place that the camera makes with it. */
  step(dt: number): number {
    if (this.held) this.by(this.held * HELD * dt)
    this.rested += dt
    const before = this.smaller.of(this.z)
    const left = this.target - this.z
    if (Math.abs(left) < 1e-4) this.z = this.target
    else this.z += left * (1 - Math.exp(-dt / this.pace))
    return 1 - 2 ** (this.smaller.of(this.z) - before)
  }

  /** Whether the player's hands move it now. */
  get moves(): boolean {
    return this.z !== this.target
  }

  /** The view that the rules should have, if it is not this one. */
  due(preset: number): number | undefined {
    if (this.rested < RESTS || this.held) return undefined
    const now = PRESETS.indexOf(preset) - 1
    if (now < CLOSE || Math.abs(this.target - now) < 0.5 + PLAY) return undefined
    return PRESETS[Math.round(this.target) + 1]!
  }

  /** The place whose view looks down like this. */
  placeOf(pitch: number): number {
    let [low, high] = [CLOSE, HIGH]
    if (!this.curves) return NORMAL
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2
      if (this.curves.pitch.of(middle) > pitch) low = middle
      else high = middle
    }
    return Math.abs(high - Math.round(high)) < 1e-3 ? Math.round(high) : high
  }

  /** Whether a view looks down more steeply than all of these: it is on the way to the world view. */
  isBeyond(pitch: number): boolean {
    return this.curves !== undefined && pitch < this.curves.pitch.of(HIGH) - 1
  }

  /** Puts its view into a camera, or only a part of it. */
  show(camera: Omit<View, 'seen'>, part = 1): void {
    const { z, curves, normal, smaller } = this
    if (!curves || part <= 0) return
    const mix = (from: number, to: number) => from + (to - from) * part
    camera.scale = mix(camera.scale, normal * 2 ** -smaller.of(z))
    camera.pitch = mix(camera.pitch, curves.pitch.of(z))
    camera.centreY = mix(camera.centreY, curves.centreY.of(z))
    camera.horizon = mix(camera.horizon, curves.horizon.of(z))
    camera.curvature = mix(camera.curvature, curves.curvature.of(z))
  }
}
