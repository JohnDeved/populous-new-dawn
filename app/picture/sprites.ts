import type { Game } from '../../game/game.ts'
import type { Camera, Moment, Part } from '../parts.ts'
import { type Banks, EFFECTS, offsets, PEOPLE } from './banks.ts'
import { TORNADO, EFFECT, PERSON, type Things } from './objects.ts'
import type { Sorted } from './sorted.ts'
import type { Stage } from './stage.ts'
import { bucketOf, EXACT_SHIFT, STEP, type View } from './view.ts'

/** Depth of a sprite's anchor becomes a bucket with this. It stands before its own ground. */
const BIAS = -300
/** The same for the sprites of columns. */
const TORNADO_BIAS = -128
/** Opacity of shadows and ghosts. */
export const GHOST = 85 / 255
/** `sprite` that means: nothing. */
const NOTHING = 0x650
/** This one stands lower. */
const SUNK = 0x518
/** Values of `palette`: up to here the normal palette, from there on not drawn. */
const [NORMAL, NEVER] = [-16, 16]
/** `level_flags_1`: sprites grow and shrink with the camera. */
export const SCALED = 0x380
/** Size steps to a pixel, if we do not have to round like the original. */
const FINE = 64
/** Fields without a name in the record `object`: a part of a column has its own width and height. */
const [OWN_WIDTH, OWN_HEIGHT] = [0x68, 0x6a]
const [SHAMAN, ANGLE_OF_VIEW] = [7, 0x380]

/** `object.render_flags` */
const [TRAIL, SEE_THROUGH, IN_FLIGHT] = [0x40, 0x4000, 0xa000]
/** `object.flags3` */
const [OWN_BIAS, SHIMMER, SHIELD, BLOODLUST] = [0x400, 0x1000, 0x8000, 0x80000]
/** `object.flags4` */
const [DISGUISED, GONE, HYPNOTISED, UNSEEN] = [0x20, 0x800, 0x4000, 0x400000]
/** `render_state_flags`: the key that shows how hurt people are. */
const LIVES = 8
/** Element bits. */
const [MIRRORED, SHADOW] = [1, 4]
/** Pictures over people. */
const [ARROW, BLOODLUST_LIGHT, SHIMMER_LIGHT, HYPNOTISE_LIGHT] = [53, 1478, 1489, 1553]

/** Group numbers: their middle, their height, and how far apart they stand. */
const DIGIT = { middle: 4, height: 15, next: 11 }

/** What is needed to list the sprites, without a graphics card. */
export type Painted = Pick<Stage, 'game' | 'banks' | 'view' | 'exact' | 'things' | 'sorted'>

/** People and effects, as entries of the sorted list. */
export class Sprites {
  private readonly game: Game
  private readonly banks: Banks
  private readonly view: View
  private readonly exact: boolean
  private readonly things: Things
  private readonly sorted: Sorted
  private readonly at
  private readonly type
  private readonly preset
  /** Of the sprite that is being drawn. */
  private bucket = 0
  /** Where it stands on the screen, and a size. In arrays, because fractions in fields are garbage. */
  private readonly place = new Float64Array(2)
  private readonly sized = new Float64Array(1)
  private camera!: Camera
  private enlarged = false
  private scaled = false
  /** The number of the thing in `Things`. */
  private number = 0
  private referenceScale = 1
  private enlargement = 1
  /** The numbers are writing, so they do not get smaller with the world. */
  private written = 1

  constructor({ game, banks, view, exact, things, sorted }: Painted) {
    this.game = game
    this.banks = banks
    this.view = view
    this.exact = exact
    this.things = things
    this.sorted = sorted
    this.at = { ...offsets(game, 'object'), ...offsets(game, 'person') }
    this.type = offsets(game, 'draw_type')
    this.preset = game.view('vconfig_struct', game.rules.address('current_view'))
  }

  draw({ camera, screen, turnPart }: Moment): void {
    const { things, view, game, at } = this
    const { data } = game.rules
    this.camera = camera
    this.written = screen.seen
    this.scaled = (game.globals.level_flags_1 & SCALED) !== 0
    this.referenceScale = this.preset.sprite_reference_scale
    this.enlargement = this.preset.sprite_enlargement
    for (let i = 0; i < things.count; i++) {
      const kind = things.kind[i]!
      if (kind !== EFFECT && kind !== PERSON && kind !== TORNADO) continue
      const address = things.address[i]!
      if (kind === EFFECT && data.getUint16(address + at.sprite, true) === NOTHING) continue
      things.locate(things.id[i]!, turnPart, this.exact)
      const support = kind === TORNADO ? 0 : data.getInt16(address + at.support_height, true)
      const height = things.shownHeight + support
      if (!view.locate(things.shownX, things.shownY, height)) continue
      const { found } = view
      // Standing on a place above the picture or far beside it
      if (found.y < 0 || found.y > screen.height + FAR) continue
      if (found.x < screen.panel - FAR || found.x > screen.width + FAR) continue
      const own = data.getUint32(address + at.flags3, true) & OWN_BIAS
      let bias = own ? data.getInt8(address + at.morph) * 16 : BIAS
      if (kind === TORNADO) bias = TORNADO_BIAS
      this.bucket = bucketOf(found.depth, bias)
      this.enlarged = false
      this.place[0] = snapped(found.x, screen.panel, screen.scale, this.exact)
      this.place[1] = snapped(found.y, 0, screen.scale, this.exact)
      this.sorted.begin(this.bucket, things.cell[i]!, STEP.sprite, i)
      this.number = i
      if (kind === PERSON) this.person(address, things.type[i]!)
      else this.effect(address, things.type[i]!, kind === TORNADO)
    }
  }

  private effect(address: number, type: number, column: boolean): void {
    const { at, sorted, place } = this
    const { data } = this.game.rules
    const sprite = data.getUint16(address + at.sprite, true)
    const moves = data.getInt8(type + this.type.frame_count) > 1
    const number = sprite + (moves ? data.getUint16(address + at.frame_time, true) >> 2 : 0)
    const flags = data.getUint16(address + at.render_flags, true)
    const palette = data.getInt8(address + at.palette)
    const pictures = this.banks.pictures[EFFECTS]!
    const trail = (flags & TRAIL) !== 0
    let wide = pictures.width[number]!
    let high = pictures.height[number]!
    if (column) {
      wide = (wide * data.getInt16(address + OWN_WIDTH, true)) >> 8
      high = (high * data.getInt16(address + OWN_HEIGHT, true)) >> 8
    }
    const width = this.size(wide, trail)
    const height = this.size(high, trail)
    const left = place[0]! - Math.trunc(width / 2)
    const top = place[1]! - (sprite === SUNK ? Math.trunc((height * 20) / 32) : height)
    this.things.painted(this.number, left, top, width, height, this.bucket)
    if (palette >= NEVER) return
    const alpha = palette > NORMAL
    const opacity = !alpha && flags & SEE_THROUGH ? GHOST : 1
    const tint = alpha ? this.banks.tint(palette) : undefined
    sorted.picture(EFFECTS, number, left, top, width, height, false, opacity, alpha, tint)
  }

  private person(address: number, type: number): void {
    const { at, banks, game } = this
    const { data, bytes } = game.rules
    const { animations } = banks
    const flags3 = data.getUint32(address + at.flags3, true)
    const flags4 = data.getUint32(address + at.flags4, true)
    const flags = data.getUint16(address + at.render_flags, true)
    let animation = data.getUint16(address + at.sprite, true)
    let step = bytes[address + at.frame]!
    if (flags4 & UNSEEN) {
      animation = 0x60
      step = 0
    }
    const heading = Math.floor(this.camera.angle) - data.getUint16(address + at.angle, true)
    animation += ((heading - ANGLE_OF_VIEW) & 0x700) >> 8

    const own = data.getInt8(address + at.tribe)
    const me = game.globals.player_tribe
    let tribe = own
    if (flags4 & DISGUISED) {
      // A new disguise flickers
      const disguise = bytes[address + at.disguise]!
      if (!(disguise & 0x3f && game.state.turn & 2)) tribe = disguise >> 6
      if (own !== me) type -= 3 * game.sizeOf('draw_type')
    }
    const group = bytes[address + at.class]!
    const model = bytes[address + at.model]!
    let coloured = true
    if (group === 1 && model === SHAMAN) {
      this.enlarged = true
      coloured = false
    } else if (group === 10 && model === 12 && bytes[address + at.link] === SHAMAN) {
      this.enlarged = true
      coloured = bytes[address + at.cargo] !== 0
    }
    if (!coloured) animation += tribe * 8

    const frame = animations.frames[animations.start[animation]! + step]!
    const height = this.size(animations.height[frame]!)
    if (game.globals.render_state_flags & LIVES && group === 1 && own === me) {
      if (!(flags3 & SHIMMER || flags4 & GONE)) this.life(address, height)
    }
    this.layers(frame, animations.mirrored[animation] !== 0, flags, coloured ? tribe : -1, type)

    // Lights around him, in the original's order
    const width = this.size(animations.width[frame]!)
    const x = this.place[0]!
    const y = this.place[1]!
    const left = x - Math.trunc(width / 2)
    this.things.painted(this.number, left, y - height, width, height, this.bucket)
    const clock = game.globals.frame_counter
    if (flags3 & SHIMMER) this.light(SHIMMER_LIGHT + (clock % 10), (height * 40) / 36, 0)
    if (flags3 & SHIELD && !this.blinks(address, at.shield_time)) {
      this.shield(data.getUint16(address + at.id, true) + clock, height, tribe)
    }
    if (flags3 & BLOODLUST && !this.blinks(address, at.bloodlust_time)) {
      this.light(BLOODLUST_LIGHT + (clock % 10), (height * 40) / 36, 0)
    }
    if (flags4 & HYPNOTISED) {
      this.light(HYPNOTISE_LIGHT + (clock % 11), (height * 40) / 32, 0)
    }
    const shown = flags4 & DISGUISED ? own : tribe
    if (shown === me && group === 1 && bytes[address + at.selection_flags]! & 0x80) {
      this.light(ARROW, height)
    }
    if (tribe === me && group === 1) {
      this.groups(bytes[address + at.selection_flags]!, x, y, height, tribe)
    }
  }

  /** While their keys are held, people have the numbers of their groups over them. */
  private groups(flags: number, x: number, y: number, height: number, tribe: number): void {
    const { rules } = this.game
    const { written } = this
    const { digits } = this.banks
    const timers = rules.address('group_number_timers')
    const colour = rules.bytes[rules.address('tribe_palette') + 5 * tribe]!
    let top = y - DIGIT.height * written - (flags & 0x80 ? height : Math.trunc((height * 24) / 32))
    for (let number = 6; number; number--) {
      if (!(flags & (1 << number)) || !rules.bytes[timers + number - 1]) continue
      const lines = digits[number]!
      for (let i = 0; i < lines.length; i += 3) {
        this.sorted.area(
          x + (lines[i]! - DIGIT.middle) * written,
          top + lines[i + 1]! * written,
          lines[i + 2]! * written,
          written,
          colour
        )
      }
      top -= DIGIT.next * written
    }
  }

  /** The pictures of a person: body, clothes, tribe's colours. The first is painted first. */
  private layers(
    frame: number,
    mirrored: boolean,
    flags: number,
    tribe: number,
    type: number
  ): void {
    const { place } = this
    const { animations, pictures } = this.banks
    const { bytes } = this.game.rules
    const clothes = bytes[type + this.type.person_type_1]!
    const variant = bytes[type + this.type.person_type_2]!
    const people = pictures[PEOPLE]!
    let element = animations.element[frame]!
    for (; element; element = animations.following[element]!) {
      const bits = animations.bits[element]!
      const kind = (bits >> 4) & 31
      const which = bits >> 9
      if (kind === 0) {
        if (which === 1 && flags & IN_FLIGHT) continue
      } else if (tribe >= 0) {
        if (kind === 1 ? which !== tribe : kind !== clothes || which !== variant) continue
      }
      const picture = animations.picture[element]!
      if (picture < 0) continue
      const width = people.width[picture]!
      const left = mirrored ? -(animations.x[element]! + width) : animations.x[element]!
      this.sorted.picture(
        PEOPLE,
        picture,
        place[0]! + this.size(left),
        place[1]! + this.size(animations.y[element]!),
        this.size(width),
        this.size(people.height[picture]!),
        Boolean(bits & MIRRORED) !== mirrored,
        bits & SHADOW || flags & SEE_THROUGH ? GHOST : 1
      )
    }
  }

  /** Hurt people have a bar while its key is held (00525450). */
  private life(address: number, height: number): void {
    const { at, sorted, place } = this
    const { data } = this.game.rules
    const x = place[0]!
    const y = place[1]! - Math.trunc((height * 24) / 32)
    const [life, most] = [
      data.getInt16(address + at.life, true),
      data.getInt16(address + at.max_life, true),
    ]
    if (life >= most) return
    sorted.area(x - 2, y - 25, 4, 24, 0x9a, 171 / 255)
    sorted.area(x - 3, y - 26, 1, 26, 0x9d)
    sorted.area(x - 3, y - 26, 6, 1, 0x9d)
    sorted.area(x + 2, y - 26, 1, 25, 0x96)
    sorted.area(x - 3, y - 1, 6, 1, 0x96)
    const full = Math.trunc((life * 24) / (most || 1))
    sorted.area(x - 2, y - 1 - full, 4, full, this.game.globals.global_palette_indexes)
  }

  private shield(phase: number, height: number, tribe: number): void {
    const { rules } = this.game
    const frames = rules.address('shield_frames')
    const { height: heights } = this.banks.pictures[EFFECTS]!
    const colour = rules.bytes[rules.address('tribe_palette') + 5 * tribe + 3]!
    for (let piece = 0; piece < 3; piece++) {
      const at = frames + 4 * ((phase - piece) & 15)
      const picture = rules.data.getInt16(at, true) + 5 * piece
      const reach = this.scaled || this.enlarged ? this.size(heights[picture]!) : (height * 28) / 32
      const lift = (rules.data.getInt16(at + 2, true) * Math.trunc(reach)) / 256
      this.light(picture, Math.trunc(lift) + Math.trunc(height / 8), colour - 2)
    }
  }

  /** A picture above the feet of a person. With a tint its bytes are colour and opacity. */
  private light(number: number, lift: number, tint?: number): void {
    const { place } = this
    const { width: widths, height: heights } = this.banks.pictures[EFFECTS]!
    const width = this.size(widths[number]!)
    const height = this.size(heights[number]!)
    const alpha = tint !== undefined
    this.sorted.picture(
      EFFECTS,
      number,
      place[0]! - Math.trunc(width / 2),
      place[1]! - Math.trunc(lift),
      width,
      height,
      false,
      1,
      alpha,
      alpha ? this.banks.tint(tint) : undefined
    )
  }

  /** In the last 16 counts, two turns on and two off. */
  private blinks(address: number, time: number): boolean {
    const { bytes } = this.game.rules
    return bytes[address + time]! < 16 && (bytes[address + this.at.counter]! & 2) !== 0
  }

  /**
   * Size of something of a sprite on the screen (00476090). Fixed in the normal view, the
   * Shaman a little larger. In views that come close it follows the camera.
   */
  private size(value: number, trail = false): number {
    if (!this.scaled && !this.enlarged && !trail) return value
    this.sized[0] = value
    this.grow(trail)
    return this.sized[0]!
  }

  /** The same for a size that is not fixed: changes `this.sized`. */
  private grow(trail: boolean): void {
    const { scaled, enlarged, bucket, enlargement, sized: out } = this
    if (trail) {
      out[0] = this.trail(out[0]!)
      return
    }
    const fine = this.exact ? 1 : FINE
    let size = out[0]! * fine
    if (!scaled) {
      out[0] = Math.trunc((enlargement * size) / 256) / fine
      return
    }
    const steps = enlarged ? 256 : 16
    size = sizeByCamera(size * steps, bucket, this.camera.scale, this.referenceScale)
    if (enlarged) size = Math.trunc((enlargement * size) / 256)
    size = Math.floor(size / steps) / fine
    out[0] = Math.max(-256, Math.min(size, 256))
  }

  /** Trails of smoke grow toward the viewer. */
  private trail(size: number): number {
    const bucket = this.bucket + 1
    let large = size * 16
    if (bucket < 0x541) large *= 336
    else if (bucket < 0x690) large += Math.trunc(((0x690 - bucket) * large * 50) / 336)
    return Math.min(large >> 4, 200)
  }
}

/** Sprites stand on whole pixels: the screen's, or the original's in exact pictures. */
export const snapped = (place: number, start: number, scale: number, exact: boolean): number =>
  exact ? start + Math.trunc(place - EXACT_SHIFT - start) : Math.round(place * scale) / scale

/** Size of a sprite in views that follow the camera's scale (00476090). */
export function sizeByCamera(
  size: number,
  bucket: number,
  scale: number,
  reference: number
): number {
  const near = Math.trunc((size * scale) / reference)
  // The original counts its buckets from 1 here
  if (bucket < 0x6ff) return near
  return near + Math.trunc((Math.trunc((near * 14) / 16) * (bucket - 0x6ff)) / -0x700)
}

/** Room around the picture for the largest sprites, in units. */
export const FAR = 260

/** People, effects and everything half transparent, sorted. */
export function sprites(stage: Stage): Part {
  const list = new Sprites(stage)
  return { draw: moment => list.draw(moment) }
}
