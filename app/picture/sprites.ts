import type { Game } from '../../bridge/game.ts'
import type { Camera, Moment, Part } from '../parts.ts'
import { type Banks, EFFECTS, offsets, PEOPLE } from './banks.ts'
import { GHOST, LAYER } from './finished.ts'
import { LAMP, shineOf } from './hd/effects.ts'
import { HEAVY, HEAVY_CARD, LIGHT_CARD, plumeCode, plumeOf, PUFF } from './hd/plumes.ts'
import { TORNADO, EFFECT, PERSON, type Things } from './objects.ts'
import { headingOf, Plain } from './plain.ts'
import { Size } from './size.ts'
import { AS_IT_IS, DARK, FOOT, LIES, SHINES, SOUL, type Sorted, STANDS } from './sorted.ts'
import type { Stage } from './stage.ts'
import { beforeMarks } from './planet.ts'
import { bucketOf, STEP, type View } from './view.ts'

/** Depth of a sprite's anchor becomes a bucket with this. It stands before its own ground. */
const BIAS = -300
/** The same for the sprites of columns. */
const TORNADO_BIAS = -128
/** In 2D-HD a soul that rises is seen better: its picture has more light and air around it. */
const CLEARER = 0.62
/** `sprite` that means: nothing. */
const NOTHING = 0x650
/** This one stands lower. */
const SUNK = 0x518
/** Values of `palette`: up to here the normal palette, from there on not drawn. */
const [NORMAL, NEVER] = [-16, 16]
/** Fields without a name in the record `object`: a part of a column has its own width and height. */
const [OWN_WIDTH, OWN_HEIGHT] = [0x68, 0x6a]
/** Turns that smoke has left. A puff has so many. */
const [LEFT, PUFF_TURNS] = [0x6c, 16]
const SHAMAN = 7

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

/** `object.model` of the dust around what sinks into the ground. */
const GROUND_DUST = 0x33
/** `object.class` of what flies toward an enemy: a shot, a ball of fire. */
const SHOT = 8

/** Group numbers: their middle, their height, and how far apart they stand. */
const DIGIT = { middle: 4, height: 15, next: 11 }

/** What is needed to list the sprites, without a graphics card. */
export type Painted = Pick<
  Stage,
  'game' | 'banks' | 'view' | 'exact' | 'looks' | 'things' | 'sorted' | 'hd'
>

/** People and effects, as entries of the sorted list. */
export class Sprites {
  private readonly stage: Painted
  /** The person that is being listed is a soul in 2D-HD, which has light of its own. */
  private isSoul = false
  private readonly game: Game
  private readonly banks: Banks
  private readonly view: View
  private readonly exact: boolean
  private readonly things: Things
  private readonly sorted: Sorted
  private readonly at
  private readonly type
  private readonly size: Size
  private readonly plain: Plain
  /** He was drawn as one picture, and all of people like him have their places here. */
  private outfit: Uint16Array | undefined
  /** Of the sprite that is being drawn. */
  private bucket = 0
  /** Where it stands on the screen. In an array, because fractions in fields are garbage. */
  private readonly place = new Float64Array(2)
  private camera!: Camera
  /** Of the game, for all of this picture: asking for each person takes longer than all else about him. */
  private me = 0
  private clock = 0
  private showsLives = false
  /** So dark is the spot under everybody's feet. In a crowd there is none. */
  private spotted = 1
  /** The number of the thing in `Things`. */
  private number = 0
  /** The numbers are writing, so they do not get smaller with the world. */
  private written = 1

  constructor(stage: Painted) {
    const { game, banks, view, exact, things, sorted } = stage
    this.stage = stage
    this.game = game
    this.banks = banks
    this.view = view
    this.exact = exact
    this.things = things
    this.sorted = sorted
    this.at = { ...offsets(game, 'object'), ...offsets(game, 'person') }
    this.type = offsets(game, 'draw_type')
    this.size = new Size(stage)
    this.plain = new Plain(game, banks)
  }

  draw(moment: Moment): void {
    const { things, view, game, at, size } = this
    const { camera, screen, turnPart } = moment
    const { data, bytes } = game.engine
    this.camera = camera
    this.written = screen.seen
    size.look(moment)
    const share = beforeMarks(this.stage)
    if (!share) return
    const { plain, sorted } = this
    plain.begin(things, sorted)
    const facing = Math.floor(camera.angle)
    const { player_tribe, frame_counter, render_state_flags } = game.globals
    this.me = player_tribe
    this.clock = frame_counter
    this.showsLives = (render_state_flags & LIVES) !== 0
    this.spotted = FOOT.opacity * (1 - things.crowd)
    for (let i = 0; i < things.count; i++) {
      const kind = things.kind[i]!
      if (kind !== EFFECT && kind !== PERSON && kind !== TORNADO) continue
      const address = things.address[i]!
      if (kind === EFFECT && data.getUint16(address + at.sprite, true) === NOTHING) continue
      things.locate(things.id[i]!, turnPart, this.exact)
      if (kind === EFFECT && bytes[address + at.model] === GROUND_DUST) {
        if (this.stage.hd?.digs.hides(things.shownX, things.shownY)) continue
      }
      const support = kind === TORNADO ? 0 : data.getInt16(address + at.support_height, true)
      const height = things.shownHeight + support
      if (!view.locate(things.shownX, things.shownY, height)) continue
      const { found } = view
      const own = data.getUint32(address + at.flags3, true) & OWN_BIAS
      let bias = own ? data.getInt8(address + at.morph) * 16 : BIAS
      if (kind === TORNADO) bias = TORNADO_BIAS
      this.bucket = bucketOf(found.depth, bias)
      size.stand(this.bucket)
      // Standing on a place above the picture or far beside it
      const { room } = size
      if (found.y < 0 || found.y > screen.height + room) continue
      if (found.x < screen.panel - room || found.x > screen.width + room) continue
      this.place[0] = size.place(found.x, screen.panel)
      this.place[1] = size.place(found.y, 0)
      if (kind === PERSON && !this.showsLives && plain.has(things.id[i]!, address, facing)) {
        this.again(i, height, share)
        continue
      }
      this.sorted.begin(this.bucket, things.cell[i]!, STEP.sprite, i)
      this.sorted.share = share
      this.sorted.light(kind === PERSON ? STANDS : LIES, things.shownX, things.shownY, height)
      this.number = i
      if (kind === PERSON) this.person(address, things.type[i]!)
      else this.effect(address, things.type[i]!, kind === TORNADO)
    }
  }

  /** A person who is only his picture, as he was drawn before, at his new place. */
  private again(i: number, height: number, share: number): void {
    const { plain, place, size, sorted, things } = this
    const { stood } = sorted
    const { x, y, width, height: high } = sorted.finished!
    const id = things.id[i]!
    const number = plain.place[id]!
    const isMirrored = plain.mirrored[id] === 1
    const wide = width[number]!
    const foot = place[0]!
    const ground = place[1]!
    stood[0] = things.shownX
    stood[1] = things.shownY
    stood[2] = height
    stood[3] = foot + size.of(isMirrored ? -(x[number]! + wide) : x[number]!)
    stood[4] = ground + size.of(y[number]!)
    stood[5] = size.of(wide)
    stood[6] = size.of(high[number]!)
    const across = size.of(plain.width[id]!)
    stood[9] = across * FOOT.width
    stood[10] = across * FOOT.height
    stood[7] = foot - stood[9]! / 2
    stood[8] = ground - stood[10]! * FOOT.above
    stood[11] = share
    stood[12] = this.spotted
    sorted.person(this.bucket, things.cell[i]!, i, number, isMirrored)
    const up = size.of(plain.height[id]!)
    things.painted(i, foot - size.cut(across / 2), ground - up, across, up, this.bucket, size.share)
  }

  private effect(address: number, type: number, column: boolean): void {
    const { at, sorted, place, size } = this
    const { data } = this.game.engine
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
    const width = size.of(wide, trail)
    const height = size.of(high, trail)
    const left = place[0]! - size.cut(width / 2)
    const top = place[1]! - (sprite === SUNK ? size.cut((height * 20) / 32) : height)
    this.painted(left, top, width, height)
    if (palette >= NEVER) return
    if (sorted.lit && this.plume(address, sprite, column)) return
    const alpha = palette > NORMAL
    const opacity = !alpha && flags & SEE_THROUGH ? GHOST : 1
    const tint = alpha ? this.banks.tint(palette) : undefined
    if (sorted.lit) this.shine(address, number)
    sorted.picture(EFFECTS, number, left, top, width, height, false, opacity, alpha, tint)
  }

  /** In 2D-HD the smoke of buildings is a plume. False: this is none. */
  private plume(address: number, sprite: number, column: boolean): boolean {
    const kind = plumeOf(sprite)
    if (kind < 0) return false
    const { sorted, place, size } = this
    const { data } = this.game.engine
    // Its last turns, and how large it is
    const left = data.getInt16(address + LEFT, true)
    const full = column ? data.getInt16(address + OWN_HEIGHT, true) / 256 : 1
    const [wide, high] = kind === HEAVY ? HEAVY_CARD : LIGHT_CARD
    const width = size.of(wide) * full
    const height = size.of(high) * full
    const code = plumeCode(
      kind,
      kind === PUFF ? 1 - left / PUFF_TURNS : 0,
      this.things.id[this.number]!
    )
    sorted.plume(place[0]! - width / 2, place[1]! - height, width, height, wide, high, code)
    return true
  }

  /** An effect that shines by itself also throws light. */
  private shine(address: number, number: number): void {
    const { sorted, stage, things, at } = this
    const shine = shineOf(number)
    if (!shine) return
    sorted.kind = SHINES + shine.strength
    const isShot = this.game.engine.bytes[address + at.class] === SHOT
    const lamp = isShot ? LAMP.shot : shine.lamp
    const id = things.id[this.number]!
    if (!lamp) return
    const { shownX, shownY, shownHeight } = things
    stage.hd!.lamps.add(shownX, shownY, shownHeight, lamp, beforeMarks(stage), id)
  }

  private person(address: number, type: number): void {
    const { at, banks, game, size, me, clock, showsLives } = this
    const { data, bytes } = game.engine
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
    const facing = Math.floor(this.camera.angle)
    const angle = data.getUint16(address + at.angle, true)
    animation += headingOf(facing, angle)

    const own = data.getInt8(address + at.tribe)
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
      size.enlarge()
      coloured = false
    } else if (group === 10 && model === 12 && bytes[address + at.link] === SHAMAN) {
      size.enlarge()
      coloured = bytes[address + at.cargo] !== 0
    }
    if (!coloured) animation += tribe * 8

    const frame = animations.frames[animations.start[animation]! + step]!
    const height = size.of(animations.height[frame]!)
    if (showsLives && group === 1 && own === me) {
      if (!(flags3 & SHIMMER || flags4 & GONE)) this.life(address, height)
    }
    this.isSoul = this.sorted.lit && group === 10 && (flags & SEE_THROUGH) !== 0
    if (this.sorted.lit) this.spot(size.of(animations.width[frame]!), flags)
    this.layers(frame, animations.mirrored[animation] !== 0, flags, coloured ? tribe : -1, type)

    // Lights around him, in the original's order
    const width = size.of(animations.width[frame]!)
    const x = this.place[0]!
    const y = this.place[1]!
    this.painted(x - size.cut(width / 2), y - height, width, height)
    // From here on lights and marks
    this.sorted.kind = SHINES + 1.6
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
    this.sorted.kind = AS_IT_IS
    if (this.outfit && coloured && group === 1 && !showsLives)
      this.plain.keep(this.things.id[this.number]!, address, facing, this.outfit)
    const shown = flags4 & DISGUISED ? own : tribe
    if (shown === me && group === 1 && bytes[address + at.selection_flags]! & 0x80) {
      this.light(ARROW, this.overArrow(height), undefined, true)
    }
    if (tribe === me && group === 1) {
      this.groups(bytes[address + at.selection_flags]!, x, y, height, tribe)
    }
  }

  /** In 2D-HD a soft dark spot under the feet, so that he stands on the ground. */
  private spot(wide: number, flags: number): void {
    const { place, sorted } = this
    // A soul that rises casts nothing, and who flies has no ground under him
    if (flags & SEE_THROUGH) sorted.kind = this.isSoul ? SOUL : LIES
    if (flags & (SEE_THROUGH | IN_FLIGHT) || !this.spotted) return
    const [width, height] = [wide * FOOT.width, wide * FOOT.height]
    sorted.kind = DARK
    const left = place[0]! - width / 2
    sorted.dark(left, place[1]! - height * FOOT.above, width, height, this.spotted)
    sorted.kind = STANDS
  }

  /** The pointer finds it by this. */
  private painted(x: number, y: number, width: number, height: number): void {
    const { things, number, bucket, size } = this
    things.painted(number, x, y, width, height, bucket, size.share)
  }

  /** The arrow over selected people hangs a little over their heads, and as low if it is larger. */
  private overArrow(height: number): number {
    const { size } = this
    const high = this.banks.pictures[EFFECTS]!.height[ARROW]!
    return height + size.mark(high) - size.of(high)
  }

  /** While their keys are held, people have the numbers of their groups over them. */
  private groups(flags: number, x: number, y: number, height: number, tribe: number): void {
    const { engine } = this.game
    const { digits } = this.banks
    const { size } = this
    const large = size.readable * this.written
    const timers = engine.address('group_number_timers')
    const colour = engine.bytes[engine.address('tribe_palette') + 5 * tribe]!
    const over = flags & 0x80 ? this.overArrow(height) : size.cut((height * 24) / 32)
    let top = y - DIGIT.height * large - over
    for (let number = 6; number; number--) {
      if (!(flags & (1 << number)) || !engine.bytes[timers + number - 1]) continue
      const lines = digits[number]!
      for (let i = 0; i < lines.length; i += 3) {
        this.sorted.area(
          x + (lines[i]! - DIGIT.middle) * large,
          top + lines[i + 1]! * large,
          lines[i + 2]! * large,
          large,
          colour
        )
      }
      top -= DIGIT.next * large
    }
  }

  /** What the person who is being drawn wears, see `LAYER`. The array only grows, or it would be garbage. */
  private readonly worn: number[] = []
  /** So many of its numbers count. */
  private wears = 0

  /**
   * The pictures of a person: shadow, body, clothes, tribe's colours. The first is painted first. Mostly they are
   * one picture, but not if one sees through him.
   */
  private layers(
    frame: number,
    mirrored: boolean,
    flags: number,
    tribe: number,
    type: number
  ): void {
    this.outfit = undefined
    const { place, size, sorted, worn } = this
    const { finished } = sorted
    const { bytes } = this.game.engine
    const clothes = bytes[type + this.type.person_type_1]!
    const variant = bytes[type + this.type.person_type_2]!
    const flies = flags & IN_FLIGHT ? 1 : 0
    const seeThrough = flags & SEE_THROUGH
    // A number for all that decides which layers he has
    const outfit = (((variant << 8) | clothes) << 4) | ((tribe + 1) << 1) | flies
    const known = seeThrough ? undefined : finished?.whole(outfit)
    if (known?.[frame]) {
      this.outfit = known
      return this.whole(known[frame] - 1, mirrored)
    }
    this.dress(frame, flies, tribe, clothes, variant)
    if (known) {
      const number = finished!.person(known, frame, worn, this.wears)
      if (number >= 0) return this.whole(number, mirrored)
    }
    const people = this.banks.pictures[PEOPLE]!
    for (let i = 0; i < this.wears; i += LAYER) {
      const picture = worn[i]!
      const width = people.width[picture]!
      sorted.picture(
        PEOPLE,
        picture,
        place[0]! + size.of(mirrored ? -(worn[i + 1]! + width) : worn[i + 1]!),
        place[1]! + size.of(worn[i + 2]!),
        size.of(width),
        size.of(people.height[picture]!),
        (worn[i + 3] === 1) !== mirrored,
        worn[i + 4] || seeThrough ? (this.isSoul ? CLEARER : GHOST) : 1
      )
    }
  }

  /** Finds the layers of a frame. */
  private dress(
    frame: number,
    flies: number,
    tribe: number,
    clothes: number,
    variant: number
  ): void {
    const { worn, sorted } = this
    const { animations } = this.banks
    let count = 0
    let element = animations.element[frame]!
    for (; element; element = animations.following[element]!) {
      const bits = animations.bits[element]!
      // He casts a real one
      if (bits & SHADOW && sorted.lit) continue
      const kind = (bits >> 4) & 31
      const which = bits >> 9
      if (kind === 0) {
        if (which === 1 && flies) continue
      } else if (tribe >= 0) {
        if (kind === 1 ? which !== tribe : kind !== clothes || which !== variant) continue
      }
      const picture = animations.picture[element]!
      if (picture < 0) continue
      worn[count++] = picture
      worn[count++] = animations.x[element]!
      worn[count++] = animations.y[element]!
      worn[count++] = bits & MIRRORED
      worn[count++] = bits & SHADOW
    }
    this.wears = count
  }

  /** A person as one picture. */
  private whole(number: number, mirrored: boolean): void {
    const { place, size, sorted } = this
    const { x, y, width, height } = sorted.finished!
    const wide = width[number]!
    sorted.whole(
      number,
      place[0]! + size.of(mirrored ? -(x[number]! + wide) : x[number]!),
      place[1]! + size.of(y[number]!),
      size.of(wide),
      size.of(height[number]!),
      mirrored
    )
  }

  /** Hurt people have a bar while its key is held (00525450). */
  private life(address: number, height: number): void {
    const { at, size, sorted } = this
    const { data } = this.game.engine
    const life = data.getInt16(address + at.life, true)
    const most = data.getInt16(address + at.max_life, true)
    if (life >= most) return
    // It is a mark, and has no light
    sorted.kind = AS_IT_IS
    const foot = size.cut((height * 24) / 32)
    this.bar(foot, -2, -25, 4, 24, 0x9a, 171 / 255)
    this.bar(foot, -3, -26, 1, 26, 0x9d)
    this.bar(foot, -3, -26, 6, 1, 0x9d)
    this.bar(foot, 2, -26, 1, 25, 0x96)
    this.bar(foot, -3, -1, 6, 1, 0x96)
    const full = Math.trunc((life * 24) / (most || 1))
    this.bar(foot, -2, -1 - full, 4, full, this.game.globals.global_palette_indexes)
    sorted.kind = STANDS
  }

  /** A part of it, in texels from its foot, which stands so many units above that of the person. */
  private bar(
    foot: number,
    left: number,
    top: number,
    width: number,
    height: number,
    colour: number,
    opacity = 1
  ): void {
    const { place, sorted } = this
    const { readable } = this.size
    const x = place[0]! + left * readable
    const y = place[1]! - foot + top * readable
    sorted.area(x, y, width * readable, height * readable, colour, opacity)
  }

  private shield(phase: number, height: number, tribe: number): void {
    const { size } = this
    const { engine } = this.game
    const frames = engine.address('shield_frames')
    const { height: heights } = this.banks.pictures[EFFECTS]!
    const colour = engine.bytes[engine.address('tribe_palette') + 5 * tribe + 3]!
    for (let piece = 0; piece < 3; piece++) {
      const at = frames + 4 * ((phase - piece) & 15)
      const picture = engine.data.getInt16(at, true) + 5 * piece
      const reach = size.follows ? size.of(heights[picture]!) : (height * 28) / 32
      const lift = (engine.data.getInt16(at + 2, true) * size.cut(reach)) / 256
      this.light(picture, size.cut(lift) + size.cut(height / 8), colour - 2)
    }
  }

  /**
   * A picture above the feet of a person. With a tint its bytes are colour and opacity. A `mark` stays
   * readable.
   */
  private light(number: number, lift: number, tint?: number, mark = false): void {
    const { place, size } = this
    const { width: widths, height: heights } = this.banks.pictures[EFFECTS]!
    const width = mark ? size.mark(widths[number]!) : size.of(widths[number]!)
    const height = mark ? size.mark(heights[number]!) : size.of(heights[number]!)
    const alpha = tint !== undefined
    this.sorted.picture(
      EFFECTS,
      number,
      place[0]! - size.cut(width / 2),
      place[1]! - size.cut(lift),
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
    const { bytes } = this.game.engine
    return bytes[address + time]! < 16 && (bytes[address + this.at.counter]! & 2) !== 0
  }
}

/** People, effects and everything half transparent, sorted. */
export function sprites(stage: Stage): Part {
  const list = new Sprites(stage)
  return { draw: moment => list.draw(moment) }
}
