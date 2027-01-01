import { type Game, MOST_OBJECTS } from '../../bridge/game.ts'
import { offsets } from './banks.ts'
import type { Things } from './objects.ts'
import type { Sorted } from './sorted.ts'

/** `heading` of who is not known. */
const UNKNOWN = -1
/** `object.render_flags`, `flags3` and `flags4` of somebody who is more than his picture, or changes by himself. */
const [SEE_THROUGH, IN_FLIGHT] = [0x4000, 0xa000]
const [OWN_BIAS, SHIMMER, SHIELD, BLOODLUST] = [0x400, 0x1000, 0x8000, 0x80000]
const [DISGUISED, HYPNOTISED, UNSEEN] = [0x20, 0x4000, 0x400000]
const AROUND = OWN_BIAS | SHIMMER | SHIELD | BLOODLUST
const CHANGES = DISGUISED | HYPNOTISED | UNSEEN

/**
 * People who are only their picture: no light around them, no mark over them, and nobody sees through them. That are
 * nearly all of a crowd. They stay known, by their number in the game, until something in their record is different.
 * Between two ticks nothing is, so nobody looks there.
 */
export class Plain {
  /** Of eight sides the one from which he was seen, or UNKNOWN. */
  private readonly heading = new Int8Array(MOST_OBJECTS).fill(UNKNOWN)
  /** Where he looks, 2048 around. */
  private readonly angle = new Uint16Array(MOST_OBJECTS)
  /** What his picture was made from: number and step of the animation, and his kind and tribe. */
  private readonly animation = new Int32Array(MOST_OBJECTS)
  private readonly kind = new Int32Array(MOST_OBJECTS)
  /** `Things.version` when his record was the same. */
  private readonly seen = new Int32Array(MOST_OBJECTS)
  /** His place in `Finished`. */
  readonly place = new Uint16Array(MOST_OBJECTS)
  readonly mirrored = new Uint8Array(MOST_OBJECTS)
  /** Width and height of his frame, in texels. */
  readonly width = new Uint8Array(MOST_OBJECTS)
  readonly height = new Uint8Array(MOST_OBJECTS)
  private version = -1
  private finished = -1
  private lit = false
  private readonly game: Game
  private readonly at

  constructor(game: Game) {
    this.game = game
    this.at = { ...offsets(game, 'object'), ...offsets(game, 'person') }
  }

  /** A new picture begins. All are forgotten if their pictures have other places now. */
  begin({ version }: Things, { finished, lit }: Sorted): void {
    this.version = version
    const painted = finished ? finished.version : -1
    if (painted === this.finished && lit === this.lit) return
    this.finished = painted
    this.lit = lit
    this.heading.fill(UNKNOWN)
  }

  /** Whether he looks as before, from a camera with this angle. */
  has(id: number, address: number, camera: number): boolean {
    const heading = this.heading[id]!
    if (heading < 0) return false
    if (this.seen[id] === this.version) return headingOf(camera, this.angle[id]!) === heading
    const { data } = this.game.engine
    const angle = data.getUint16(address + this.at.angle, true)
    if (headingOf(camera, angle) !== heading) return false
    if (this.animationOf(address) !== this.animation[id]) return false
    if (this.kindOf(address) !== this.kind[id] || !this.isPlain(address)) return false
    this.angle[id] = angle
    this.seen[id] = this.version
    return true
  }

  /** He was drawn as one picture, with this place in `Finished`. */
  keep(
    id: number,
    address: number,
    camera: number,
    place: number,
    mirrored: boolean,
    width: number,
    height: number
  ): void {
    if (!this.isPlain(address)) return void (this.heading[id] = UNKNOWN)
    const angle = this.game.engine.data.getUint16(address + this.at.angle, true)
    this.heading[id] = headingOf(camera, angle)
    this.angle[id] = angle
    this.animation[id] = this.animationOf(address)
    this.kind[id] = this.kindOf(address)
    this.seen[id] = this.version
    this.place[id] = place
    this.mirrored[id] = Number(mirrored)
    this.width[id] = width
    this.height[id] = height
  }

  private animationOf(address: number): number {
    const { bytes, data } = this.game.engine
    return data.getUint16(address + this.at.sprite, true) | (bytes[address + this.at.frame]! << 16)
  }

  /** Class, model, tribe and the type that says what he wears. */
  private kindOf(address: number): number {
    const { bytes } = this.game.engine
    const { at } = this
    const own = bytes[address + at.class]! | (bytes[address + at.model]! << 8)
    return own | (bytes[address + at.tribe]! << 16) | (bytes[address + at.draw_type]! << 24)
  }

  private isPlain(address: number): boolean {
    const { bytes, data } = this.game.engine
    const { at } = this
    return !(
      data.getUint16(address + at.render_flags, true) & (SEE_THROUGH | IN_FLIGHT) ||
      data.getUint32(address + at.flags3, true) & AROUND ||
      data.getUint32(address + at.flags4, true) & CHANGES ||
      // Selected, or in a group that may have its number over him
      bytes[address + at.selection_flags]
    )
  }
}

const ANGLE_OF_VIEW = 0x380
/** From which of eight sides somebody is seen. */
export const headingOf = (camera: number, angle: number): number =>
  ((camera - angle - ANGLE_OF_VIEW) & 0x700) >> 8
