import { beacons, MARK } from '../../bridge/beacon.ts'
import type { Game } from '../../bridge/game.ts'
import { offsets } from './banks.ts'
import type { Colours } from './colours.ts'
import { type Flat, rgb, SHAPE } from './flat.ts'
import { Moving } from './moving.ts'
import type { Stage } from './stage.ts'
import { way } from './view.ts'

/** The small map in pixels. It holds the whole world, 128 x 128 cells. */
export const [WIDTH, HEIGHT] = [100, 96]
/** `object.class` */
const [PERSON, BUILDING, SPECIAL, HELPER] = [1, 2, 6, 10]
/** Models of people, of specials and of helpers. */
const [SHAMAN, GIFT, FIGHT] = [7, 2, 8]
/** Bits of `level_flags`, a cell's flags, `level_flags_2` and `flags4`. */
export const [FOG, SEEN] = [4, 8]
const [HIDES_PEOPLE, HIDES_BUILDINGS, AWAY] = [0x100, 0x200, 0x40000000]
/** Bit of `order_turn`: marks of fights blink. */
const BLINKS = 4
/** Pictures of HFX: a mark for a fight, and a disk and a ring 5 pixels wide. */
const [FIGHT_PICTURE, DISK, RING] = [59, 1503, 1522]
/** Colour of people without a tribe. */
const WILD = 0xbf
/** Columns of `tribe_palette`, and the dark one of `global_palette_indexes`. */
const [PEOPLE, BUILDINGS, DARK] = [1, 2, 1]
/** Dots on the small map for people, buildings and fights (004202d0). */
export class Dots {
  private readonly game: Game
  private readonly colours: Colours
  private readonly exact: boolean
  private readonly moving: Moving
  private readonly flat: Flat
  private readonly at
  /** Where the left upper corner of a dot belongs, found by `place`. */
  private left = 0
  private top = 0

  constructor(stage: Pick<Stage, 'game' | 'colours' | 'things' | 'exact'>, flat: Flat) {
    this.exact = stage.exact
    this.moving = new Moving(stage)
    this.game = stage.game
    this.colours = stage.colours
    this.flat = flat
    this.at = offsets(stage.game, 'object')
  }

  /** Make the list, in pixels of the map, for a camera at this place. */
  draw(cameraX: number, cameraY: number, turnPart: number): void {
    const { game, at, flat } = this
    const { engine, globals, state } = game
    const { data, bytes } = engine
    const fog = (globals.level_flags & FOG) !== 0
    const { level_flags_2: options, tribe_palette } = globals
    const shows = engine.occupant('shows_on_minimap')
    const dark = rgb(this.colours, bytes[engine.address('global_palette_indexes') + DARK]!)
    flat.clear()
    // The original forgets to set the size for buildings: they take that of the dot before, and
    // what it finds for the first is small
    let small = true
    let object = globals.objects_active
    for (; object; object = data.getUint32(object + at.next, true)) {
      const kind = bytes[object + at.class]!
      if (kind !== PERSON && kind !== BUILDING && kind !== SPECIAL && kind !== HELPER) continue
      const model = bytes[object + at.model]!
      const row = data.getUint8(object + at.y + 1) >> 1
      const cell = state.cells + 16 * (row * 128 + (data.getUint8(object + at.x + 1) >> 1))
      if (fog && !(bytes[cell]! & SEEN)) continue
      const tribe = data.getInt8(object + at.tribe)
      let colour = WILD
      if (kind === PERSON) {
        if (tribe < 0) small = true
        else {
          if (data.getUint32(object + at.flags4, true) & AWAY) continue
          if (options & HIDES_PEOPLE && !shows(object)) continue
          small = false
          colour = bytes[tribe_palette + 5 * tribe + PEOPLE]!
        }
      } else if (kind === BUILDING) {
        if (options & HIDES_BUILDINGS && !shows(object)) continue
        colour = bytes[tribe_palette + 5 * tribe + BUILDINGS]!
      } else if (kind === SPECIAL) {
        if (model !== GIFT) continue
        small = true
        colour = -1
      } else if (model !== FIGHT) continue
      this.moving.locate(object, turnPart)
      const size = small ? 1 : 2
      this.place(cameraX, cameraY, size)
      const { left, top } = this
      const shown = colour < 0 ? dark : rgb(this.colours, colour)
      if (kind === HELPER) {
        if (state.order_turn & BLINKS) flat.picture(FIGHT_PICTURE, left - 9, top - 7)
      } else if (kind === PERSON && model === SHAMAN) {
        flat.picture(DISK, left - 2, top - 2, 1, SHAPE, shown)
        flat.picture(RING, left - 2, top - 2, 1, SHAPE, dark)
      } else {
        flat.rectangle(left, top, left + size, top + size, shown)
      }
    }
    // Over all others, as in version 1.5
    if (!(state.order_turn & BLINKS)) return
    for (const { address } of beacons(game)) {
      this.moving.locate(address, turnPart)
      this.place(cameraX, cameraY, 0)
      flat.picture(MARK, this.left - 11, this.top - 7)
    }
  }

  /**
   * The original counts in whole cells and pixels, and in y it is 3 cells off. Its dots are 2
   * pixels high, so that is about right.
   */
  private place(cameraX: number, cameraY: number, size: number): void {
    const { x, y } = this.moving
    if (this.exact) {
      const across = (even(x) - even(cameraX) + 0x80) & 255
      const up = (even(y) - even(cameraY) + 0x86) & 255
      this.left = (across * WIDTH) >> 8
      this.top = HEIGHT - ((up * HEIGHT) >> 8)
    } else {
      this.left = (way(x - cameraX) / 65536 + 0.5) * WIDTH - size / 2
      this.top = HEIGHT - (way(y - cameraY) / 65536 + 0.5) * HEIGHT - size / 2
    }
  }
}

/** Cells times 2. */
export const even = (place: number) => (place >> 8) & 0xfe
