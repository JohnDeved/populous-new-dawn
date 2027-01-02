/** How large people and effects are on the screen. Everything that draws a part of one asks here. */
import type { Moment } from '../parts.ts'
import type { Stage } from './stage.ts'
import { EXACT_SHIFT, EYE, ZOOM } from './view.ts'

/** `level_flags_1`: the view comes close, and sprites grow and shrink with the camera. */
const SCALED = 0x380
/** Size steps to a pixel, if we do not have to round like the original. */
const FINE = 64
/** The largest sprites are so wide and high, in units. */
const LARGEST = 260
/** By distance bars and numbers over people get no smaller than this, or nobody could read them. */
const READABLE = 0.7

/** In a view that comes close: from this bucket on sprites get smaller, by so much of their size over so many buckets. */
export const SHRINKS = { from: 0x6ff, by: 14 / 16, over: 0x700 }

/** Places in `numbers`. */
const [UNIT, FACTOR, MARK, RESULT, TEXEL, CAMERA, SCREEN, USUAL] = [0, 1, 2, 3, 4, 5, 6, 7]

/**
 * There are two ways. The original's (00476090) is a fixed size in the normal view and from above.
 * Views that come close follow the scale of the camera, all sprites alike, only a little smaller
 * far away.
 *
 * By distance a sprite is as large as a model of its size at the same place. There is one size of a
 * texel in the world for all views: the one that shows sprites in their own size around the point on
 * which the camera turns, in the normal view. That is nearly the middle of the picture, and the
 * original measures its near view from there too.
 */
export class Size {
  byDistance = false
  /** The original's way, in a view that comes close. */
  scaled = false
  private readonly stage: Sized
  private readonly now
  private readonly normal
  /** Steps to a pixel. */
  private readonly fine: number
  private bucket = 0
  private enlarged = false
  /** In an array, because fractions in fields are garbage. */
  private readonly numbers = new Float64Array(8).fill(1)

  /** With `whole` sizes are always whole numbers in the original's way. */
  constructor(stage: Sized, whole = stage.exact) {
    const { engine } = stage.game
    this.stage = stage
    this.fine = whole ? 1 : FINE
    this.now = stage.game.view('view_settings', engine.address('current_view'))
    this.normal = stage.game.view('view_settings', engine.address('vconfig_dat_mem'))
  }

  /** Once per picture. */
  look({ camera, screen }: Moment): void {
    const { stage, numbers } = this
    this.byDistance = stage.looks.byDistance && !stage.exact
    const comesClose = (stage.game.globals.level_flags_1 & SCALED) !== 0
    this.scaled = !this.byDistance && comesClose
    numbers[UNIT] = numbers[MARK] = 1
    numbers[TEXEL] = EYE / (this.normal.scale * ZOOM)
    numbers[CAMERA] = camera.scale
    numbers[SCREEN] = screen.scale
    const usual = comesClose ? camera.scale / this.now.sprite_reference_scale : 1
    numbers[USUAL] = this.byDistance ? usual : 1
  }

  /** Something stands at the place that the view has found last. */
  stand(bucket: number): void {
    const { numbers } = this
    this.bucket = bucket
    this.enlarged = false
    if (!this.byDistance) return
    const unit = this.stage.view.found.size * numbers[TEXEL]!
    numbers[UNIT] = numbers[FACTOR] = unit
    numbers[MARK] = Math.max(unit, READABLE, 1 / numbers[SCREEN]!)
  }

  /** It is the Shaman, who is a little larger. */
  enlarge(): void {
    this.enlarged = true
    this.numbers[FACTOR]! *= this.now.sprite_enlargement / 256
  }

  /** By distance: units for a texel, for each unit of the screen that a camera unit has there. */
  get texel(): number {
    return this.numbers[TEXEL]!
  }

  /** The original's way: units for a texel near the eye. */
  get near(): number {
    return this.scaled ? this.numbers[CAMERA]! / this.now.sprite_reference_scale : 1
  }

  /** Units for a texel of what has a fixed size in the original, in all its views. */
  get unit(): number {
    return this.numbers[UNIT]!
  }

  /** How large it is, compared with the original's way. */
  get share(): number {
    return this.numbers[UNIT]! / this.numbers[USUAL]!
  }

  /** `unit` for what has to stay readable. */
  get readable(): number {
    return this.numbers[MARK]!
  }

  /** As `of`, for a mark that has to stay readable. */
  mark(texels: number): number {
    return this.byDistance ? texels * this.numbers[MARK]! : this.of(texels)
  }

  /** So far beside the picture something can stand and still be in it. */
  get room(): number {
    return LARGEST * Math.max(this.numbers[UNIT]!, 1)
  }

  /** Sizes are worked out here, and not those of the pictures. */
  get follows(): boolean {
    return this.scaled || (this.enlarged && !this.byDistance)
  }

  /** Size on the screen of something that has `texels`, or how far it is from the foot. */
  of(texels: number, trail = false): number {
    const { byDistance, numbers } = this
    if (byDistance) return texels * numbers[FACTOR]!
    if (!this.scaled && !this.enlarged && !trail) return texels
    numbers[RESULT] = texels
    if (trail) this.trail()
    else this.grow()
    return numbers[RESULT]!
  }

  /** The original cuts parts of a size to whole numbers. By distance they would tremble. */
  cut(size: number): number {
    return this.byDistance ? size : Math.trunc(size)
  }

  /**
   * Sprites stand on whole pixels: the screen's, or the original's in exact pictures. By distance
   * they stand anywhere, so that they walk smoothly far away.
   */
  place(place: number, start: number): number {
    if (this.stage.exact) return start + Math.trunc(place - EXACT_SHIFT - start)
    const scale = this.numbers[SCREEN]!
    return this.byDistance ? place : Math.round(place * scale) / scale
  }

  private grow(): void {
    const { scaled, enlarged, fine, numbers, bucket, now } = this
    const { sprite_enlargement } = now
    let size = numbers[RESULT]! * fine
    if (!scaled) {
      numbers[RESULT] = Math.trunc((sprite_enlargement * size) / 256) / fine
      return
    }
    const steps = enlarged ? 256 : 16
    size = Math.trunc((size * steps * numbers[CAMERA]!) / now.sprite_reference_scale)
    // The original counts its buckets from 1 here
    if (bucket >= SHRINKS.from)
      size += Math.trunc((Math.trunc(size * SHRINKS.by) * (bucket - SHRINKS.from)) / -SHRINKS.over)
    if (enlarged) size = Math.trunc((sprite_enlargement * size) / 256)
    size = Math.floor(size / steps) / fine
    numbers[RESULT] = Math.max(-256, Math.min(size, 256))
  }

  /** The smoke behind a shot grows toward the viewer, in all views alike. */
  private trail(): void {
    const { numbers } = this
    const bucket = this.bucket + 1
    let large = numbers[RESULT]! * 16
    if (bucket < 0x541) large *= 336
    else if (bucket < 0x690) large += Math.trunc(((0x690 - bucket) * large * 50) / 336)
    numbers[RESULT] = Math.min(large >> 4, 200)
  }
}

/** What it needs to know. */
export type Sized = Pick<Stage, 'game' | 'view' | 'exact' | 'looks'>
