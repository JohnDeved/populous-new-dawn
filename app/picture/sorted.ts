import { MOST_OBJECTS } from '../../bridge/game.ts'
import {
  attribute,
  ceil,
  dFdx,
  float,
  floor,
  Fn,
  If,
  fwidth,
  int,
  ivec2,
  Loop,
  max,
  min,
  mix,
  mod,
  select,
  smoothstep,
  texture,
  textureLoad,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl'
import {
  CustomBlending,
  DoubleSide,
  InstancedBufferGeometry,
  BufferAttribute,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  StreamDrawUsage,
  Vector2,
  type Node,
} from 'three/webgpu'
import { type Banks, EFFECTS, STORE, TILES } from './banks.ts'
import { glow, shade } from './colours.ts'
import { Finished } from './finished.ts'
import type { Hd } from './hd/hd.ts'
import { type Layer, PASS, type Stage } from './stage.ts'
import { twice } from './twice.ts'
import { paintOf, STEP, STEPS, type View } from './view.ts'

/**
 * Numbers per entry: 3 corners, 3 texture places, paint depth, opacity, tint, kind. Opacity 0
 * shows even the empty texels of a tile.
 */
const STRIDE = 16
/** Added to the kind of a picture that is turned. */
const TURNED = 4
/** Added to the kind of a picture that is not in its own size, in exact pictures. */
const BLENDED = 8
/** The kind of a finished picture, see `Finished`. With opacity it is one more. */
export const FINISHED = -2
/** From this kind on an entry is a triangle with a model tile, and its tint is its light. */
export const TILE_KIND = 16
/** Kinds behind the tiles and white: a strip of lightning, and an insect in the colour of its tint. */
const [STRIP, INSECT] = [TILE_KIND + TILES + 1, TILE_KIND + TILES + 2]
/** A soft dark spot, for 2D-HD. */
const SPOT = TILE_KIND + TILES + 3
/** A plume of smoke, for 2D-HD. Its tint says which, see `plumeCode`. */
const PLUME = TILE_KIND + TILES + 4
/**
 * How the light of 2D-HD falls on an entry: not at all, on something that stands upright and casts a
 * shadow, on another picture, on the face of a model, it is a dark spot, or it shines itself: SHINES and
 * how strong.
 */
export const [AS_IT_IS, STANDS, LIES, SIDE, DARK, SOUL, SHINES] = [0, 1, 2, 3, 4, 4.5, 5]
/**
 * For `light`: the face of a model with this number, which is turned by `angle` of 2048. The light finds
 * its normals by the number. Both in one: a number below 0 is such a face.
 */
export const faceOf = (triangle: number, angle: number): number =>
  -1 - triangle - ((angle >> 3) & 255) / 256
/** In 2D-HD: the dark spot under the feet, as part of his width, and how dark it is. */
export const FOOT = { width: 0.95, height: 0.42, above: 0.62, opacity: 0.9 }
/** People throw their shadow from so far below their feet, or it would begin beside them. */
const SUNK = 9
/** Numbers for that per entry: place on the map or depths of three corners, and one of these. */
const SPOTS = 4
/** The light of a strip rises from its sides to its middle, the calculated texture of 004b7de0. */
const STRIP_SIDE = 0.2
export const WHITE = -1
/** The tint of somebody where a player saw him, who was not there, see ghosts.ts. */
const GHOSTLY = -2
/** Its colour, how much of that there is in the dark and in the light, and how much of his own is left. */
const GHOST_COLOUR = vec3(1, 0.2, 0.95)
const [GHOST_DARK, GHOST_LIGHT, GHOST_OWN] = [0.22, 0.8, 0.35]
/** For 2D-HD: the light of a face of a model. Under the pointer it has more, up to twice as much. */
export const FACE = 32
/** There so much of its own colour is added to it at the most, over all light. */
export const GLOWS = 1.6
/** This is added to the opacity of a face with dirt on it, times the place where `Digs` keeps that. */
export const DIRTY = 2
const dirtOf = (opacity: Node<'float'>): Node<'float'> => opacity.add(0.5).div(DIRTY).floor()
/** Lights of a tile. From here on it is a colour of the palette, and `RED` is for marks. */
export const COLOUR = 64
export const RED = COLOUR + 256
/** The tint of an entry with a tile is the light of its last corner times this, and that of the others. */
export const LAST = 1024
const BUCKETS = 3585
/** Room for the things of a cell with the same step: all that are in the game. With more, `place` has too few bits. */
const ORDERS = MOST_OBJECTS

/** Things of an older picture, see `Sorted.keep`. */
export interface Kept {
  count: number
  place: Int32Array
  bucket: Int32Array
  start: Int32Array
  entries: Float32Array
  spots: Float32Array | undefined
}

/**
 * Everything half transparent, back to front, for one draw call. Things come in any order,
 * each with its bucket and its place there. Of two at the same place the first is on top. All
 * places on the screen are units from the left top of the window.
 */
export class Sorted {
  /** The finished entries, in the order of painting. */
  readonly buffer
  private entries
  private used = 0
  /** Linked lists from back to front: a thing is a run of entries that stay together. */
  private readonly head = new Int32Array(BUCKETS).fill(-1)
  private place = new Int32Array(1024)
  private next = new Int32Array(1024)
  private start = new Int32Array(1025)
  private bucket = new Int32Array(1024)
  private things = 0
  /** Depth of what is added now. An array, because a fraction in a field is garbage. */
  private readonly paint = new Float64Array(1)
  /** So much of what is added now shows. */
  private readonly shown = new Float64Array(1)
  private readonly banks: Banks

  /** Where entries stand and how light falls on them. Only for 2D-HD, else it stays empty. */
  private spots = new Float32Array()
  private readonly spot = new Float64Array(SPOTS)
  private isLit = false
  /** What is added now is a ghost, in one colour. */
  isGhost = false
  /** What is found there is one picture in its own colours. Not for exact pictures and round outlines. */
  finished: Finished | undefined

  /** `room`: for so many entries at first. */
  constructor(banks: Banks, room = 256) {
    this.banks = banks
    this.entries = new Float32Array(room * STRIDE)
    this.buffer = {
      count: 0,
      data: new Float32Array(room * STRIDE),
      spots: undefined as Float32Array | undefined,
    }
  }

  /** From now on also takes down what the light needs. */
  set lit(on: boolean) {
    this.isLit = on
    this.spots = new Float32Array(on ? (this.entries.length / STRIDE) * SPOTS : 0)
    this.buffer.spots = on ? new Float32Array(this.spots.length) : undefined
  }
  get lit(): boolean {
    return this.isLit
  }

  /**
   * What is added from now on stands at this place of the map, and is lit as `kind`. Of a triangle these
   * are the depths of its corners.
   */
  light(kind: number, x: number, y: number, z: number): void {
    const { spot } = this
    spot[0] = x
    spot[1] = y
    spot[2] = z
    spot[3] = kind
  }

  /** Only another kind of light, at the same place. */
  set kind(kind: number) {
    this.spot[3] = kind
  }

  /** So much of all that belongs to this thing shows, above 0. */
  set share(share: number) {
    this.shown[0] = share
  }

  clear(): void {
    this.used = this.things = 0
    this.head.fill(-1)
    this.finished?.begin()
  }

  /**
   * What is added from now on belongs to one thing. `cell` is `cellOf`, `step` counts from STEP.
   * Of things in one cell the one with the lowest `order` is on top, and those without one are
   * behind.
   */
  begin(bucket: number, cell: number, step: number, order = ORDERS - 1): void {
    if (this.things === this.next.length) {
      this.next = twice(this.next)
      this.start = twice(this.start)
      this.place = twice(this.place)
      this.bucket = twice(this.bucket)
    }
    const thing = this.things++
    this.spot[3] = AS_IT_IS
    this.shown[0] = 1
    this.start[thing] = this.used
    const place = (this.place[thing] = (cell * STEPS + step) * ORDERS + order)
    this.paint[0] = paintOf(bucket, cell, step)
    this.link(thing, bucket, place)
  }

  private link(thing: number, bucket: number, place: number): void {
    this.bucket[thing] = bucket
    // A layer adds its things in the order of their places, so this is short
    let before = -1
    let after = this.head[bucket]!
    while (after >= 0 && this.place[after]! > place) {
      before = after
      after = this.next[after]!
    }
    this.next[thing] = after
    if (before < 0) this.head[bucket] = thing
    else this.next[before] = thing
  }

  /** So many things are in it. For `keep`. */
  get size(): number {
    return this.things
  }
  /** All things from this one on, to add them once more in a later picture: see `again`. */
  keep(from: number): Kept {
    const { things, used, start, place, bucket, entries, spots } = this
    const first = from < things ? start[from]! : used
    return {
      count: things - from,
      place: place.slice(from, things),
      bucket: bucket.slice(from, things),
      start: start.slice(from, things).map(at => at - first),
      entries: entries.slice(first, used),
      spots: this.isLit ? spots.slice(first / SPOTS, used / SPOTS) : undefined,
    }
  }
  /** What `keep` gave, as if it were worked out again. */
  again({ count, place, bucket, start, entries, spots }: Kept): void {
    while (this.things + count > this.next.length) {
      this.next = twice(this.next)
      this.start = twice(this.start)
      this.place = twice(this.place)
      this.bucket = twice(this.bucket)
    }
    const at = this.room(entries.length / STRIDE)
    this.entries.set(entries, at)
    if (spots && this.isLit) this.spots.set(spots, at / SPOTS)
    for (let i = 0; i < count; i++) {
      const thing = this.things++
      this.start[thing] = at + start[i]!
      this.link(thing, bucket[i]!, (this.place[thing] = place[i]!))
    }
  }

  /**
   * A picture of a file, over what this thing has so far. With `alpha` its bytes are colour
   * and opacity. `tint` is a number in the palette, or -1.
   */
  picture(
    file: number,
    number: number,
    x: number,
    y: number,
    width: number,
    height: number,
    mirrored = false,
    opacity = 1,
    alpha = false,
    tint = WHITE
  ): void {
    // Fractions as arguments of a large function would be garbage
    const { box } = this
    box[0] = x
    box[1] = y
    box[2] = width
    box[3] = height
    this.fill(this.entry(opacity, tint, 2 * file + Number(alpha)), file, number, mirrored)
  }

  /** A whole person of `Finished`, where all of its texels are. */
  whole(
    place: number,
    x: number,
    y: number,
    width: number,
    height: number,
    mirrored: boolean
  ): void {
    const { box } = this
    box[0] = x
    box[1] = y
    box[2] = width
    box[3] = height
    this.fillWhole(this.entry(1, WHITE, FINISHED), place, mirrored)
  }
  private fillWhole(at: number, place: number, mirrored: boolean): void {
    const { box } = this
    const finished = this.finished!
    const left = finished.left[place]!
    const right = left + finished.width[place]!
    const top = finished.top[place]!
    const x = box[0]!
    const y = box[1]!
    this.corner(at, 0, x, y, mirrored ? right : left, top)
    this.corner(at, 1, x + box[2]!, y, mirrored ? left : right, top)
    const bottom = top + finished.height[place]!
    this.corner(at, 2, x, y + box[3]!, mirrored ? right : left, bottom)
  }

  /** For `person`: where he stands, the boxes of his picture and of the spot under him, how much of him
   * shows, and how dark the spot is. */
  readonly stood = new Float64Array(13)
  /**
   * All of a person who is only his picture, as `begin`, `light`, `dark` and `whole` would add him one by one. There
   * are thousands of them in a crowd, and that takes a third of the time.
   */
  person(bucket: number, cell: number, order: number, place: number, mirrored: boolean): void {
    const { stood } = this
    this.begin(bucket, cell, STEP.sprite, order)
    const isLit = this.isLit
    const dark = stood[12]!
    const at = this.room(isLit && dark ? 2 : 1)
    const { entries, spots } = this
    const paint = this.paint[0]!
    const share = stood[11]!
    let to = at
    if (isLit && dark) {
      const x = stood[7]!
      const y = stood[8]!
      const right = x + stood[9]!
      const bottom = y + stood[10]!
      entries[to] = x
      entries[to + 1] = y
      entries[to + 2] = right
      entries[to + 3] = y
      entries[to + 4] = x
      entries[to + 5] = bottom
      entries[to + 6] = 0
      entries[to + 7] = 0
      entries[to + 8] = 1
      entries[to + 9] = 0
      entries[to + 10] = 0
      entries[to + 11] = 1
      entries[to + 12] = paint
      entries[to + 13] = dark * share
      entries[to + 14] = WHITE
      entries[to + 15] = SPOT
      const on = to / 4
      spots[on] = stood[0]!
      spots[on + 1] = stood[1]!
      spots[on + 2] = stood[2]!
      spots[on + 3] = DARK
      to += STRIDE
    }
    if (isLit) {
      const on = to / 4
      spots[on] = stood[0]!
      spots[on + 1] = stood[1]!
      spots[on + 2] = stood[2]!
      spots[on + 3] = STANDS
    }
    const finished = this.finished!
    const first = finished.left[place]!
    const last = first + finished.width[place]!
    const left = mirrored ? last : first
    const top = finished.top[place]!
    const x = stood[3]!
    const y = stood[4]!
    entries[to] = x
    entries[to + 1] = y
    entries[to + 2] = x + stood[5]!
    entries[to + 3] = y
    entries[to + 4] = x
    entries[to + 5] = y + stood[6]!
    entries[to + 6] = left
    entries[to + 7] = top
    entries[to + 8] = mirrored ? first : last
    entries[to + 9] = top
    entries[to + 10] = left
    entries[to + 11] = top + finished.height[place]!
    entries[to + 12] = paint
    entries[to + 13] = share
    entries[to + 14] = WHITE
    entries[to + 15] = FINISHED
  }

  /** Left, top, width and height of what is added. */
  private readonly box = new Float64Array(4)

  /** The part of a picture that is not empty, at its place in the box. */
  private fill(at: number, file: number, number: number, mirrored: boolean): void {
    const { box, entries } = this
    const pictures = this.banks.pictures[file]!
    const across = box[2]! / pictures.width[number]!
    const down = box[3]! / pictures.height[number]!
    const wide = pictures.cutWidth[number]!
    const before = pictures.cutLeft[number]!
    const x = box[0]! + (mirrored ? pictures.width[number]! - before - wide : before) * across
    const y = box[1]! + pictures.cutTop[number]! * down
    // The original blends the texels of pictures that are not in their own size, and leaves out
    // half a texel at each edge
    const blended = this.banks.exact && (across !== 1 || down !== 1)
    if (blended) entries[at + 15]! += BLENDED
    const edge = blended ? 0.5 : 0
    // The kind of the entry says so far where the picture is, and if it has opacity
    const isAlpha = entries[at + 15]! % 2 === 1
    const { finished } = this
    const place = finished ? finished.single(file, number, isAlpha) : -1
    if (place >= 0) entries[at + 15] = FINISHED + Number(isAlpha)
    const store = place < 0 ? pictures : finished!
    const which = place < 0 ? number : place
    const left = store.left[which]! + edge
    const right = left + pictures.storeWidth[number]! - 2 * edge
    const top = store.top[which]! + edge
    const bottom = top + pictures.storeHeight[number]! - 2 * edge
    this.corner(at, 0, x, y, mirrored ? right : left, top)
    this.corner(at, 1, x + wide * across, y, mirrored ? left : right, top)
    const low = y + pictures.cutHeight[number]! * down
    this.corner(at, 2, x, low, mirrored ? right : left, bottom)
  }

  /** A strip of lightning from one place to another. `half` is half its width. */
  strip(x: number, y: number, toX: number, toY: number, half: number, opacity: number): void {
    const { box } = this
    box[0] = x
    box[1] = y
    box[2] = toX - x
    box[3] = toY - y
    this.fillStrip(this.entry(opacity, WHITE, STRIP), half)
  }

  private fillStrip(at: number, half: number): void {
    const { box, banks } = this
    const x = box[0]!
    const y = box[1]!
    const right = box[2]!
    const down = box[3]!
    const length = Math.sqrt(right * right + down * down) || 1
    const aside = (half * down) / length
    const above = (-half * right) / length
    // In exact pictures the corners are whole pixels, rounded up like in the original
    const { exact } = banks
    const left = x + (exact ? Math.ceil(aside) : aside)
    const top = y + (exact ? Math.ceil(above) : above)
    this.corner(at, 0, left, top, STRIP_SIDE, 0)
    this.corner(at, 1, left + right, top + down, STRIP_SIDE, 0)
    const other = x + (exact ? Math.ceil(-aside) : -aside)
    const low = y + (exact ? Math.ceil(-above) : -above)
    this.corner(at, 2, other, low, 1 - STRIP_SIDE, 0)
  }

  /** One insect, so many units for a texel. `tint` is a number in the palette. */
  insect(x: number, y: number, unit: number, tint: number): void {
    this.box[0] = x
    this.box[1] = y
    this.box[2] = unit
    this.fillInsect(this.entry(1, tint, INSECT))
  }

  /** The original shows its picture at half size, as a triangle. */
  private fillInsect(at: number): void {
    const { left, top, size } = this.banks.insect
    const x = this.box[0]!
    const y = this.box[1]!
    this.corner(at, 0, x, y, left, top)
    const reach = (size / 2) * this.box[2]!
    this.corner(at, 1, x + reach, y, left + size, top)
    this.corner(at, 2, x, y + reach, left, top + size)
  }

  /**
   * The part of a picture that is not empty in a box, turned to the left around its middle. `angle`
   * is in radians. As in the original the middles of the outer texels lie on the edges of the box.
   */
  turned(
    file: number,
    number: number,
    x: number,
    y: number,
    width: number,
    height: number,
    angle: number,
    opacity: number
  ): void {
    const { left, top, storeWidth, storeHeight } = this.banks.pictures[file]!
    const at = this.entry(opacity, WHITE, 2 * file + TURNED)
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
    for (let i = 0; i < 3; i++) {
      const [across, along] = [Number(i === 1), Number(i === 2)]
      const [right, down] = [(across - 0.5) * width, (along - 0.5) * height]
      this.corner(
        at,
        i,
        x + width / 2 + right * cos + down * sin,
        y + height / 2 - right * sin + down * cos,
        left[number]! + 0.5 + across * (storeWidth[number]! - 1),
        top[number]! + 0.5 + along * (storeHeight[number]! - 1)
      )
    }
  }

  /** A triangle with a model tile, or white. Set its three corners next. */
  triangle(tile: number, light: number, opacity: number, last = light): number {
    return this.entry(opacity, last * LAST + light, TILE_KIND + tile)
  }

  /** A rectangle in a colour of the palette. */
  area(x: number, y: number, width: number, height: number, colour: number, opacity = 1): void {
    const [right, bottom] = [x + width, y + height]
    const one = this.triangle(TILES, COLOUR + colour, opacity)
    this.corner(one, 0, x, y, 0, 0)
    this.corner(one, 1, right, y, 0, 0)
    this.corner(one, 2, x, bottom, 0, 0)
    const two = this.triangle(TILES, COLOUR + colour, opacity)
    this.corner(two, 0, x, bottom, 0, 0)
    this.corner(two, 1, right, y, 0, 0)
    this.corner(two, 2, right, bottom, 0, 0)
  }

  /** A soft dark spot around the middle of this box, under somebody's feet. */
  dark(x: number, y: number, width: number, height: number, opacity: number): void {
    const { box } = this
    box[0] = x
    box[1] = y
    box[2] = width
    box[3] = height
    this.fillDark(this.entry(opacity, WHITE, SPOT))
  }
  private fillDark(at: number): void {
    const { box } = this
    const x = box[0]!
    const y = box[1]!
    this.corner(at, 0, x, y, 0, 0)
    this.corner(at, 1, x + box[2]!, y, 1, 0)
    this.corner(at, 2, x, y + box[3]!, 0, 1)
  }

  /** Smoke on a card of so many texels, `code` see `plumeCode`. Left, top and size are units. */
  plume(
    x: number,
    y: number,
    width: number,
    height: number,
    wide: number,
    high: number,
    code: number
  ): void {
    const at = this.entry(1, code, PLUME)
    this.corner(at, 0, x, y, 0, 0)
    this.corner(at, 1, x + width, y, wide, 0)
    this.corner(at, 2, x, y + height, 0, high)
  }

  corner(entry: number, corner: number, x: number, y: number, u: number, v: number): void {
    const { entries } = this
    entries[entry + 2 * corner] = x
    entries[entry + 2 * corner + 1] = y
    entries[entry + 6 + 2 * corner] = u
    entries[entry + 6 + 2 * corner + 1] = v
  }

  /** The same from an array: its place on the screen and in the picture, from `at` on. */
  cornerOf(entry: number, corner: number, from: Float64Array, at: number): void {
    const { entries } = this
    entries[entry + 2 * corner] = from[at]!
    entries[entry + 2 * corner + 1] = from[at + 1]!
    entries[entry + 6 + 2 * corner] = from[at + 2]!
    entries[entry + 6 + 2 * corner + 1] = from[at + 3]!
  }

  /** Bring all into the order of painting. */
  finish(): void {
    const { buffer, entries, head, next, start, spots } = this
    if (buffer.data.length < this.used) {
      buffer.data = new Float32Array(entries.length)
      if (buffer.spots) buffer.spots = new Float32Array(spots.length)
    }
    const { data, spots: lit } = buffer
    start[this.things] = this.used
    let to = 0
    for (let bucket = BUCKETS - 1; bucket >= 0; bucket--) {
      for (let thing = head[bucket]!; thing >= 0; thing = next[thing]!) {
        const end = start[thing + 1]!
        if (lit) {
          let at = to / 4
          for (let from = start[thing]! / 4; from < end / 4; from++) lit[at++] = spots[from]!
        }
        for (let from = start[thing]!; from < end; from++) data[to++] = entries[from]!
      }
    }
    buffer.count = to / STRIDE
  }

  /** Room for so many entries: where the first one begins. */
  private room(many: number): number {
    const at = this.used
    this.used += many * STRIDE
    while (this.used > this.entries.length) {
      this.entries = twice(this.entries)
      if (this.isLit) this.spots = twice(this.spots)
    }
    return at
  }

  private entry(opacity: number, tint: number, kind: number): number {
    const at = this.room(1)
    const { entries, spots, spot } = this
    if (this.isLit) for (let i = 0; i < SPOTS; i++) spots[at / 4 + i] = spot[i]!
    entries[at + 12] = this.paint[0]!
    entries[at + 13] = opacity * this.shown[0]!
    entries[at + 14] = this.isGhost ? GHOSTLY : tint
    entries[at + 15] = kind
    return at
  }
}

/** What mods make of a colour that is multiplied by its opacity. */
export const shadeOf =
  (mods: Stage['mods']) =>
  (seen: Node<'vec4'>): Node<'vec4'> => {
    if (!mods.shaded('sorted')) return seen
    const { a } = seen
    return vec4(mods.colour('sorted', seen.rgb.div(a.max(0.001))).mul(a), a)
  }

/** Draws the list of the world. Last of its layers. */
export function sorted(stage: Stage): Layer {
  const drawing = new SortedDrawing(stage.sorted, stage, shadeOf(stage.mods))
  drawing.mesh.name = 'sorted list'
  stage.scene.add(drawing.mesh)
  const { looks } = stage
  const restyle = () => {
    const { hd } = stage
    const { sorted: list } = stage
    // With light people have no painted shadow, so all of them become other pictures
    if (list.lit !== Boolean(hd)) {
      list.lit = Boolean(hd)
      list.finished?.forget()
    }
    // Exact pictures and round outlines are drawn from the bytes of the original
    if (stage.exact || !looks.spritePixels) {
      list.finished?.dispose()
      list.finished = undefined
    } else list.finished ??= new Finished(stage.renderer, stage.banks)
    drawing.restyle(!looks.spritePixels, looks.byDistance, hd && { hd, view: stage.view })
  }
  restyle()
  return {
    restyle,
    mission: () => stage.sorted.finished?.forget(),
    draw: ({ screen }) => drawing.show(screen.width, screen.height, screen.scale),
  }
}

/** The mesh of a list. */
export class SortedDrawing {
  readonly mesh = new Mesh(new InstancedBufferGeometry())
  private readonly list: Sorted
  private readonly stage: Pick<Stage, 'banks' | 'exact'>
  /** Half the size of the picture, in units. */
  private readonly half = uniform(new Vector2())
  /** Half a pixel of it, in units. */
  private readonly margin = uniform(0)
  private instances?: InstancedInterleavedBuffer
  private spots?: InstancedInterleavedBuffer | undefined

  /** What becomes of the finished colour, multiplied by its opacity. */
  private readonly shade: (seen: Node<'vec4'>) => Node<'vec4'>

  constructor(
    list: Sorted,
    stage: Pick<Stage, 'banks' | 'exact'>,
    shaded: SortedDrawing['shade'] = seen => seen
  ) {
    this.list = list
    this.stage = stage
    this.shade = shaded
    this.restyle()
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = PASS.sorted
    this.allocate(list.buffer.data)
  }

  /**
   * The tiles are other ones, or pictures are to be `smooth`: blended, with round outlines. Those of
   * `anySize` can also be smaller than their texels, and at any place. With `lit` the world has light.
   */
  restyle(smooth = false, anySize = false, lit?: Lit): void {
    const { banks, exact } = this.stage
    ;(this.mesh.material as NodeMaterial).dispose()
    this.mesh.material = createMaterial(
      banks,
      this.half,
      exact,
      smooth && !exact,
      anySize && !exact ? this.margin : undefined,
      this.shade,
      lit,
      this.list.finished
    )
    const { data, spots } = this.list.buffer
    if (this.spots?.array !== spots) this.allocate(data, spots)
    if (lit) lit.hd.cast(this.mesh, createCaster(banks, this.half, lit, this.list.finished))
  }

  /** Bring all into order for a picture of this size, in units with so many pixels. */
  show(width: number, height: number, scale = 1): void {
    const { list, mesh } = this
    this.half.value.set(width / 2, height / 2)
    this.margin.value = 0.5 / scale
    list.finish()
    const { data, count, spots } = list.buffer
    if (this.instances?.array !== data || this.spots?.array !== spots) this.allocate(data, spots)
    const geometry = mesh.geometry as InstancedBufferGeometry
    geometry.instanceCount = count
    mesh.visible = count > 0
    const instances = this.instances!
    instances.clearUpdateRanges()
    instances.addUpdateRange(0, count * STRIDE)
    instances.needsUpdate = true
    if (!this.spots) return
    this.spots.clearUpdateRanges()
    this.spots.addUpdateRange(0, count * SPOTS)
    this.spots.needsUpdate = true
  }

  /** The card's buffer grows with the list. */
  private allocate(data: Float32Array, spots?: Float32Array): void {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(6 * 3), 3))
    this.instances = new InstancedInterleavedBuffer(data, STRIDE)
    // A new version goes to the card once. As a dynamic one it would go again for each pass
    this.instances.setUsage(StreamDrawUsage)
    ;['places', 'middle', 'source', 'look'].forEach((name, i) =>
      geometry.setAttribute(name, new InterleavedBufferAttribute(this.instances!, 4, 4 * i))
    )
    this.spots = spots && new InstancedInterleavedBuffer(spots, SPOTS)
    if (this.spots) {
      this.spots.setUsage(StreamDrawUsage)
      geometry.setAttribute('spot', new InterleavedBufferAttribute(this.spots, SPOTS, 0))
    }
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry
  }
}

/** What an entry needs to be lit. */
export interface Lit {
  hd: Hd
  view: View
}

/** The numbers of an entry in a shader, four by four as they lie in the buffer, and its spot for the light. */
export type Entry = Record<'places' | 'middle' | 'source' | 'look' | 'spot', Node<'vec4'>>
const numbersOf = (name: string) => attribute<'vec4'>(name, 'vec4')
const inBuffer = (): Entry => {
  // Only asked for with light, because there is no such buffer without
  return {
    places: numbersOf('places'),
    middle: numbersOf('middle'),
    source: numbersOf('source'),
    look: numbersOf('look'),
    get spot() {
      return numbersOf('spot')
    },
  }
}

/** Which corner of an entry a vertex is: 0 1 2, 2 1 3. */
const cornerNode = () => {
  const i = int(vertexIndex)
  return select(i.lessThan(3), i, select(i.equal(4), int(1), select(i.equal(3), int(2), int(3))))
}

/** How much of a texel of a picture is seen, `kind` as in its entry. */
function coverOf(
  banks: Banks,
  finished: Finished | undefined,
  kind: Node<'float'>,
  place: Node<'vec2'>
): Node<'float'> {
  const at = ivec2(floor(place))
  const stored = () => textureLoad(banks.store, at, int(0)).depth(int(kind.div(2))).y
  if (!finished) return stored()
  return Fn(() => {
    const cover = float(0).toVar()
    If(kind.lessThan(0), () => {
      cover.assign(textureLoad(finished.texture, at, int(0)).a)
    }).Else(() => void cover.assign(stored()))
    return cover
  })()
}

/** The shadows of people: their pictures as upright cards that face the sun. `read` gives the entry. */
export function createCaster(
  banks: Banks,
  half: Node<'vec2'>,
  { hd, view }: Lit,
  finished?: Finished,
  read = inBuffer
): NodeMaterial {
  const material = new NodeMaterial()
  const uv = varying(vec2(0))
  const kind = varying(float(0))
  const high = varying(vec4(0))
  material.vertexNode = Fn(() => {
    const { places, middle, source, look, spot } = read()
    const corner = cornerNode().toVar()
    const right = corner.equal(1).or(corner.equal(3))
    const low = corner.greaterThan(1)
    const place = vec2(select(right, places.z, places.x), select(low, middle.y, places.y))
    uv.assign(vec2(select(right, source.x, middle.z), select(low, source.w, middle.w)))
    kind.assign(look.w)
    const foot = view.worldPoint(spot.xy, spot.z).toVar()
    const bent = view.bend(foot).toVar()
    const size = view.zoom.x.mul(half.x).div(max(bent.z.add(view.back), 1))
    const stands = vec2(view.middle.x.add(1), view.middle.y.oneMinus())
      .mul(half)
      .add(vec2(bent.x, bent.y.negate()).mul(size))
    // Who fades takes his shadow with him: it sinks into the ground at his feet
    const way = place.sub(stands).div(size).mul(look.y)
    const point = foot.add(hd.shadow.card.mul(way.x)).sub(vec3(0, way.y.add(SUNK), 0))
    high.assign(hd.shadow.height(point))
    return select(spot.w.equal(STANDS), hd.shadow.clip(point), vec4(0, 0, 2, 1))
  })()
  material.fragmentNode = Fn(() => {
    coverOf(banks, finished, floor(kind.add(0.5)), uv)
      .lessThan(0.5)
      .discard()
    return high
  })()
  material.side = DoubleSide
  return material
}

/** `people` gives the entries if they are not in the buffer, and then all are finished pictures of people. */
export function createMaterial(
  banks: Banks,
  half: Node<'vec2'>,
  exact: boolean,
  smooth: boolean,
  margin: Node<'float'> | undefined,
  shaded: SortedDrawing['shade'],
  world?: Lit,
  finished?: Finished,
  people?: () => Entry
): NodeMaterial {
  const [uv, look] = [varying(vec2(0)), varying(vec4(0))]
  /** Place on the flat world, distance from the eye and kind of light. */
  const [point, falls] = world ? [varying(vec3(0)), varying(vec3(0))] : []
  /** The light on what is no face of a model and its haze, see `Hd.onCard`. */
  const card = world && varying(vec4(0))
  /** How much sun it has, and how many texels this is above its foot. */
  const upright = world && varying(vec2(0))
  /** The normal of a face of a model, and how open it lies there. */
  const face = world && varying(vec4(0))
  /** The texels of the picture, from the left top to the right bottom. */
  const bounds = margin && varying(vec4(0))
  const material = new NodeMaterial()
  material.vertexNode = Fn(() => {
    const entry = people ? people() : inBuffer()
    const { places, middle, source, look: given } = entry
    const kind = given.w
    let isQuad = kind.lessThan(TILE_KIND).or(kind.equal(STRIP))
    if (world) isQuad = isQuad.or(kind.greaterThanEqual(SPOT))
    // 0 1 2, 2 1 3. The fourth corner follows from the others, a triangle has none
    const corner = cornerNode()
    const of = (a: Node<'vec2'>, b: Node<'vec2'>, c: Node<'vec2'>) => {
      const fourth = select(isQuad, b.add(c).sub(a), c)
      return select(
        corner.equal(0),
        a,
        select(corner.equal(1), b, select(corner.equal(2), c, fourth))
      )
    }
    const texel = of(middle.zw, source.xy, source.zw).toVar()
    const { z: tint } = given
    const light = select(corner.equal(2), floor(tint.div(LAST)), mod(tint, LAST))
    const isTile = kind.greaterThanEqual(TILE_KIND).and(kind.lessThan(STRIP))
    look.assign(vec4(given.x, given.y, select(isTile, light, tint), given.w))
    const place = of(places.xy, places.zw, middle.xy).toVar()
    // Direct3D 5 had the middle of a pixel on the whole number. A little less, or the edge of a
    // picture goes through the middle of our pixels. `View` has moved the faces already
    if (exact) place.addAssign(select(isQuad.or(kind.equal(INSECT)), float(0.45), float(0)))
    if (margin && bounds) {
      const [first, last] = [middle.zw, vec2(source.x, source.w)]
      bounds.assign(vec4(min(first, last), max(first, last)))
      // Half a pixel more on all sides, or the edges of what stands between pixels would jump
      const more = vec2(
        select(corner.equal(1).or(corner.equal(3)), margin, margin.negate()),
        select(corner.greaterThan(1), margin, margin.negate())
      ).mul(select(kind.lessThan(TILE_KIND), 1, 0))
      const size = vec2(places.z.sub(places.x), middle.y.sub(places.y))
      place.addAssign(more)
      texel.addAssign(more.mul(last.sub(first)).div(max(size, 0.0001)))
    }
    uv.assign(texel)
    const [x, y] = [place.x.div(half.x).sub(1), float(1).sub(place.y.div(half.y))]
    if (world && point && falls && card && upright && face) {
      const { spot } = entry
      const deep = select(corner.equal(0), spot.x, select(corner.equal(1), spot.y, spot.z))
      const foot = world.view.worldPoint(spot.xy, spot.z).toVar()
      const depth = select(isTile, deep, world.view.bend(foot).z).toVar()
      point.assign(select(isTile, world.view.unbend(vec2(x, y), depth), foot))
      // What is no part of the world stays sharp, as if it were in the middle
      const far = select(spot.w.equal(AS_IT_IS), 1, depth.div(world.view.back).add(1))
      const isFace = spot.w.lessThan(0)
      const blows = float(0).toVar()
      const cells = world.view.camera.add(point.xz.mul(2)).div(512)
      If(kind.equal(PLUME), () => void blows.assign(world.hd.wind.gust(cells)))
      falls.assign(vec3(far, select(isFace, SIDE, spot.w), blows))
      const { hd, view } = world
      face.assign(vec4(0))
      If(isFace, () => void face.assign(hd.depth.face(spot.w, corner)))
      const needs = spot.w.equal(STANDS).or(spot.w.equal(LIES))
      const stood = vec4(0).toVar()
      If(needs, () => void stood.assign(hd.standing(foot)))
      card.assign(hd.onCard(stood, far))
      const bent = view.bend(foot)
      const row = view.middle.y.add(bent.y.mul(view.zoom.y).div(max(depth.add(view.back), 1)))
      const texels = source.w.sub(middle.w).div(max(middle.y.sub(places.y), 0.0001))
      upright.assign(vec2(stood.a, y.sub(row).mul(half.y).mul(texels.abs())))
    }
    return vec4(x, y, given.x, 1)
  })()

  const { store, colours } = banks
  /** One texel of a picture, its colour multiplied by its opacity. */
  const texel = Fn(([place, kind]: [Node<'vec2'>, Node<'float'>]) => {
    const file = floor(kind.div(2))
    const byte = textureLoad(store, ivec2(place), int(0)).depth(int(file))
    const row = kind.sub(file.mul(2))
    const colour = textureLoad(colours, ivec2(int(byte.x.mul(255).add(0.5)), int(row)), int(0))
    return vec4(colour.rgb, 1).mul(colour.a).mul(byte.y)
  })
  /** The four texels around a place. */
  const blend = (place: Node<'vec2'>, kind: Node<'float'>) => {
    const corner = floor(place).toVar()
    const part = place.sub(corner).toVar()
    const at = (x: number, y: number) => {
      const one = corner.add(vec2(x, y))
      if (!bounds) return texel(one, kind)
      const inside = one.greaterThanEqual(bounds.xy).all().and(one.lessThan(bounds.zw).all())
      return texel(one, kind).mul(select(inside, 1, 0))
    }
    return mix(mix(at(0, 0), at(1, 0), part.x), mix(at(0, 1), at(1, 1), part.x), part.y)
  }
  /** The original leaves out what is covered by less than half. */
  const outlined = (sum: Node<'vec4'>) => {
    const cover = sum.a.sub(0.5).div(exact ? 0.0001 : fwidth(sum.a).max(0.0001))
    return sum.mul(cover.add(0.5).clamp())
  }
  const tinted = (seen: Node<'vec4'>, tint: Node<'float'>) => {
    const colour = textureLoad(colours, ivec2(int(tint.max(0)), int(0)), int(0))
    const light = seen.rgb
      .dot(vec3(0.3, 0.6, 0.1))
      .mul(GHOST_LIGHT)
      .add(seen.a.mul(GHOST_DARK))
    const ghost = vec4(GHOST_COLOUR.mul(light).add(seen.rgb.mul(GHOST_OWN)).min(seen.a), seen.a)
    const usual = seen.mul(select(tint.lessThan(0), vec4(float(1)), vec4(colour.rgb, 1)))
    return select(tint.lessThan(WHITE - 0.5), ghost, usual)
  }
  /**
   * Sharp at any size: blends only within one pixel of the screen at each edge of a texel.
   * The original's cards blended everywhere, but only in pictures that are not in their own
   * size.
   */
  const picture = Fn(([given, tint]: [Node<'float'>, Node<'float'>]) => {
    const blended = given.greaterThanEqual(BLENDED)
    const rest = select(blended, given.sub(BLENDED), given)
    const isTurned = rest.greaterThanEqual(TURNED)
    const kind = select(isTurned, rest.sub(TURNED), rest).toVar()
    const turned = smooth ? isTurned.or(kind.mod(2).lessThan(0.5)) : isTurned
    const seam = floor(uv.add(0.5))
    const size = fwidth(uv)
    const sharp = seam.add(uv.sub(seam).div(size.max(0.0001)).clamp(-0.5, 0.5)).sub(0.5)
    const original = select(blended, uv.sub(0.5), floor(uv.add(0.1)))
    const place = select(turned, uv.sub(0.5), exact ? original : sharp).toVar()
    const sum = blend(place, kind).toVar()
    const cut = outlined(sum)
    // The original leaves out pixels of blended pictures that are less than half covered, but not
    // of pictures with opacity
    const solid = kind.mod(2).lessThan(0.5).and(look.y.greaterThan(0.99))
    const gone = blended.and(solid).and(sum.a.lessThan(0.498))
    return tinted(select(turned, cut, sum), tint).mul(select(gone, 0, 1))
  })
  /**
   * The mean of all texels that a pixel covers, as much of each as it covers. Where texels are large
   * this is the sharp picture from above. Where they are small nothing gets lost between two pixels.
   */
  const resized = Fn(([kind, tint]: [Node<'float'>, Node<'float'>]) => {
    const size = fwidth(uv).max(0.0001).toVar()
    const low = max(uv.sub(size.div(2)), bounds!.xy).toVar()
    const high = min(uv.add(size.div(2)), bounds!.zw).toVar()
    const [first, last] = [ivec2(floor(low)).toVar(), ivec2(ceil(high)).toVar()]
    const sum = vec4(0).toVar()
    const add = (place: Node<'vec2'>) => {
      const part = min(high, place.add(1)).sub(max(low, place)).max(0)
      sum.addAssign(texel(place, kind).mul(part.x).mul(part.y))
    }
    // Large texels: a pixel covers two at most each way, and a loop is slow. What it does not cover counts nothing
    If(max(size.x, size.y).lessThanEqual(1), () => {
      const corner = floor(low).toVar()
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const)
        add(corner.add(vec2(x, y)))
    }).Else(() => {
      Loop({ start: first.y, end: last.y }, { start: first.x, end: last.x }, ({ i, j }) => {
        add(vec2(float(j), float(i)))
      })
    })
    sum.divAssign(size.x.mul(size.y))
    if (!smooth) return tinted(sum, tint)
    // Round outlines need texels that are not smaller than a pixel
    const round = outlined(blend(uv.sub(0.5), kind).toVar())
    const large = smoothstep(1.25, 0.75, max(size.x, size.y)).mul(
      select(kind.mod(2).lessThan(0.5), 1, 0)
    )
    return tinted(mix(sum, round, large), tint)
  })
  /**
   * `resized` of a finished picture. Where a pixel covers two texels one read is between them, so that the
   * card blends as much of each as the pixel covers.
   */
  const ready = (from: Finished) => (bounds ? readyInAnySize(from) : readyInOneSize(from))
  /** The same as `picture`: the card blends the texels on both sides of a seam. */
  const readyInOneSize = (from: Finished) =>
    Fn(() => {
      const seam = floor(uv.add(0.5))
      const place = seam.add(uv.sub(seam).div(fwidth(uv).max(0.0001)).clamp(-0.5, 0.5))
      const seen = texture(from.texture, place.div(STORE)).level(float(0))
      return tinted(seen, look.z).mul(look.y)
    })()
  const readyInAnySize = (from: Finished) =>
    Fn(() => {
      const size = fwidth(uv).max(0.0001).toVar()
      const low = max(uv.sub(size.div(2)), bounds!.xy).toVar()
      const high = min(uv.add(size.div(2)), bounds!.zw).toVar()
      const wide = high.sub(low).max(0).toVar()
      const sum = vec4(0).toVar()
      If(max(size.x, size.y).lessThanEqual(1), () => {
        const seam = floor(high).toVar()
        const second = high.sub(seam).div(wide.max(1e-6)).clamp(0, 1)
        const place = seam.sub(0.5).add(second).div(STORE)
        sum.assign(texture(from.texture, place).level(float(0)).mul(wide.x.mul(wide.y)))
      }).Else(() => {
        const [first, last] = [ivec2(floor(low)).toVar(), ivec2(ceil(high)).toVar()]
        Loop({ start: first.y, end: last.y }, { start: first.x, end: last.x }, ({ i, j }) => {
          const at = vec2(float(j), float(i))
          const part = min(high, at.add(1)).sub(max(low, at)).max(0)
          sum.addAssign(textureLoad(from.texture, ivec2(at), int(0)).mul(part.x).mul(part.y))
        })
      })
      return tinted(sum.div(size.x.mul(size.y)), look.z).mul(look.y)
    })()
  /**
   * The model tile of this entry. `isFace`: a face of a model in 2D-HD. What the pointer adds to it comes
   * after its light.
   */
  const tile = (isFace = false) => {
    const [number, light] = [floor(look.w.add(0.5)).sub(TILE_KIND), look.z]
    const isLit = light.lessThan(COLOUR - 0.5)
    const most = isFace ? light.min(FACE) : select(isLit.not(), light.min(FACE), light)
    const lit = litTile(banks, number, uv, most).toVar()
    const own = textureLoad(colours, ivec2(int(light.sub(COLOUR - 0.5).clamp(0, 255)), int(0)))
    const marked = select(
      light.lessThan(RED - 0.5),
      own.rgb,
      lit.rgb.mul(vec3(1, 32 / 255, 32 / 255))
    )
    const colour = isFace ? lit.rgb : select(isLit, lit.rgb, marked)
    // Not all cards give each pixel the same number to the last digit
    const opacity = isFace ? look.y.sub(dirtOf(look.y).mul(DIRTY)) : look.y
    return vec4(colour, 1).mul(
      select(opacity.greaterThan(isFace ? 0.001 : 0), lit.a.mul(opacity), 1)
    )
  }
  const strip = Fn(() => {
    const across = uv.x.mul(32).sub(0.5)
    const light = min(across, float(31).sub(across), 15)
      .mul(15 / 255)
      .toVar()
    return vec4(light, light, light.div(4).add(0.75), 1).mul(light).mul(look.y)
  })
  const insect = Fn(() => {
    const place = uv.sub(0.5).toVar()
    const corner = floor(place).toVar()
    const part = place.sub(corner).toVar()
    const at = (x: number, y: number) =>
      textureLoad(store, ivec2(corner.add(vec2(x, y))), int(0)).depth(int(EFFECTS)).y
    const seen = mix(mix(at(0, 0), at(1, 0), part.x), mix(at(0, 1), at(1, 1), part.x), part.y)
    return vec4(textureLoad(colours, ivec2(int(look.z), int(0)), int(0)).rgb, 1).mul(seen)
  })
  const seen = Fn(() => {
    if (people && finished) return shaded(ready(finished))
    const kind = floor(look.w.add(0.5)).toVar()
    // Branches, because `select` would work out all of them. The whole entry is of one kind
    const all = vec4(0).toVar()
    const stored = () => void all.assign((margin ? resized : picture)(kind, look.z).mul(look.y))
    const first = finished
      ? If(kind.lessThan(0), () => void all.assign(ready(finished))).ElseIf(
          kind.lessThan(TILE_KIND),
          stored
        )
      : If(kind.lessThan(TILE_KIND), stored)
    first
      .ElseIf(kind.lessThan(STRIP), () => void all.assign(tile()))
      .ElseIf(kind.equal(STRIP), () => void all.assign(strip()))
      .Else(() => void all.assign(insect()))
    return shaded(all)
  })
  /** The texel beside this one is empty: toward the sun, or above and a bit less. So one side always shines. */
  const atEdge = (hd: Hd) => {
    const mirrored = dFdx(uv.x).sign()
    const { x, y } = hd.toSide
    const kind = people ? float(FINISHED) : floor(look.w.add(0.5))
    const empty = (right: Node<'float'>, up: Node<'float'>) =>
      coverOf(banks, finished, kind, uv.add(vec2(right.mul(mirrored), up.negate()))).oneMinus()
    return max(
      empty(x.mul(1.3).round(), y.mul(1.3).round()),
      empty(select(x.lessThan(0), -1, 1), float(0)).mul(0.6)
    )
  }
  if (world && point && falls && card && upright && face) {
    const kind = people ? float(STANDS) : floor(falls.y.mul(100).add(0.5)).div(100)
    const which = floor(look.w.add(0.5))
    material.fragmentNode = world.hd[people ? 'person' : 'sorted'](kind, {
      side: Fn(() => shaded(tile(true)))(),
      seen: Fn(() => {
        if (people) return seen()
        const all = vec4(0).toVar()
        const others = If(kind.equal(DARK), () => {
          const near = max(uv.sub(0.5).mul(2).length().oneMinus(), 0)
          all.assign(vec4(0, 0, 0, min(near.mul(1.7), 1).mul(look.y)))
        }).ElseIf(which.equal(PLUME), () => {
          all.assign(world.hd.smoke.seen(uv, look.z, falls.z).mul(look.y))
        })
        others.Else(() => void all.assign(seen()))
        return all
      })(),
      point,
      dirt: dirtOf(look.y),
      light: card,
      sun: upright.x,
      high: upright.y,
      distance: falls.x,
      rim: () => atEdge(world.hd),
      turned: face,
      skin: () => world.hd.depth.skin(point, uv, look.w.sub(TILE_KIND)),
      // Pictures with opacity that do not shine are smoke
      pointed: look.z
        .sub(FACE)
        .clamp(0, FACE)
        .mul(GLOWS / FACE),
      isSmoke: kind.equal(LIES).and(look.w.lessThan(TILE_KIND)).and(look.w.mod(2).greaterThan(0.5)),
    })
  } else material.fragmentNode = seen()
  Object.assign(material, {
    side: DoubleSide,
    // Or Three.js draws all backs first, and then all fronts
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    toneMapped: false,
    fog: false,
  })
  return material
}

/** Colour and opacity of a model tile in some light. Number `TILES` is white. */
export function litTile(
  banks: Banks,
  number: Node<'float'>,
  place: Node<'vec2'>,
  light: Node<'float'>
): Node<'vec4'> {
  const layer = int(floor(number.add(0.5)))
  const texel = banks.tile(place, layer).toVar()
  const colour = select(layer.equal(TILES), vec3(1), texel.rgb)
  return vec4(
    colour.mul(shade(light)).add(glow(light)).min(1),
    select(layer.equal(TILES), 1, texel.a)
  )
}
