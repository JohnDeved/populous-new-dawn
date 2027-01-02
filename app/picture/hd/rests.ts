/**
 * Which pictures have what is slow: the maps of the sun, its rays, the lamps, trails in the grass, the sky and the
 * clouds. All of these change slowly. So a fast screen gets them about as often as one with 60 pictures a second. And
 * the two slowest take turns, or a picture with both would take longer than the others and come late.
 */

/** They are due so many times a second, and if it is a little sooner too: screens of 60 and 75 have them in each picture. */
const [EACH, SOONER] = [1 / 60, 0.004]

export class Rests {
  /** This picture has the lamps, the trails, and a part of the sky and of the clouds. */
  isDue = true
  /** This picture has the shadows of the sun. */
  hasShadows = true
  /** Pictures that were due. */
  count = 0
  /** Seconds since they were due. */
  private rested = EACH
  /** Pictures since the last one with shadows. */
  private since = 1

  /** This picture has the rays of the sun: it comes after one with the shadows. */
  get hasRays(): boolean {
    return !this.since
  }

  /** A picture begins, `dt` seconds after the last one. `holds`: the map of shadows still shows all that is seen. */
  begin(dt: number, holds: boolean): void {
    // Who measures a picture lets no time pass. He gets that of a usual screen
    this.rested += dt || EACH
    this.isDue = this.rested >= EACH - SOONER
    // What was not drawn is still to be drawn
    this.hasShadows ||= !holds || (this.isDue && this.since > 0)
  }

  /** It has been drawn. */
  end(): void {
    this.since = this.hasShadows ? 0 : this.since + 1
    this.hasShadows = false
    if (!this.isDue) return
    // A screen of 90 has them in two of three pictures
    this.rested = Math.max(Math.min(this.rested, 2 * EACH) - EACH, 0)
    this.count++
  }
}
