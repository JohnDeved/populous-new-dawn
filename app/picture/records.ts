/** Where models stand and how they look now, for the shaders and for the processor. */
import type { Game } from '../../game/game.ts'
import type { Screen } from '../parts.ts'
import {
  type Banks,
  BRIGHT,
  FROM_BELOW as LIT_FROM_BELOW,
  GLASS,
  NORMAL,
  offsets,
  PLAIN,
  SECOND,
  SOFT,
  TILES,
  TRIBE_TILE,
} from './banks.ts'
import { FROM_BELOW, MODEL, STAGED, type Things } from './objects.ts'
import type { Sorted } from './sorted.ts'
import type { Stage } from './stage.ts'
import { twice } from './twice.ts'
import { bucketOf, NEAR, STEP, type View } from './view.ts'

/** Triangles in one instance. Unused ones take no room on the screen. */
export const PIECE = 32
/** Numbers of an instance, in groups of four. See `Records`. */
export const FIELDS = ['place', 'step', 'body', 'shape', 'look'] as const
export const STRIDE = 4 * FIELDS.length

/** Bits of a record. The number above them is the cell, see `cellOf`. */
export const [FOLLOW, HEADING_FIRST, BELOW, CELL] = [1, 2, 4, 8]
/** Tile of a cut surface of an unfinished building. */
const CUT = 250
/** Opacity of glass. */
const PANE = 0xaa / 255
/** No model reaches farther than this from its middle, in camera units. */
const LONGEST = 1100
/** Nearer than this in camera units, models get darker with distance. */
export const DARKER = -0xd00
export const ROUND = (2 * Math.PI) / 2048

/** `object.render_flags` */
const [MORPHS, UPRIGHT, OWN_SCALE, HELD, ONCE] = [8, 0x20, 0x200, 0x400, 0x1000]
/** `object.flags2`: a finished model stands on the ground with each of its points. */
const ON_GROUND = 4
/** `object.flags3` */
const [LIFTED, SINKING, STAGE_LIFTED] = [0x100000, 0x600000, 0x4000000]
/** Fields without a name in the record `object`. */
const [SCALE, TILT, ROLL, HELD_STEP, LENGTH, FRAME, FROM, TO, DISGUISE, SHOWN_TRIBE] = [
  0x68, 0x6c, 0x6e, 0x70, 0x71, 0x72, 0x74, 0x76, 0x9c, 0xaa,
]
/** `morph0_mem`: size of a morph, number of its parts, their lengths, and the parts prepared. */
const MORPH = { size: 0x170, parts: 4, lengths: 0x58, prepared: 0xa8, part: 10 }

/** A step of the table of light, `Banks.lights`. */
export const DIRECTION = Math.PI / 16
/** Bits of a cell: cut the other way, and models follow the ground here. */
const [CROSSED, FOLLOWED] = [1, 0x20000]

/** Light of a model under the pointer: white, or grey 0xc8. */
const [WHITE, GREY] = [32, 25]

/**
 * What the shaders know of each model around the camera, 20 numbers:
 *
 *     place  x, y, height and angle at the end of the shown turn
 *     step   their way in that turn
 *     body   tilt, roll, scale, and the way from the first shape to the second, 0 to 1
 *     shape  first triangle, number of triangles, first point of two shapes
 *     look   bits and 8 * its cell, tribe, construction stage or -1, light instead of
 *            the sun's or -1
 *
 * A model of more than 32 triangles is in several pieces with the same numbers.
 */
export class Records {
  count = 0
  data = new Float32Array(256 * STRIDE)
  /** The number of each one's object in `Things`. */
  thing = new Uint16Array(256)
  private readonly game: Game
  private readonly banks: Banks
  private readonly things: Things
  private readonly at

  constructor(game: Game, banks: Banks, things: Things) {
    this.game = game
    this.banks = banks
    this.things = things
    this.at = offsets(game, 'object')
  }

  /** Take the models from the list of objects. */
  update(): void {
    const { things } = this
    this.count = 0
    for (let i = 0; i < things.count; i++) {
      const kind = things.kind[i]!
      if (kind === MODEL || kind === STAGED || kind === FROM_BELOW) {
        this.adding = i
        this.add(things.id[i]!, things.address[i]!, kind, things.cell[i]!)
      }
    }
  }

  private add(id: number, address: number, kind: number, cell: number): void {
    const { at, things } = this
    const { data } = this.game.rules
    const { models: bank } = this.banks
    const model = data.getUint16(address + at.sprite, true)
    if (model >= bank.first.length) return
    const flags = data.getUint16(address + at.render_flags, true)
    const flags2 = data.getUint32(address + at.flags2, true)
    const flags3 = data.getUint32(address + at.flags3, true)
    const own = kind === MODEL && flags & OWN_SCALE
    const scale = own ? data.getUint32(address + SCALE, true) / 256 : bank.scale[model]!
    const upright = (flags & UPRIGHT) !== 0
    const follows = flags2 & ON_GROUND && !(flags3 & (kind === STAGED ? STAGE_LIFTED : LIFTED))
    let bits = CELL * cell
    if (follows && kind !== FROM_BELOW) bits |= FOLLOW
    if (!upright && flags3 & SINKING) bits |= HEADING_FIRST
    if (kind === FROM_BELOW) bits |= BELOW
    this.shape(address, model, flags)
    this.put(
      model,
      things.x[id]!,
      things.y[id]!,
      things.height[id]!,
      things.angle[id]!,
      things.dx[id]!,
      things.dy[id]!,
      things.dheight[id]!,
      things.dangle[id]!,
      upright ? 0 : data.getInt16(address + TILT, true),
      upright ? 0 : data.getInt16(address + ROLL, true),
      scale,
      bits,
      kind === STAGED || (kind === MODEL && bank.flags[model]! & 1) ? this.tribe(address, kind) : 0,
      kind === STAGED ? data.getInt8(address + at.draw_stage) : -1,
      this.pointedAt(id, address, kind)
    )
  }

  /** One model, in as many pieces as it needs. Its shape was set before. */
  // prettier-ignore
  put(
    model: number,
    x: number, y: number, height: number, angle: number,
    dx: number, dy: number, dheight: number, dangle: number,
    tilt: number, roll: number, scale: number,
    bits: number, tribe: number, stage: number, light: number
  ): void {
    const { models: bank } = this.banks
    const [first, total] = [bank.first[model]!, bank.count[model]!]
    for (let done = 0; done < total; done += PIECE) {
      const to = this.count++ * STRIDE
      if (to === this.data.length) {
        this.data = twice(this.data)
        this.thing = twice(this.thing)
      }
      this.thing[this.count - 1] = this.adding
      const out = this.data
      out[to] = x; out[to + 1] = y; out[to + 2] = height; out[to + 3] = angle
      out[to + 4] = dx; out[to + 5] = dy; out[to + 6] = dheight; out[to + 7] = dangle
      out[to + 8] = tilt; out[to + 9] = roll; out[to + 10] = scale; out[to + 11] = this.mix
      out[to + 12] = first + done; out[to + 13] = Math.min(PIECE, total - done)
      out[to + 14] = bank.firstPoint[this.from]!; out[to + 15] = bank.firstPoint[this.to]!
      out[to + 16] = bits; out[to + 17] = tribe; out[to + 18] = stage; out[to + 19] = light
    }
  }

  private adding = 0

  /** Two models whose points are blended, and the way between them. */
  from = 0
  to = 0
  mix = 0

  /** Stone Heads, doors and the Angel change their shape (0040c9f0). */
  private shape(address: number, model: number, flags: number): void {
    this.from = this.to = model
    this.mix = 0
    if (!(flags & MORPHS)) return
    const { data, bytes } = this.game.rules
    if (flags & ONCE) {
      const length = bytes[address + LENGTH]!
      const step = flags & HELD ? length : data.getInt16(address + FRAME, true) >> 2
      this.from = data.getInt16(address + FROM, true)
      this.to = data.getInt16(address + TO, true)
      this.mix = length ? step / length : 0
      return
    }
    const morph =
      this.game.rules.address('morph0_mem') + data.getInt8(address + this.at.morph) * MORPH.size
    const parts = data.getInt32(morph + MORPH.parts, true)
    const part = (i: number, field: number) =>
      data.getUint16(morph + MORPH.prepared + MORPH.part * i + 2 * field, true)
    const time = data.getUint16(address + this.at.frame_time, true) >> 2
    const step = flags & HELD ? bytes[address + HELD_STEP]! : time % (part(parts - 1, 4) + 1)
    let i = 0
    while (i < parts - 1 && !(part(i, 3) <= step && step <= part(i, 4))) i++
    this.from = part(i, 0)
    this.to = part(i, 1)
    this.mix = (step - part(i, 3)) / (data.getInt32(morph + MORPH.lengths + 4 * i, true) + 1)
  }

  private tribe(address: number, kind: number): number {
    const { data, bytes } = this.game.rules
    const disguised =
      kind === MODEL &&
      bytes[address + this.at.class] === BUILDING &&
      bytes[address + DISGUISE]! & 1
    return data.getInt8(address + (disguised ? SHOWN_TRIBE : this.at.tribe))
  }

  /** Under the pointer a model blinks, if a click means something there (004708d0, 0046e030). */
  private pointedAt(id: number, address: number, kind: number): number {
    const { game, at } = this
    const { globals } = game
    if (id !== globals.hovered_model || kind === FROM_BELOW) return -1
    const { bytes, data } = game.rules
    if (globals.level_flags_1 & NO_LIGHT || !isPointing(game)) return -1
    const [tribe, group] = [data.getInt8(address + at.tribe), bytes[address + at.class]!]
    const own = tribe === globals.player_tribe
    const angel = group === 6 && bytes[address + at.model] === 8
    const busy = globals.pointer_tool === 12 || globals.pointer_tool === 13
    const attacked = group === BUILDING && !own && bytes[address + DISGUISE]! & 0x10
    if (angel && own) return -1
    if (!(busy || own || group === VEHICLE || tribe === -1 || angel || attacked)) return -1
    return globals.hover_blink ? WHITE : GREY
  }
}

/** `object.class` */
const [BUILDING, VEHICLE] = [2, 4]
/** `level_flags_1`: a script has the camera, and models under the pointer do not light up. */
const [SCRIPT, NO_LIGHT] = [0x10000020, 0x40000000]

/** Does the pointer mean something in the world now (0046e030)? */
export function isPointing({ globals, rules, state }: Game): boolean {
  const box = globals.message_box_state
  if (box === 2 || box === 3 || globals.info_panel_pointed) return false
  if (globals.level_flags_1 & SCRIPT || state.game_flags & 0x20) return false
  return !rules.call('window_is_open', 2)
}

/** Places of the points of models for the processor, as the vertex shader has them. */
export class Points {
  /** Units of the map. */
  x = 0
  y = 0
  height = 0
  /** Of the model: its middle, height and angle between the two turns. */
  middleX = 0
  middleY = 0
  base = 0
  angle = 0
  private readonly game: Game
  private readonly banks: Banks
  private readonly exact: boolean
  /** Address of the cells of the map. */
  private readonly cells: number
  private data!: Float32Array
  private at = 0
  private sin = 0
  private cos = 0

  constructor({ game, banks, exact }: Pick<Stage, 'game' | 'banks' | 'exact'>) {
    this.game = game
    this.banks = banks
    this.exact = exact
    this.cells = game.state.cells
  }

  /** Choose a record. */
  of(data: Float32Array, at: number, turnPart: number): void {
    this.data = data
    this.at = at
    this.middleX = this.now(0, turnPart)
    this.middleY = this.now(1, turnPart)
    this.base = this.now(2, turnPart)
    this.angle = ((this.now(3, turnPart) % 2048) + 2048) % 2048
    this.sin = Math.sin(this.angle * ROUND)
    this.cos = Math.cos(this.angle * ROUND)
  }

  private now(i: number, turnPart: number): number {
    return this.whole(this.data[this.at + i]! + this.data[this.at + 4 + i]! * (turnPart - 1))
  }

  /** Rounds down in exact pictures. The sum of floats may lie a hair too low. */
  private whole(value: number): number {
    return this.exact ? Math.floor(value + 0.002) : value
  }

  /** On the way from the first shape to the second. The original cuts the way (0040cc60). */
  private between(one: number, two: number, way: number): number {
    const { points } = this.banks.models
    const step = (points[two]! - points[one]!) * way
    return points[one]! + (this.exact ? Math.trunc(step + Math.sign(step) * 0.001) : step)
  }

  /** Work out where a point of the chosen model is. */
  take(number: number): void {
    const { data, at, exact, sin: s, cos: c } = this
    const one = 4 * (data[at + 14]! + number)
    const two = 4 * (data[at + 15]! + number)
    const way = data[at + 11]!
    const scale = data[at + 10]!
    const tilt = data[at + 8]! * ROUND
    const roll = data[at + 9]! * ROUND
    let x = this.whole(this.between(one, two, way) * scale)
    let y = this.whole(this.between(one + 1, two + 1, way) * scale)
    let z = this.whole(this.between(one + 2, two + 2, way) * scale)
    const first = data[at + 16]! & HEADING_FIRST
    if (first) [x, z] = [x * c + z * s, z * c - x * s]
    if (tilt || roll) {
      ;[y, z] = [y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]
      ;[x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)]
    }
    if (!first) [x, z] = [x * c + z * s, z * c - x * s]
    this.x = this.middleX + 2 * this.whole(x)
    this.y = this.middleY + 2 * this.whole(z)
    let { base } = this
    if (data[at + 16]! & FOLLOW)
      base = followed(this.game.rules.data, this.cells, this.x, this.y, base)
    this.height = this.whole(y) + (exact ? Math.floor(base) : base)
  }
}

/** Height of the ground at a place of the map, or `other` where models do not follow it. */
function followed(data: DataView, cells: number, x: number, y: number, other: number): number {
  const column = Math.floor(x / 512)
  const row = Math.floor(y / 512)
  const cell = (across: number, down: number) =>
    cells + 16 * (((row + down) & 127) * 128 + ((column + across) & 127))
  const height = (across: number, down: number) => data.getInt16(cell(across, down) + 4, true)
  const flags = data.getUint32(cell(0, 0), true)
  if (!(flags & FOLLOWED)) return other
  const u = x / 512 - column
  const v = y / 512 - row
  const [here, across] = [height(0, 0), height(1, 1)]
  const [right, below] = [height(1, 0), height(0, 1)]
  if (flags & CROSSED) {
    return u + v < 1
      ? here + (right - here) * u + (below - here) * v
      : across + (below - across) * (1 - u) + (right - across) * (1 - v)
  }
  return v > u
    ? here + (below - here) * v + (across - below) * u
    : here + (right - here) * u + (across - right) * v
}

/** One triangle at a time as the vertex shader has it, for the sorted list and the pointer. */
export class Triangles {
  /** Places of the three corners on the screen, in units. */
  readonly screen = new Float64Array(6)
  light = 0
  /** We see its front. The back is seen only of unfinished buildings. */
  front = true
  bucket = 0
  step = 0
  /** Number of its tile, `TILES` for none. */
  tile = 0
  /** Shows the cut through an unfinished building. */
  private cut = false
  private readonly banks: Banks
  private readonly view: Pick<View, 'locate' | 'found'>
  private readonly points: Points
  private readonly flat: boolean
  /** Places of the three corners on the map, in units of heights. */
  private readonly corners = new Float64Array(9)
  private data!: Float32Array
  private at = 0

  /** `flat` has a view for models on the interface: they have light from one side only. */
  constructor(
    stage: Pick<Stage, 'game' | 'banks' | 'view' | 'exact'>,
    flat?: Pick<View, 'locate' | 'found'>
  ) {
    this.banks = stage.banks
    this.view = flat ?? stage.view
    this.flat = flat !== undefined
    this.points = new Points(stage)
  }

  /** Choose a record. */
  of(data: Float32Array, at: number, turnPart: number): void {
    this.data = data
    this.at = at
    this.points.of(data, at, turnPart)
  }

  /** Work out a triangle of the chosen model. False: nothing of it is seen. */
  take(triangle: number): boolean {
    const { view, points, corners, screen, data, at } = this
    const { triangles } = this.banks.models
    const t = 16 * triangle
    const stages = triangles[t + 11]! >> 8
    const stage = data[at + 18]!
    this.cut = stage >= 0 && ((stages >> (stage + 4)) & 1) !== 0
    if (stage >= 0 && !((stages >> stage) & 1)) return false
    let [sum, nearest] = [0, 0]
    for (let i = 0; i < 3; i++) {
      points.take(triangles[t + i]!)
      if (!view.locate(points.x, points.y, points.height)) return false
      corners[3 * i] = points.x / 2
      corners[3 * i + 1] = points.height
      corners[3 * i + 2] = points.y / 2
      screen[2 * i] = view.found.x
      screen[2 * i + 1] = view.found.y
      sum += view.found.depth
      if (!i) nearest = view.found.depth
    }
    const front =
      (screen[2]! - screen[0]!) * (screen[5]! - screen[1]!) -
      (screen[3]! - screen[1]!) * (screen[4]! - screen[0]!)
    this.front = front > 0
    if (!this.front && stage < 0) return false

    const bits = triangles[t + 3]!
    if (data[at + 19]! >= 0) this.light = data[at + 19]!
    else if (this.flat) this.light = triangles[t + 12]! & 63
    else {
      this.light = this.shine(t, bits, data[at + 16]! & BELOW)
      if (nearest > DARKER) {
        this.light = Math.max(this.light + Math.ceil((DARKER - nearest) / 256), 1)
      }
    }
    if (bits & BRIGHT && !this.cut) this.light = Math.max(this.light, 32)
    const depth = Math.floor(((sum + 3 * NEAR) * 85) / 256)
    this.bucket = bucketOf(depth - NEAR, -16 * triangles[t + 10]!)
    this.step = STEP.model + (triangles[t + 11]! & 255)
    if (bits & PLAIN && !this.cut) this.tile = TILES
    else {
      const tile = this.cut ? CUT : bits + (bits & TRIBE_TILE ? data[at + 17]! : 0)
      this.tile = (this.banks.shownTiles.image.data as Float32Array)[tile & 255]!
    }
    return true
  }

  /** Adds the soft faces of the chosen record to the sorted list, or all of them. */
  addTo(list: Sorted, all = false): void {
    const { data, at, screen } = this
    const { triangles } = this.banks.models
    const first = data[at + 12]!
    const end = first + data[at + 13]!
    const stage = data[at + 18]!
    const cell = Math.floor(data[at + 16]! / CELL)
    const cuts = stage < 0 ? 0 : 1 << (stage + 12)
    for (let triangle = first; triangle < end; triangle++) {
      const t = 16 * triangle
      const bits = triangles[t + 3]!
      if (!all && !(bits & SOFT) && !(triangles[t + 11]! & cuts)) continue
      if (!this.take(triangle)) continue
      list.begin(this.bucket, cell, this.step)
      let opacity = 1
      if (!this.cut) opacity = bits & GLASS ? PANE : bits & SOFT ? 1 : 0
      const entry = list.triangle(this.tile, this.light, opacity)
      // A cut surface shows its whole tile: 0 0, 1 0, 1 1 and in the second half 0 0, 1 1, 0 1
      const second = bits & SECOND ? 1 : 0
      for (let i = 0; i < 3; i++) {
        const u = this.cut ? (i === 0 || (second && i === 2) ? 0 : 1) : triangles[t + 4 + 2 * i]!
        const v = this.cut ? (i === 2 || (second && i === 1) ? 1 : 0) : triangles[t + 5 + 2 * i]!
        list.corner(entry, i, screen[2 * i]!, screen[2 * i + 1]!, u, v)
      }
    }
  }

  /** Is the chosen record in the picture? */
  inPicture({ panel, width, height }: Screen): boolean {
    const { view, points } = this
    if (!view.locate(points.middleX, points.middleY, points.base)) return false
    const { x, y, size } = view.found
    const reach = LONGEST * size
    return x > panel - reach && x < width + reach && y > -reach && y < height + reach
  }

  private shine(t: number, bits: number, below: number): number {
    const { points, corners: c } = this
    const { triangles } = this.banks.models
    const under = below && bits & LIT_FROM_BELOW
    if (!(bits & NORMAL)) {
      const both = triangles[t + 12 + (points.angle >> 9)]!
      return under ? both >> 6 : both & 63
    }
    points.take(triangles[t + 14]!)
    const [ux, uy, uz] = [points.x / 2 - c[0]!, points.height - c[1]!, points.y / 2 - c[2]!]
    points.take(triangles[t + 15]!)
    const [vx, vy, vz] = [points.x / 2 - c[0]!, points.height - c[1]!, points.y / 2 - c[2]!]
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    // The original has light for 32 directions around and 32 up and down
    const around = Math.round(Math.atan2(z, x) / DIRECTION) & 31
    const up = Math.round(Math.atan2(y, Math.hypot(x, z)) / DIRECTION) & 31
    const table = this.banks.lights.image.data as Float32Array
    return table[2 * (32 * up + around) + (under ? 1 : 0)]!
  }
}
