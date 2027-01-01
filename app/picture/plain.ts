import { type Game, MOST_OBJECTS } from '../../bridge/game.ts'
import { type Banks, offsets } from './banks.ts'
import type { Things } from './objects.ts'
import type { Sorted } from './sorted.ts'

/** `heading` of who is not known. */
const UNKNOWN = -1
/** `object.render_flags`, `flags3` and `flags4` of somebody who is more than his picture, or changes by himself. */
const [SEE_THROUGH, IN_FLIGHT] = [0x4000, 0xa000]
const [OWN_BIAS, WEAK, SHIELD, BLOODLUST] = [0x400, 0x1000, 0x8000, 0x80000]
const [DISGUISED, HYPNOTISED, UNSEEN] = [0x20, 0x4000, 0x400000]
/** In `kindOf`, over the model. */
const FLIES = 0x8000
const AROUND = OWN_BIAS | SHIELD | BLOODLUST
const CHANGES = DISGUISED | HYPNOTISED
/** `object.class` of people. Who has died is a thing of its own, and nobody can select that. */
const PEOPLE = 1
/** The animation that somebody UNSEEN has. */
const NOBODY = 0x60

/**
 * People who are only their picture: no light around them, no mark over them, and nobody sees through them. These are
 * nearly all of a crowd, also those who have fallen. The light around weak people is left out there. They stay known, by
 * their number in the game, as long as they wear the same. Then the next step of their walk is only looked up. Between
 * two ticks only the player's hand changes something: whom he selects.
 */
export class Plain {
  /** Of eight sides the one from which he was seen, or UNKNOWN. */
  private readonly heading = new Int8Array(MOST_OBJECTS).fill(UNKNOWN)
  /** Where he looks, 2048 around. */
  private readonly angle = new Uint16Array(MOST_OBJECTS)
  /** What he wears: the places of all frames of people like him, see `Finished.whole`. */
  private readonly outfit: (Uint16Array | undefined)[] = []
  /** What that was found for: his kind and tribe. */
  private readonly kind = new Int32Array(MOST_OBJECTS)
  /** `Things.version` when somebody looked at his record. */
  private readonly seen = new Int32Array(MOST_OBJECTS)
  /** His place in `Finished`. */
  readonly place = new Uint16Array(MOST_OBJECTS)
  readonly mirrored = new Uint8Array(MOST_OBJECTS)
  /** Width and height of his frame, in texels. */
  readonly width = new Uint8Array(MOST_OBJECTS)
  readonly height = new Uint8Array(MOST_OBJECTS)
  /** The frame that `look` has found last, also if nobody has painted it. */
  frame = 0
  private version = -1
  private finished = -1
  private lit = false
  /** Flags of who has a light around him. */
  private around = AROUND | WEAK
  private readonly game: Game
  private readonly banks: Banks
  private readonly at

  constructor(game: Game, banks: Banks) {
    this.game = game
    this.banks = banks
    this.at = { ...offsets(game, 'object'), ...offsets(game, 'person') }
  }

  /** A new picture begins. All are forgotten if their pictures have other places now. */
  begin({ version, crowd }: Things, { finished, lit }: Sorted): void {
    this.version = version
    const painted = finished ? finished.version : -1
    const around = crowd === 1 ? AROUND : AROUND | WEAK
    if (painted === this.finished && lit === this.lit && around === this.around) return
    this.around = around
    this.finished = painted
    this.lit = lit
    this.heading.fill(UNKNOWN)
  }

  /** Whether he is known, seen from a camera with this angle. */
  has(id: number, address: number, camera: number): boolean {
    if (this.heading[id]! < 0) return false
    const isSeen = this.seen[id] === this.version
    if (isSeen && headingOf(camera, this.angle[id]!) === this.heading[id])
      return !this.isMarked(address)
    if (this.kindOf(address) !== this.kind[id] || !this.isPlain(address)) return false
    return this.look(id, address, camera)
  }

  /**
   * The same for somebody who was known after the last turn, so only his animation has gone on since. Or the player
   * has selected him. `look` may have failed, see `isCurrent`.
   */
  goesOn(id: number, address: number, camera: number): boolean {
    if (this.heading[id]! < 0 || this.isMarked(address)) return false
    if (this.seen[id] !== this.version) this.look(id, address, camera)
    return true
  }

  /** His picture is that of his step now, and not still that of the last one. */
  isCurrent(id: number): boolean {
    return this.seen[id] === this.version
  }

  /**
   * From now on he is known, if he is only his picture and somebody has painted it. A person of a tribe, and not the
   * Shaman: she is larger.
   */
  keep(id: number, address: number, camera: number, outfit: Uint16Array): boolean {
    const kind = this.kindOf(address)
    const isNew = this.outfit[id] !== outfit || this.kind[id] !== kind
    const isPlain = this.isPlain(address)
    // Else he keeps the picture of his last step, until somebody has painted this one
    if (isNew || !isPlain) this.heading[id] = UNKNOWN
    if (!isPlain) return false
    this.outfit[id] = outfit
    this.kind[id] = kind
    return this.look(id, address, camera)
  }

  /** Finds the picture of his step. False if nobody has painted it yet. */
  private look(id: number, address: number, camera: number): boolean {
    const { at } = this
    const { bytes, data } = this.game.engine
    const { animations } = this.banks
    const angle = data.getUint16(address + at.angle, true)
    const heading = headingOf(camera, angle)
    const isSeen = !(data.getUint32(address + at.flags4, true) & UNSEEN)
    const animation = (isSeen ? data.getUint16(address + at.sprite, true) : NOBODY) + heading
    const step = isSeen ? bytes[address + at.frame]! : 0
    const frame = animations.frames[animations.start[animation]! + step]!
    this.frame = frame
    const place = this.outfit[id]![frame]!
    if (!place) return false
    this.heading[id] = heading
    this.angle[id] = angle
    this.seen[id] = this.version
    this.place[id] = place - 1
    this.mirrored[id] = Number(animations.mirrored[animation] !== 0)
    this.width[id] = animations.width[frame]!
    this.height[id] = animations.height[frame]!
    return true
  }

  /** Whether he is thrown through the air. Then nothing is under him. */
  flies(address: number): boolean {
    return (this.game.engine.data.getUint16(address + this.at.render_flags, true) & IN_FLIGHT) !== 0
  }

  /** Class, model, tribe and the type that says what he wears, and whether he flies. */
  private kindOf(address: number): number {
    const { bytes } = this.game.engine
    const { at } = this
    const own = bytes[address + at.class]! | (bytes[address + at.model]! << 8)
    const flies = this.flies(address) ? FLIES : 0
    return own | flies | (bytes[address + at.tribe]! << 16) | (bytes[address + at.draw_type]! << 24)
  }

  isPlain(address: number): boolean {
    const { data } = this.game.engine
    const { at } = this
    return !(
      data.getUint16(address + at.render_flags, true) & SEE_THROUGH ||
      data.getUint32(address + at.flags3, true) & this.around ||
      data.getUint32(address + at.flags4, true) & CHANGES ||
      this.isMarked(address)
    )
  }

  /** Selected, or in a group that may have its number over him. */
  private isMarked(address: number): boolean {
    const { bytes } = this.game.engine
    return (
      bytes[address + this.at.selection_flags] !== 0 && bytes[address + this.at.class] === PEOPLE
    )
  }
}

const ANGLE_OF_VIEW = 0x380
/** From which of eight sides somebody is seen. */
export const headingOf = (camera: number, angle: number): number =>
  ((camera - angle - ANGLE_OF_VIEW) & 0x700) >> 8
