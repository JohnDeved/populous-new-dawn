/**
 * Which pictures have what is slow: the maps of the sun, its rays, the lamps, trails in the grass, the sky and the
 * clouds. All of these change slowly. So a fast screen gets them no more often than one with 60 pictures a second. And
 * the two slowest take turns, or a picture with both would take longer than the others and come late.
 */

/** Seconds that they rest. A bit less than a 75th: such a screen and one of 60 have some of them in each picture. */
const RESTS = 0.013

export class Rests {
  /** This picture has the lamps, the trails, and a part of the sky and of the clouds. */
  isDue = true
  /** This picture has the shadows of the sun. */
  hasShadows = true
  /** Pictures that were due. */
  count = 0
  private rested = Infinity
  /** Pictures since the last one with shadows. */
  private since = 1

  /** This picture has the rays of the sun: it comes after one with the shadows. */
  get hasRays(): boolean {
    return !this.since
  }

  /** A picture begins, `dt` seconds after the last one. `holds`: the map of shadows still shows all that is seen. */
  begin(dt: number, holds: boolean): void {
    // Who measures a picture lets no time pass. He gets that of a usual screen
    this.rested += dt || RESTS
    this.isDue = this.rested >= RESTS
    // What was not drawn is still to be drawn
    this.hasShadows ||= !holds || (this.isDue && this.since > 0)
  }

  /** It has been drawn. */
  end(): void {
    this.since = this.hasShadows ? 0 : this.since + 1
    this.hasShadows = false
    if (!this.isDue) return
    this.rested = 0
    this.count++
  }
}
