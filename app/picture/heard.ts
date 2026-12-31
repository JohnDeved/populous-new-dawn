/**
 * What the original's picture shows of the world, for the sound: its triangles of land by kind, and
 * whether trees, shields and weak people are in it. Counted from the game's memory, with the
 * original's numbers for 640 x 480 (0046cb90, 0046d070, 0046e930, 004673b0). So a wide window sounds
 * the same.
 */
import { type Game, MOST_OBJECTS as IDS } from '../../bridge/game.ts'
import type { Files, Heard } from '../parts.ts'
import { offsets } from './banks.ts'

/** Cells along each side of the map. The original looks at 220 rows and columns around the camera. */
const [MAP, SPAN] = [128, 220]
/** From the first of them to the camera's cell. */
const HALF = 110
/** Bytes of a cell, and where its parts are. */
const [CELL, FIRST_OBJECT, HEIGHT, CATEGORY] = [16, 6, 4, 12]
/** Bits of a cell's flags. */
const [CROSSED, SEEN, FOOTPRINT, MARKED] = [1, 8, 0x200, 0x100000]
/** Bytes of a terrain category; bits of its first and of its last byte. */
const CATEGORY_SIZE = 14
const [ALL_LAND, ALL_SEA, COAST, CORNER_IS_LAND] = [1, 2, 0x3c, 0x80]
/** Bit of `level_flags`: what nobody has seen is dark. */
const FOG = 4
/** Land up to this height is low. */
const LOWEST = 0x200
const EYE = 6500
/** What stands on ground under a building counts as farther away. */
const FOOTPRINT_DEPTH = 0x100
const [LAST_BUCKET, NEAR] = [3584, 0x7000]
/** How much nearer than their places people are painted. */
const PERSON_DEPTH = -300
/** Kinds of triangles. */
const [SEA, LOW_LAND, HIGH_LAND] = [0, 1, 2]
/** `draw_type.kind`, bytes of a draw type, and bits of `object.render_flags` and `flags3`. */
const [MODEL, PERSON, DRAW_TYPE] = [3, 10, 11]
const [HIDDEN, ENLARGED] = [0x10, 0x40]
const [OWN_DEPTH, IS_WEAK, SHIELDED] = [0x400, 0x1000, 0x8000]
/** Scenery: models 1 to 6 are trees. */
const [SCENERY, LAST_TREE] = [5, 6]
/** The listener is behind the camera, and hears this far (0048b2c0). */
const [BEHIND, RANGE] = [4096, 0x9000000]
const [X, Y, DEPTH] = [0, 1, 2]

/** What it depends on besides the turn. */
const CAMERA = ['camera_x', 'camera_y', 'camera_angle', 'camera_scale', 'camera_pitch'] as const

/** Corners of a row of cells, as the camera sees them. */
class Row {
  readonly x = new Float64Array(SPAN + 1)
  readonly y = new Float64Array(SPAN + 1)
  readonly depth = new Int32Array(SPAN + 1)
  readonly footprint = new Uint8Array(SPAN + 1)
}

export class Look implements Heard {
  all = 0
  sea = 0
  low = 0
  high = 0
  trees = false
  shield = false
  /** The first one is painted first. */
  readonly weak: number[] = []
  private readonly weakBuckets: number[] = []
  private readonly game: Game
  private readonly files: Files
  private readonly at
  /** The last look at which a person was in view, by id. */
  private readonly seen = new Uint32Array(IDS)
  private looks = 0
  private above = new Row()
  private below = new Row()
  /** Bucket of each triangle, and its kind. */
  private readonly buckets = new Uint16Array(2 * SPAN * SPAN)
  private readonly kinds = new Uint8Array(2 * SPAN * SPAN)
  private count = 0
  /** Of a point on the screen: x, y and depth. An object would leave a number behind for each point. */
  private readonly found = new Float64Array(3)
  private readonly view = { x: 0, y: 0, width: 0, height: 0, middle: 0, level: 0 }
  private readonly listener = { x: 0, y: 0 }
  /** For all cells of a look: where they and their categories lie, the waves now, and the fog. */
  private cells = 0
  private readonly categories: number
  private readonly preset: number
  /** Memory for a place that the engine works out, borrowed for a look. */
  private place = 0
  private waves: Uint8Array = new Uint8Array()
  private turn = 0
  private fog = false
  /** The camera's rotation, 1 is 16384, and how far the view enlarges and bends. */
  private readonly matrix = new Int32Array(9)
  private scale = 0
  private curvature = 0

  constructor(game: Game, files: Files) {
    this.game = game
    this.files = files
    this.at = offsets(game, 'object')
    this.categories = game.engine.address('terrain_categories')
    this.preset = game.engine.address('current_view')
  }

  sees(id: number): boolean {
    return this.seen[id] === this.looks
  }

  look(): void {
    if (this.hasChanged()) this.game.engine.borrow(6, this.lookWith)
  }

  /** The camera of the last look, then the turn and the width of the view. */
  private readonly last = new Int32Array(CAMERA.length + 2)

  private hasChanged(): boolean {
    const { last } = this
    const { state, player } = this.game
    // It becomes wider without the control panel, for example when the menu opens. No turn runs then
    const { view_width: width } = this.game.view('view_settings', this.preset)
    const [turnAt, widthAt] = [CAMERA.length, CAMERA.length + 1]
    let changed = last[turnAt] !== state.turn || last[widthAt] !== width
    last[turnAt] = state.turn
    last[widthAt] = width
    for (let i = 0; i < CAMERA.length; i++) {
      const now = player[CAMERA[i]!]
      if (last[i] !== now) changed = true
      last[i] = now
    }
    return changed
  }

  private readonly lookWith = (place: number): void => {
    this.place = place
    const { game, view } = this
    const { data } = game.engine
    const { globals, state, player: tribe } = game
    // The original's picture begins with it: size of the view, and which cells are in it
    game.engine.call('set_land_view', this.preset)
    this.cells = state.cells
    this.turn = (state.turn & 255) * 257
    this.waves = this.files.read('data/watdisp.dat')!
    this.fog = (globals.level_flags & FOG) !== 0
    for (let i = 0; i < 9; i++) this.matrix[i] = data.getInt32(tribe.address + 4 * i, true)
    this.scale = tribe.camera_scale
    this.curvature = globals.scaling_correction
    view.x = tribe.camera_x
    view.y = tribe.camera_y
    view.width = globals.screen_width_2
    view.height = globals.screen_height_2
    view.middle = globals.screen_width_2_half
    view.level = globals.screen_height_2_half
    const angle = (tribe.camera_angle * Math.PI) / 1024
    this.listener.x = view.x - BEHIND * Math.sin(angle)
    this.listener.y = view.y - BEHIND * Math.cos(angle)
    this.looks++
    this.count = 0
    this.trees = this.shield = false
    this.weak.length = this.weakBuckets.length = 0

    // First and last cell of each row in view
    let bounds = game.engine.address('mesh_render_bounds_related_array') + 4
    let row = 0
    while (row < SPAN && data.getInt16(bounds, true) >= data.getInt16(bounds + 2, true)) {
      row++
      bounds += 4
    }
    let first = data.getInt16(bounds, true)
    let last = data.getInt16(bounds + 2, true)
    this.project(row, first, last)
    for (; row < SPAN && first < last; row++) {
      bounds += 4
      const nextFirst = data.getInt16(bounds, true)
      const nextLast = data.getInt16(bounds + 2, true)
      const more = nextFirst < nextLast
      const { above } = this
      this.above = this.below
      this.below = above
      this.project(
        row + 1,
        more ? Math.min(first, nextFirst) : first,
        more ? Math.max(last, nextLast) : last
      )
      for (let column = first; column < last; column++) this.cell(column, row)
      first = nextFirst
      last = nextLast
    }
    this.sum()
  }

  /** Puts the corners of a row into `below`. */
  private project(row: number, first: number, last: number): void {
    const { below, view, found } = this
    const { data } = this.game.engine
    const z = (row - HALF) * 256 - ((view.y & 0x1fe) >> 1)
    for (let column = first; column <= last; column++) {
      const x = (column - HALF) * 256 - ((view.x & 0x1fe) >> 1)
      const cell = this.address(column, row)
      this.locate(x, z, this.height(cell))
      below.x[column] = found[X]
      below.y[column] = found[Y]
      below.depth[column] = found[DEPTH]
      const flags = data.getUint32(cell, true)
      below.footprint[column] = flags & FOOTPRINT && !(flags & MARKED) ? 1 : 0
    }
  }

  /** Puts a point on the screen, into `found` (0046de00). `x` and `z` are half its way from the camera. */
  private locate(x: number, z: number, height: number): void {
    const { found, view, matrix, scale, curvature } = this
    const across = (z * matrix[2]! + x * matrix[0]!) >> 14
    const depth = (z * matrix[8]! + height * matrix[7]! + x * matrix[6]!) >> 14
    const bend = Math.floor(((across * across + depth * depth) * 4 * curvature) / 2 ** 32)
    const up = ((z * matrix[5]! + height * matrix[4]! + x * matrix[3]!) >> 14) - bend
    found[DEPTH] = depth
    if (depth + EYE < 1) {
      found[X] = view.middle - 16 * (view.width >> 1)
      found[Y] = 17 * view.level
      return
    }
    const inverse = Math.trunc(2 ** 27 / (depth + EYE))
    found[X] =
      view.middle + Math.floor((Math.floor((scale * across) / 4096) * inverse) / 65536) / 16
    found[Y] = view.level - Math.floor((Math.floor((scale * up) / 4096) * inverse) / 65536) / 16
  }

  /** Two triangles and the objects of a cell. */
  private cell(column: number, row: number): void {
    const { above, below, fog } = this
    const { bytes, data } = this.game.engine
    const cell = this.address(column, row)
    const flags = data.getUint32(cell, true)
    if (!fog || flags & SEEN) this.objects(cell)
    const kind =
      !fog && bytes[this.category(cell)]! & ALL_SEA
        ? SEA
        : data.getInt16(cell + HEIGHT, true) <= LOWEST
          ? LOW_LAND
          : HIGH_LAND
    if (flags & CROSSED) {
      this.triangle(above, column + 1, above, column, below, column, kind)
      this.triangle(below, column, below, column + 1, above, column + 1, kind)
    } else {
      this.triangle(above, column, below, column, below, column + 1, kind)
      this.triangle(below, column + 1, above, column + 1, above, column, kind)
    }
  }

  /** Notes a triangle if it faces the camera and is not beside or below the view (0046d970). */
  private triangle(a: Row, i: number, b: Row, j: number, c: Row, k: number, kind: number): void {
    if (this.outside(a, i) & this.outside(b, j) & this.outside(c, k)) return
    const area =
      (c.y[k]! - b.y[j]!) * (b.x[j]! - a.x[i]!) - (c.x[k]! - b.x[j]!) * (b.y[j]! - a.y[i]!)
    if (area <= 0) return
    let depth = ((a.depth[i]! + b.depth[j]! + c.depth[k]! + 0x15000) * 0x55) >> 8
    if (a.footprint[i]! | b.footprint[j]! | c.footprint[k]!) depth += FOOTPRINT_DEPTH
    this.kinds[this.count] = kind
    this.buckets[this.count++] = Math.min(Math.max(depth >> 4, 0), LAST_BUCKET)
  }

  private outside({ x, y }: Row, i: number): number {
    const { width, height } = this.view
    return (x[i]! < 0 ? 2 : x[i]! >= width ? 4 : 0) | (y[i]! >= height ? 16 : 0)
  }

  private sum(): void {
    const { buckets, kinds, count } = this
    let nearest = 0xffff
    let farthest = 0
    for (let i = 0; i < count; i++) {
      nearest = Math.min(nearest, buckets[i]!)
      farthest = Math.max(farthest, buckets[i]!)
    }
    // It counts its buckets from 1 here
    const middle = ((farthest - nearest) >> 1) + nearest - 1
    this.all = this.sea = this.low = this.high = 0
    for (let i = 0; i < count; i++) {
      if (buckets[i]! >= middle) continue
      this.all++
      if (kinds[i] === SEA) this.sea++
      else if (kinds[i] === LOW_LAND) this.low++
      else this.high++
    }
  }

  /** Trees, shields and people of a cell (0046ec80). */
  private objects(cell: number): void {
    const { game, at } = this
    const { bytes, data } = game.engine
    const table = game.globals.object_by_id
    const types = game.engine.address('draw_types')
    let id = data.getUint16(cell + FIRST_OBJECT, true)
    for (let left = IDS; id && left; left--) {
      const object = data.getUint32(table + 4 * id, true)
      if (!object) return
      const flags = data.getUint16(object + at.render_flags, true)
      if (!(flags & HIDDEN)) {
        const kind = bytes[types + bytes[object + at.draw_type]! * DRAW_TYPE]!
        const flags3 = data.getUint32(object + at.flags3, true)
        const model = bytes[object + at.model]!
        if (flags3 & SHIELDED && this.near(object)) this.shield = true
        if (kind === PERSON && !(flags & ENLARGED)) {
          this.seen[id] = this.looks
          if (flags3 & IS_WEAK) this.addWeak(id, object, flags3)
        }
        const tree = bytes[object + at.class] === SCENERY && model > 0 && model <= LAST_TREE
        if (kind === MODEL && tree && this.near(object)) this.trees = true
      }
      id = data.getUint16(object + at.cell_next, true)
    }
  }

  /**
   * Farther people are painted first, and of two at the same depth the later one. Nobody is painted
   * whose feet are above the picture (0046f080).
   */
  private addWeak(id: number, object: number, flags3: number): void {
    const { game, at, place, view, found, weak, weakBuckets } = this
    const { data } = game.engine
    game.engine.call('drawn_place', object, place)
    const x = short(data.getInt16(place, true) - view.x) >> 1
    const z = short(data.getInt16(place + 2, true) - view.y) >> 1
    const height = data.getInt16(place + 4, true) + data.getInt16(object + at.support_height, true)
    this.locate(x, z, height)
    if (found[Y] < 0) return
    const bias = flags3 & OWN_DEPTH ? data.getInt8(object + at.morph) << 4 : PERSON_DEPTH
    const bucket = Math.min(Math.max((found[DEPTH] + NEAR + bias) >> 4, 0), LAST_BUCKET)
    let i = 0
    while (i < weak.length && weakBuckets[i]! > bucket) i++
    weak.splice(i, 0, id)
    weakBuckets.splice(i, 0, bucket)
  }

  /** Can the listener hear it? */
  private near(object: number): boolean {
    const { at, listener } = this
    const { data } = this.game.engine
    const x = listener.x - data.getUint16(object + at.x, true)
    const y = listener.y - data.getUint16(object + at.y, true)
    return short(x) ** 2 + short(y) ** 2 <= RANGE
  }

  /** Place in memory of a cell, counted from the first one the original looks at. */
  private address(column: number, row: number): number {
    const { view } = this
    const x = ((view.x >> 9) + MAP + column - HALF) & (MAP - 1)
    const y = ((view.y >> 9) + MAP + row - HALF) & (MAP - 1)
    return this.cells + (y * MAP + x) * CELL
  }

  private category(cell: number): number {
    return this.categories + (this.game.engine.bytes[cell + CATEGORY]! & 15) * CATEGORY_SIZE
  }

  /** Of the corner of a cell, with the waves of the sea (0046cb90). */
  private height(cell: number): number {
    const { turn, waves } = this
    const { bytes, data } = this.game.engine
    const category = this.category(cell)
    const kind = bytes[category]!
    const coast = kind & COAST && bytes[category + CATEGORY_SIZE - 1]! & CORNER_IS_LAND
    if (kind & ALL_LAND || coast) return data.getInt16(cell + HEIGHT, true)
    const number = (cell - this.cells) / CELL
    const place = ((number & 127) + (number >> 7) * 256) * 16
    return (waves[(place + turn) & 0xffff]! + waves[(place + 76 - turn) & 0xffff]!) >> 3
  }
}

/** The short way around the map. */
const short = (way: number) => (way << 16) >> 16
