import { int, texture } from 'three/tsl'
import {
  DataArrayTexture,
  DataTexture,
  FloatType,
  LinearFilter,
  type Node,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
} from 'three/webgpu'
import type { Game } from '../../bridge/game.ts'
import type { RecordName, Records } from '../../bridge/names.ts'
import { eachRun, WHOLE } from '../../bridge/shared.ts'
import { late } from '../late.ts'
import type { Files, Looks } from '../parts.ts'
import { type Colours, needed } from './colours.ts'
import { crisp, Slope, withCopies } from './crisp.ts'
import { finer } from './relief.ts'
import { readPng } from './png.ts'
import { addTurns, type Turns } from './turns.ts'
import { STEP } from './view.ts'

/** Files with pictures. The number is also the layer of `Banks.store`. */
export const PEOPLE = 0
export const EFFECTS = 1
const PICTURES = ['data/hspr0-0.dat', 'data/hfx0-0.dat']
const ANIMATIONS = ['data/vstart-0.ani', 'data/vfra-0.ani', 'data/vele-0.ani']
/** Texels along each side of a store. */
export const STORE = 2048
/** The font of the group numbers. Its letters begin with the space. */
const [DIGITS, FIRST_LETTER] = ['data/f00t8-0.dat', 32]
const INSECT = 'data/d3d/insect.png'
/** Model tiles: 256 of 32 x 32, 8 in a row. */
const TILE = 32
export const TILES = 256
/** Where `Banks.read` has what the tiles are made of. */
const TILE_FILES = 5
/** A step of the table of light, `Banks.lights`. */
export const DIRECTION = Math.PI / 16
/** Texels in a row of the tables of points and triangles. */
export const ROW = 1024

/** Bits of a triangle, next to its tile. See `Models`. */
export const TRIBE_TILE = 0x100
export const NORMAL = 0x200
/** With empty or half transparent texels: leaves and fences. */
export const SOFT = 0x400
/** Glass. */
export const GLASS = 0x800
/** Never darker than its picture. */
export const BRIGHT = 0x1000
export const PLAIN = 0x2000
export const FROM_BELOW = 0x4000
/** The second half of a square: its corners are the 1st, 3rd and 4th. */
export const SECOND = 0x8000
/** Only its cut in an unfinished or damaged building is seen: the doorway of a Large Hut. */
export const HIDDEN = 0x10000
/** Steps of a model in a bucket, see STEP in view.ts. A few models have more changes. */
const MOST_STEPS = STEP.mark - STEP.model - 1
/**
 * Tiles of bright faces that burn: flames and embers. The others, such as the wings of a Totem Pole, only
 * never get dark in the original, so in 2D-HD they have the light of the world.
 */
export const BURNING = [92, 190] as const
/** Modes of faces: docs/original/drawing.md, chapter 6. */
export const MODES: Record<number, number> = {
  1: PLAIN,
  3: BRIGHT,
  4: BRIGHT | SOFT,
  7: SOFT,
  22: SOFT | GLASS,
  32: BRIGHT | SOFT,
}

/** Drawn directions between those of the original, once somebody wants them. */
const turnsFile = late(() => import('./turns/brave.json'))

/** Size of each picture of a file, and the place in the store of the part that is not empty. */
export interface Pictures {
  width: Uint16Array
  height: Uint16Array
  left: Uint16Array
  top: Uint16Array
  /** Where that part begins in the picture, its size, and its size in the store. */
  cutLeft: Uint16Array
  cutTop: Uint16Array
  cutWidth: Uint16Array
  cutHeight: Uint16Array
  storeWidth: Uint16Array
  storeHeight: Uint16Array
}

/** Animations of people. A frame is a chain of elements, each one picture. */
export interface Animations {
  /**
   * Where the frames of an animation and direction begin in `frames`, and whether they are
   * mirrored. Some people count on into the frames behind, in the original too.
   */
  start: Uint32Array
  mirrored: Uint16Array
  frames: Uint16Array
  /** Size and first element of each frame. */
  width: Uint8Array
  height: Uint8Array
  element: Uint16Array
  /** Picture of an element, -1 for none, its place, bits and the next element, 0 at the end. */
  picture: Int16Array
  x: Int16Array
  y: Int16Array
  bits: Uint16Array
  following: Uint16Array
}

/**
 * Models as triangles. Four texels each:
 *
 *     point, point, point      tile and bits
 *     u, v of the first point  u, v of the second
 *     u, v of the third        bias in buckets, its step and 256 * its stages
 *     light from the sun and 64 * light from below, one for each quarter turn
 *
 * With the bit NORMAL the light follows the present direction of the face. Then the last two
 * numbers are its second and third point: both halves of a square have the light of the first.
 *
 * In one bucket the first face of a model is on top. Among closed faces the order of drawing
 * sees to that, and among soft ones the sorted list. Between both it is the step: it counts up
 * at each change from one to the other.
 */
export interface Models {
  triangles: Float32Array
  /** x, y (up), z and nothing. */
  points: Float32Array
  /** First triangle and point, and how many, of each model. */
  first: Uint32Array
  count: Uint32Array
  /** Behind these come triangles that nobody sees. The pointer finds them. */
  unseen: Uint32Array
  firstPoint: Uint32Array
  pointCount: Uint32Array
  scale: Float32Array
  flags: Uint16Array
}

/** Addresses of the fields of a record. For loops that read many of them. */
export function offsets<Name extends RecordName>(game: Game, record: Name) {
  const { fields } = game.engine.description.records[record]!
  return Object.fromEntries(fields.map(([at, , name]) => [name, at])) as Record<
    Exclude<keyof Records[Name], 'address'>,
    number
  >
}

/** Pictures, animations, tiles and models of the original, ready for the graphics card. */
export class Banks {
  pictures: Pictures[] = []
  /** The picture of an insect, in the store with the effects. Only its opacity counts. */
  readonly insect = { left: STORE - 15, top: STORE - 15, size: 14 }
  animations!: Animations
  /** Where the animations in more directions are, once `readTurns` has added them. */
  turns: Turns | undefined
  /** The digits as lines: x, y and length of each. They have one colour. */
  digits: number[][] = []
  models!: Models

  /** One layer per file, two bytes per texel: the original's byte, and covered or not. */
  readonly store = new DataArrayTexture(
    new Uint8Array(STORE * STORE * 2 * PICTURES.length),
    STORE,
    STORE,
    PICTURES.length
  )
  /**
   * Two ways to read a byte. Upper row: number in the palette. Lower row: 16 colours, with
   * opacity in the low half.
   */
  readonly colours = new DataTexture(new Uint8Array(256 * 2 * 4), 256, 2)
  /** Colour and opacity of the model tiles, one behind the other. */
  readonly texels = new Uint8Array(TILES * TILE * TILE * 4)
  /** The same for the card, as the player wants them. `scale` 1 is the original's size. */
  tiles = { texture: tileTexture(this.texels), scale: 1, pixels: false }
  /** Which tile is shown for a tile now: flames move. */
  readonly shownTiles = new DataTexture(new Float32Array(TILES), TILES, 1, RedFormat, FloatType)
  /** Light of a face by its direction: 32 steps around, 32 up and down. From the sun, from below. */
  readonly lights = new DataTexture(new Float32Array(32 * 32 * 2), 32, 32, RGFormat, FloatType)
  readonly triangles = emptyTable()
  readonly points = emptyTable()

  private withInsect = false
  /** The pictures and animations of people that were read last are the original's. */
  private hasOwnPeople = true
  private moving: Records['tile_animation'][] = []
  /** `AL` of the landscape: colour, opacity, background give a palette number. */
  private mixed!: Uint8Array
  private readonly game: Game
  private readonly files: Files
  private readonly landscape: Colours
  readonly exact: boolean
  /** The files that were read last. A mod can give new ones. */
  private read: (Uint8Array | undefined)[] = []
  /** Tiles of mods by their numbers. */
  private readonly own: ReadonlyMap<number, Uint8ClampedArray>

  /** Exact pictures have the original's small copies of large pictures. */
  constructor(
    game: Game,
    files: Files,
    landscape: Colours,
    exact = false,
    own: Banks['own'] = new Map<number, Uint8ClampedArray>()
  ) {
    this.own = own
    this.game = game
    this.files = files
    this.landscape = landscape
    this.exact = exact
    this.store.format = RGFormat
  }

  /** Read what the mission in memory needs. The textures stay the same, so the shaders do too. */
  load(): void {
    const { pictures, game } = this
    // Both together: `addTurns` puts something behind each
    if (this.changed(0, ...PICTURES, ...ANIMATIONS)) {
      const texels = this.store.image.data as Uint8Array
      texels.fill(0)
      this.withInsect = false
      this.turns = undefined
      this.hasOwnPeople = ![PICTURES[PEOPLE]!, ...ANIMATIONS].some(path =>
        this.files.isChanged?.(path)
      )
      PICTURES.forEach((path, layer) => {
        const place = texels.subarray(layer * STORE * STORE * 2, (layer + 1) * STORE * STORE * 2)
        pictures[layer] = unpackPictures(needed(this.files, path), place, this.exact)
      })
      const [starts, frames, elements] = ANIMATIONS.map(path => needed(this.files, path))
      this.animations = readAnimations(starts!, frames!, elements!)
    }
    this.digits = Array.from({ length: 10 }, (_, i) => readLines(needed(this.files, DIGITS), i))
    this.mixed = this.landscape.file('al0')
    this.readColours(this.landscape.palette)
    this.readTiles(this.landscape.file('bl320'))
    const [sun, below] = [
      game.engine.address('sun_light_table'),
      game.engine.address('under_light_table'),
    ]
    const lights = this.lights.image.data as Float32Array
    for (let i = 0; i < 32 * 32; i++) {
      lights[2 * i] = game.engine.bytes[sun + i]!
      lights[2 * i + 1] = game.engine.bytes[below + i]!
    }
    this.lights.needsUpdate = true
    this.models = readModels(game)
    fill(this.triangles, this.models.triangles)
    fill(this.points, this.models.points)
    this.moving = game.list('tile_animations', 'tile_animation')
    const shown = this.shownTiles.image.data as Float32Array
    for (let tile = 0; tile < TILES; tile++) shown[tile] = tile
    this.shownTiles.needsUpdate = true
    this.moveTiles()
  }

  /** The one picture that takes a moment to unpack. After `load`. */
  async loadInsect(): Promise<void> {
    const { insect, store } = this
    // Its place in the store is empty after new pictures
    if (this.withInsect) return
    const { width, data } = await readPng(needed(this.files, INSECT))
    const texels = store.image.data as Uint8Array
    // The first row and column once more, because its texels are blended with those beside them
    for (let y = -1; y < insect.size; y++) {
      for (let x = -1; x < insect.size; x++) {
        const at = ((EFFECTS * STORE + insect.top + y) * STORE + insect.left + x) * 2
        texels[at + 1] = data[4 * (Math.max(y, 0) * width + Math.max(x, 0)) + 3]!
      }
    }
    store.needsUpdate = true
    this.withInsect = true
  }

  /**
   * Adds people in more directions, after `load`. True if they are new: then the numbers of pictures are
   * too. People of a mod look different, so they keep their 8.
   */
  async readTurns(): Promise<boolean> {
    if (this.turns || !this.hasOwnPeople) return false
    addTurns((await turnsFile()).default, this)
    return true
  }

  /** Flames and the like: the engine counts, once per tick. */
  moveTiles(): void {
    const shown = this.shownTiles.image.data as Float32Array
    for (const moving of this.moving) {
      if (moving.flags & 1) break
      if (moving.frame_count <= 0) continue
      const now = this.game.engine.bytes[moving.frames + moving.counter]!
      if (shown[moving.tile] === now) continue
      shown[moving.tile] = now
      this.shownTiles.needsUpdate = true
    }
  }

  /**
   * Light of a face, from the sun or from below. `edges` are the ways from its first corner to the
   * second and the third. The original has it for 32 directions around and 32 up and down.
   */
  lightOf(edges: Float64Array, below: boolean): number {
    const x = edges[1]! * edges[5]! - edges[2]! * edges[4]!
    const y = edges[2]! * edges[3]! - edges[0]! * edges[5]!
    const z = edges[0]! * edges[4]! - edges[1]! * edges[3]!
    const around = Math.round(Math.atan2(z, x) / DIRECTION) & 31
    // Its sum of squares does not fit into 32 bits for large faces
    const flat = Math.sqrt((Math.round(x) ** 2 + Math.round(z) ** 2) % 2 ** 32)
    const up = Math.round(Math.atan2(y, flat) / DIRECTION) & 31
    return (this.lights.image.data as Float32Array)[2 * (32 * up + around) + (below ? 1 : 0)]! | 0
  }

  /** Palette number of the tint that an object's `palette` from -2 to 15 means. */
  tint(value: number): number {
    return this.mix(((value === 15 ? 0 : value) + 2) << 4, 0x82)
  }

  /** Palette number of one of the 16 colours at full opacity. The colour is in the high half. */
  mix(byte: number, background = 0): number {
    // The original replaces the last colour by the first of the palette (004bdb50)
    return byte >> 4 === 15 ? 0 : this.mixed[(byte | 15) * 256 + background]!
  }

  private readColours(palette: Uint8Array): void {
    const out = this.colours.image.data as Uint8Array
    for (let byte = 0; byte < 256; byte++) {
      out.set(palette.subarray(byte * 4, byte * 4 + 3), byte * 4)
      out[byte * 4 + 3] = 255
      const mixed = this.mix(byte) * 4
      out.set(palette.subarray(mixed, mixed + 3), 1024 + byte * 4)
      out[1024 + byte * 4 + 3] = (byte & 15) * 17
    }
    this.colours.needsUpdate = true
  }

  /** Colours of the model tiles. Empty texels next to seen ones get their colour, or edges are dark. */
  private readTiles(content: Uint8Array): void {
    const { engine } = this.game
    const alpha = engine.address('tile_is_alpha')
    // Whole pixels: opacity is in the highest byte
    const colours = new Uint32Array((this.colours.image.data as Uint8Array).buffer)
    const out = new Uint32Array(this.texels.buffer).fill(0)
    const filled = new Uint8Array(TILE * TILE)
    for (let tile = 0; tile < TILES; tile++) {
      const row = engine.data.getUint32(alpha + 4 * tile, true) ? 256 : 0
      const from = (tile >> 3) * TILE * 256 + (tile & 7) * TILE
      const start = tile * TILE * TILE
      for (let i = 0; i < TILE * TILE; i++) {
        const byte = content[from + (i >> 5) * 256 + (i & 31)]!
        filled[i] = (row ? byte & 15 : byte) ? 1 : 0
        if (filled[i]) out[start + i] = colours[row + byte]!
      }
      for (let i = 0; i < TILE * TILE; i++) {
        const near = filled[i] ? -1 : neighbour(filled, i)
        if (near >= 0) out[start + i] = out[start + near]! & 0xffffff
      }
    }
    for (const [tile, pixels] of this.own) this.texels.set(pixels, tile * TILE * TILE * 4)
    if (this.tiles.scale === 1) this.tiles.texture.needsUpdate = true
  }

  /** The tiles of mods have changed. `restyle` has to follow. */
  repaint(): void {
    this.readTiles(this.landscape.file('bl320'))
    this.read.length = TILE_FILES
  }

  /**
   * Makes the tiles for the card as the player wants them. True if they are another texture now: then
   * all shaders with tiles are old. Finer ones take a while the first time in a landscape.
   */
  async restyle({ models, modelPixels: pixels }: Looks): Promise<boolean> {
    const { texels, landscape, tiles } = this
    // Clean squares half as wide, or four times as much for smooth ones
    let times = models === 'high' ? 0 : pixels ? 1 : 2
    const isSame = () => 2 ** times === tiles.scale && pixels === tiles.pixels
    const names = ['bl320', 'pal0', 'al0', 'disp0'].map(landscape.pathOf)
    // Always asked, because it remembers them
    if (!this.changed(TILE_FILES, ...names) && isSame()) return false
    let content = texels
    if (times) {
      const { buffer, byteOffset, length } = landscape.file('disp0')
      const detail = pixels ? undefined : new Int8Array(buffer, byteOffset, length)
      try {
        content = (await finer({ tiles: [texels, TILE, times, detail, this.even()] })).tiles!
      } catch (error) {
        times = 0
        this.game.complain(error, 'models')
      }
    }
    const [scale, same] = [2 ** times, isSame()]
    if (same) tiles.texture.image.data = content
    else {
      tiles.texture.dispose()
      const made = tileTexture(content, TILE * scale)
      this.tiles = { texture: times || pixels ? withCopies(made) : made, scale, pixels }
    }
    this.tiles.texture.needsUpdate = true
    return !same
  }

  /** Tiles without a grain, one number each: light, smoke and flames. In a flame it would jump. */
  private even(): Uint8Array {
    const { engine } = this.game
    const alpha = engine.address('tile_is_alpha')
    const even = Uint8Array.from({ length: TILES }, (_, tile) =>
      engine.data.getUint32(alpha + 4 * tile, true)
    )
    for (const { flags, frames, frame_count: count } of this.moving) {
      if (flags & 1) break
      for (let i = 0; i < count; i++) even[engine.bytes[frames + i]!] = 1
    }
    return even
  }

  /** Reads a tile. `place` is 0 to 1 across it. The original leaves out half a texel at each edge. */
  tile(place: Node<'vec2'>, number: Node<'int'>): Node<'vec4'> {
    const { texture: tiles, scale, pixels } = this.tiles
    const inside = place.mul((TILE - 1) / TILE).add(0.5 / TILE)
    if (scale === 1 && !pixels) return texture(tiles, inside).depth(number).level(int(0))
    const size = TILE * scale
    const slope = new Slope(inside)
    // The first of the finer texels stands where the original's stood
    const texel = inside.mul(size).sub((scale - 1) / 2)
    return texture(tiles, (pixels ? crisp(texel) : texel).div(size))
      .depth(number)
      .grad(slope.across, slope.down)
  }

  private changed(from: number, ...paths: string[]): boolean {
    const now = paths.map(path => this.files.read(path))
    const same = now.every((content, i) => content && content === this.read[from + i])
    this.read.splice(from, now.length, ...now)
    return !same
  }
}

function tileTexture(texels: Uint8Array<ArrayBuffer>, side = TILE): DataArrayTexture {
  const made = new DataArrayTexture(texels, side, side, TILES)
  made.magFilter = made.minFilter = LinearFilter
  made.wrapS = made.wrapT = RepeatWrapping
  return made
}

/** Around a texel, in the original's order. */
const AROUND = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const

function neighbour(filled: Uint8Array, at: number): number {
  for (const [x, y] of AROUND) {
    const [column, row] = [(at & 31) + x, (at >> 5) + y]
    if (column < 0 || row < 0 || column >= TILE || row >= TILE) continue
    if (filled[row * TILE + column]) return row * TILE + column
  }
  return -1
}

const view = (content: Uint8Array) =>
  new DataView(content.buffer, content.byteOffset, content.byteLength)

/** A table for `textureLoad`, four numbers per texel. */
const emptyTable = () => new DataTexture(new Float32Array(ROW * 4), ROW, 1, RGBAFormat, FloatType)

/** Puts other numbers into a table. With other rows it is made anew on the card. */
function fill(table: DataTexture, numbers: Float32Array): void {
  const height = numbers.length / 4 / ROW
  if (table.image.height !== height) table.dispose()
  table.image = { data: numbers as Float32Array<ArrayBuffer>, width: ROW, height }
  table.needsUpdate = true
}

/** The original shrinks the parts of pictures that are larger than this. */
const LARGE = 64

/**
 * Packs the pictures of a file side by side, the high ones first, without their empty margins. A
 * free texel lies between them. `small`: large ones shrink like in the original (00476cb0).
 */
export function unpackPictures(content: Uint8Array, out: Uint8Array, small = false): Pictures {
  const data = view(content)
  const count = data.getUint32(4, true)
  const column = () => new Uint16Array(count)
  const pictures: Pictures = {
    width: column(),
    height: column(),
    left: column(),
    top: column(),
    cutLeft: column(),
    cutTop: column(),
    cutWidth: column(),
    cutHeight: column(),
    storeWidth: column(),
    storeHeight: column(),
  }
  const { width, height, left, top, storeWidth, storeHeight } = pictures
  const shrunk = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    width[i] = data.getUint16(8 + 8 * i, true)
    height[i] = data.getUint16(10 + 8 * i, true)
    cut(data, data.getUint32(12 + 8 * i, true), i, pictures)
    storeWidth[i] = pictures.cutWidth[i]!
    storeHeight[i] = pictures.cutHeight[i]!
    const most = small ? LARGE : Infinity
    for (; Math.max(storeWidth[i]!, storeHeight[i]!) > most; shrunk[i]!++) {
      storeWidth[i] = (storeWidth[i]! + 1) >> 1
      storeHeight[i] = (storeHeight[i]! + 1) >> 1
    }
  }
  const order = Uint16Array.from({ length: count }, (_, i) => i)
  order.sort((a, b) => storeHeight[b]! - storeHeight[a]! || a - b)
  let [x, y, shelf] = [1, 1, 0]
  for (const i of order) {
    if (x + storeWidth[i]! + 1 > STORE) {
      ;[x, y, shelf] = [1, y + shelf, 0]
    }
    shelf = Math.max(shelf, storeHeight[i]! + 1)
    if (y + shelf > STORE - 16) throw new Error('Too many pictures for the store')
    left[i] = x
    top[i] = y
    unpack(data, data.getUint32(12 + 8 * i, true), i, pictures, shrunk[i]!, out)
    x += storeWidth[i]! + 1
  }
  return pictures
}

/** Finds the part of picture `i` that is not empty. */
function cut(data: DataView, at: number, i: number, pictures: Pictures): void {
  const { height, cutLeft, cutTop, cutWidth, cutHeight } = pictures
  let [first, last, top, bottom] = [Infinity, 0, Infinity, 0]
  eachRun(data, at, height[i]!, (row, x, length) => {
    first = Math.min(first, x)
    last = Math.max(last, x + length)
    top = Math.min(top, row)
    bottom = row + 1
  })
  if (!last) return
  cutLeft[i] = first
  cutTop[i] = top
  cutWidth[i] = last - first
  cutHeight[i] = bottom - top
}

/**
 * Copies the part that is not empty. With `shrunk` only every 2nd, 4th ... row, and of each run
 * the first texel and every 2nd, 4th ... after it.
 */
function unpack(
  data: DataView,
  at: number,
  number: number,
  pictures: Pictures,
  shrunk: number,
  out: Uint8Array
): void {
  const { height, left, top, cutLeft, cutTop } = pictures
  const step = 1 << shrunk
  eachRun(data, at, height[number]!, (row, x, length, from) => {
    if (row & (step - 1)) return
    const line = (top[number]! + ((row - cutTop[number]!) >> shrunk)) * STORE + left[number]!
    for (let i = 0; i < length; i += step) {
      const to = 2 * (line + ((x - cutLeft[number]! + i) >> shrunk))
      out[to] = data.getUint8(from + i)
      out[to + 1] = 255
    }
  })
}

/** The lines of a digit. */
function readLines(content: Uint8Array, digit: number): number[] {
  const data = view(content)
  const entry = 8 + 8 * (48 - FIRST_LETTER + digit)
  const lines: number[] = []
  const rows = data.getUint16(entry + 2, true)
  eachRun(data, data.getUint32(entry + 4, true), rows, (y, x, length) => lines.push(x, y, length))
  return lines
}

function readAnimations(starts: Uint8Array, frames: Uint8Array, elements: Uint8Array): Animations {
  const column = (content: Uint8Array, size: number, at: number) => {
    const data = view(content)
    return Uint16Array.from({ length: content.length / size }, (_, i) =>
      data.getUint16(i * size + at, true)
    )
  }
  // The file chains the frames of each animation in a ring (0042c320)
  const first = column(starts, 4, 0)
  const next = column(frames, 8, 6)
  const all: number[] = []
  const known: number[] = []
  const start = Uint32Array.from(first, (frame, i) => {
    const same = first.indexOf(frame)
    if (same < i) return known[same]!
    known[i] = all.length
    for (let one = frame; one; one = next[one] === frame ? 0 : next[one]!) all.push(one)
    return known[i]!
  })
  return {
    start,
    mirrored: column(starts, 4, 2),
    frames: Uint16Array.from(all),
    element: column(frames, 8, 0),
    width: Uint8Array.from(column(frames, 8, 2)),
    height: Uint8Array.from(column(frames, 8, 2), size => size >> 8),
    // The file counts six bytes per picture, from 1
    picture: Int16Array.from(column(elements, 10, 0), place => place / 6 - 1),
    x: Int16Array.from(column(elements, 10, 2)),
    y: Int16Array.from(column(elements, 10, 4)),
    bits: column(elements, 10, 6),
    following: column(elements, 10, 8),
  }
}

/** Numbers for whole rows of a table. */
const rows = (texels: number) => new Float32Array(Math.ceil(texels / ROW) * ROW * 4)

/** All models of the bank in memory. The engine loads them with the mission. */
function readModels(game: Game): Models {
  const { engine, globals } = game
  const { data, bytes } = engine
  const [model, face] = [offsets(game, 'model'), offsets(game, 'facs0_struct')]
  const [modelSize, faceSize] = [game.sizeOf('model'), game.sizeOf('facs0_struct')]
  const [sun, below, tribes] = (
    ['sun_light_table', 'under_light_table', 'tile_has_tribe_versions'] as const
  ).map(name => engine.address(name)) as [number, number, number]
  const start = globals.models
  const total = Math.floor((globals.obj_mem_end - start) / modelSize)
  const u16 = (at: number) => data.getUint16(at, true)

  const column = () => new Uint32Array(total)
  const [first, count, unseen] = [column(), column(), column()]
  const [firstPoint, pointCount] = [column(), column()]
  const scale = new Float32Array(total)
  const flags = new Uint16Array(total)
  let [triangles, points] = [0, 0]
  for (let i = 0; i < total; i++) {
    const at = start + i * modelSize
    triangles += 2 * u16(at + model.facs_num)
    firstPoint[i] = points
    points += pointCount[i] = u16(at + model.pnts_num)
    scale[i] = data.getUint32(at + model.scale, true) / 256
    flags[i] = u16(at + model.flags)
  }
  const out = rows(4 * triangles)
  const places = rows(points)

  let next = 0
  for (let i = 0; i < total; i++) {
    const at = start + i * modelSize
    first[i] = next
    let [step, soft] = [-1, -1]
    const from = data.getUint32(at + model.pnts0_ptr, true)
    for (let p = 0; p < pointCount[i]!; p++) {
      for (let axis = 0; axis < 3; axis++) {
        places[(firstPoint[i]! + p) * 4 + axis] = data.getInt16(from + 6 * p + 2 * axis, true)
      }
    }
    const faces = data.getUint32(at + model.facs0_ptr, true)
    const all = u16(at + model.facs_num)
    for (let f = 0; f < 2 * all; f++) {
      const it = faces + (f % all) * faceSize
      const mode = bytes[it + face.mode]!
      if (f === all) count[i] = next - first[i]!
      const stages = bytes[it + face.stages]!
      // First what can be seen, then the rest
      if (Boolean(mode || stages >> 4) !== f < all) continue
      const tile = u16(it + face.tile) & 255
      const bits =
        tile +
        (mode ? (MODES[mode] ?? 0) : SOFT | HIDDEN) +
        (bytes[tribes + tile]! & 1 ? TRIBE_TILE : 0) +
        (u16(it + face.flags) & 1 ? NORMAL : 0) +
        (stages & 1 || flags[i]! & 2 ? FROM_BELOW : 0)
      if (mode && soft !== (bits & SOFT)) {
        step++
        soft = bits & SOFT
      }
      const corner = (k: number) => data.getInt16(it + face.point_1 + 2 * k, true)
      const uv = (k: number) => [
        data.getInt32(it + face.point_1_u + 8 * k, true) / WHOLE,
        data.getInt32(it + face.point_1_u + 8 * k + 4, true) / WHOLE,
      ]
      const bias = data.getInt8(at + model.depth_bias) + data.getInt8(it + face.depth_bias)
      const light = [0, 1, 2, 3].map(quarter => {
        const normal = u16(it + face.light_index_by_quarter + 2 * quarter) & 1023
        return bytes[sun + normal]! + 64 * bytes[below + normal]!
      })
      if (bits & NORMAL) light.splice(2, 2, corner(1), corner(2))
      for (let second = 1; second < bytes[it + face.num_points]! - 1; second++) {
        const [b, c] = [second, second + 1]
        // prettier-ignore
        out.set([
          corner(0), corner(b), corner(c), bits + (second > 1 ? SECOND : 0),
          ...uv(0), ...uv(b),
          ...uv(c), bias, Math.min(Math.max(step, 0), MOST_STEPS) + 256 * stages,
          ...light,
        ], next * 16)
        next++
      }
    }
    unseen[i] = next - first[i]! - count[i]!
  }
  return {
    triangles: out,
    points: places,
    first,
    count,
    unseen,
    firstPoint,
    pointCount,
    scale,
    flags,
  }
}
