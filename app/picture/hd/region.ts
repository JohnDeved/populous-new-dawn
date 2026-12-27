/** The land that is seen, and where its horizon stands in the picture. In numbers, once per picture. */
import { type Vector2, type Vector3 } from 'three/webgpu'
import { EYE } from '../view.ts'

/** What it needs to know of the view, see `View`. */
export interface Eyes {
  right: { value: Vector3 }
  up: { value: Vector3 }
  ahead: { value: Vector3 }
  curvature: { value: number }
  zoom: { value: Vector2 }
  middle: { value: Vector2 }
}

/** The size of the region changes in such steps, so that texels in it keep their size. */
const STEP = 1.19
/** More than the ground itself, because hills behind the horizon and at the sides look over it. */
const MORE = 1.08
/** Never more than what is drawn, in camera units. */
const FARTHEST = 44 * 256

export class Region {
  /** A circle around all that is seen: its middle from the camera, in camera units. */
  middleX = 0
  middleZ = 0
  reach = 1
  /** From the eye to the horizon straight ahead. */
  horizon = EYE
  /**
   * The horizon in the picture, as a slope from the middle: `rise - fall * sqrt(1 + s * s)`, s to the
   * side. The land is a bowl upside down, so its edge falls at both sides.
   */
  rise = 0
  fall = 0

  look({ up, ahead, curvature, zoom, middle }: Eyes): void {
    const flat = Math.hypot(ahead.value.x, ahead.value.z) || 1
    const [x, z] = [ahead.value.x / flat, ahead.value.z / flat]
    const c = Math.max(curvature.value, 1e-9)
    /** The ground rises so much in the picture for each unit away from the eye. */
    const slope = (up.value.x * x + up.value.z * z) / flat
    const away = Math.max(slope * EYE + c * EYE * EYE, 1)
    this.horizon = Math.sqrt(away / c)
    this.rise = slope + 2 * c * EYE
    this.fall = 2 * Math.sqrt(away * c)

    // The ground at the lower edge of the picture: slope * z - c * z * z = low * (z + EYE)
    const low = (-1 - middle.value.y) / zoom.value.y
    const half = (slope - low) / 2
    const near = (half - Math.sqrt(Math.max(half * half - c * low * EYE, 0))) / c
    // Seen from high above, the picture ends before the horizon
    const top = (slope - (1 - middle.value.y) / zoom.value.y) / 2
    const under = top * top - c * (slope - 2 * top) * EYE
    const end = top > 0 && under > 0 ? (top - Math.sqrt(under)) / c + EYE : this.horizon
    const far = Math.min(end, this.horizon)
    const side = ((1 + Math.abs(middle.value.x)) / zoom.value.x) * far
    const [first, last] = [Math.max(near, -EYE) / flat, Math.max(far - EYE, 0) / flat]
    const along = (first + last) / 2
    const reach = Math.min(Math.hypot((last - first) / 2, side) * MORE, FARTHEST)
    this.middleX = x * along
    this.middleZ = z * along
    this.reach = STEP ** Math.ceil(Math.log(Math.max(reach, 1)) / Math.log(STEP))
  }

  /**
   * So far down the picture, 0 to 1, flat land at this distance from the eye or farther is seen anywhere,
   * with some room for the softness around it.
   */
  rowOf(eyes: Eyes, distance: number): number {
    // In wide windows the horizon at the sides is the lowest
    const row = Math.max(this.lowest(eyes, distance), this.lowest(eyes, this.horizon))
    return Math.min(Math.max(row + 0.02, 0.05), 1)
  }

  /** The row of land at this distance at the sides of the picture. */
  private lowest({ zoom, middle, curvature }: Eyes, distance: number): number {
    const away = distance - EYE
    const side = ((1 + Math.abs(middle.value.x)) / zoom.value.x) * distance
    const c = curvature.value
    // `rise` is the slope of the ground and twice the bend from the eye to the middle
    const up = (this.rise - 2 * c * EYE) * away - c * (away * away + side * side)
    return (1 - (middle.value.y + (up / distance) * zoom.value.y)) / 2
  }
}
