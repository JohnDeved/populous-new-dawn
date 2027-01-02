/** Where models stand and how they look now, for the shaders and for the processor. */
import { type Game, offsets } from '../../bridge/game.ts'
import {
  isBookOpen,
  LAND_SHAPING,
  LOCKED,
  SELECTED,
  showsBox,
  SPELL_IN_HAND,
  STATISTICS_OPEN,
} from '../../bridge/situation.ts'
import type { Screen } from '../parts.ts'
import {
  type Banks,
  BRIGHT,
  BURNING,
  FROM_BELOW as LIT_FROM_BELOW,
  GLASS,
  HIDDEN,
  NORMAL,
  PLAIN,
  SECOND,
  SOFT,
  TILES,
  TRIBE_TILE,
} from './banks.ts'
import { FROM_BELOW, MODEL, shortest, STAGED, type Things } from './objects.ts'
import type { Digs } from './hd/digs.ts'
import { LAMP } from './hd/effects.ts'
import type { Lamps } from './hd/lamps.ts'
import { HANGING, isLeaf, PALM, type Wind } from './hd/wind.ts'
import { DIRTY, FACE, faceOf, SIDE, SHINES, type Sorted } from './sorted.ts'
import type { Stage } from './stage.ts'
import { twice } from './twice.ts'
import { bucketOf, meanOf, STEP, type View } from './view.ts'

/** Triangles in one instance. Unused ones take no room on the screen. */
export const PIECE = 32
/** Numbers of an instance, in groups of four. See `Records`. */
export const FIELDS = ['place', 'step', 'body', 'shape', 'look', 'blast', 'sway'] as const
export const STRIDE = 4 * FIELDS.length

/** Bits of a record. The number above them is the cell, see `cellOf`. */
export const [FOLLOW, HEADING_FIRST, BELOW, CELL] = [1, 2, 4, 8]
/** Tile of a cut surface of an unfinished building. */
export const CUT = 250
/** Opacity of glass. */
export const PANE = 0xaa / 255
/** In 2D-HD a flame is so bright. From so many triangles on they are a building that burns. */
const [FLAME, MANY] = [1.9, 14]
/** No model reaches farther than this from its middle, in camera units. */
const LONGEST = 1100
/** Nearer than this in camera units, models get darker with distance. */
export const DARKER = -0xd00
export const ROUND = (2 * Math.PI) / 2048

/** `object.render_flags` */
const [COUNTED, MORPHS, UPRIGHT, HELD, RUNS_ON, ONCE] = [1, 8, 0x20, 0x400, 0x800, 0x1000]
/** `object.flags2`: a finished model stands on the ground with each of its points. */
const ON_GROUND = 4
/** `object.flags3` */
const [LIFTED, SINKING, STAGE_LIFTED] = [0x100000, 0x600000, 0x4000000]
/** Fields without a name in the record `object`. */
const BLAST_CELL = 0x61
const [HELD_STEP, LENGTH, FRAME, FROM, TO, DISGUISE, SHOWN_TRIBE] = [
  0x70, 0x71, 0x72, 0x74, 0x76, 0x9c, 0xaa,
]
/**
 * The Angel changes between the models of flying and striking in five turns, which she counts here. The
 * original shows 76, 77, 77, 78, 78 in them. These are the same poses, evenly spread.
 */
const [PERSON, ANGEL, CHANGE] = [1, 8, 0x7c]
const CHANGING = [
  [69, 69, 0],
  [76, 76, 0],
  [77, 77, 0],
  [77, 78, 0.5],
  [78, 78, 0],
  [62, 62, 0],
] as const
/**
 * `morphs`: size of a morph, number of its parts, their lengths, and the parts prepared. It
 * begins with the number of the model that it changes.
 */
const MORPH = { size: 0x170, parts: 4, lengths: 0x58, prepared: 0xa8, part: 10 }

/**
 * A blast pushes the points of a model away for three pictures, each time half as much
 * (004762b0): this much at this height and above it, and less with the distance.
 */
export const PUSH = { most: 20, height: 256, reach: 1024 }

/** Bits of a cell: cut the other way, and models follow the ground here. */
const [CROSSED, FOLLOWED] = [1, 0x20000]

/** Light of a model under the pointer: white, or grey 0xc8. In 2D-HD this part of `FACE` is added. */
const [WHITE, GREY] = [32, 25]

/**
 * What the shaders know of each model around the camera, 28 numbers:
 *
 *     place  x, y, height and angle at the end of the shown turn
 *     step   their way in that turn
 *     body   tilt, roll, scale, and the way from the first shape to the second, 0 to 1
 *     shape  first triangle, number of triangles, first point of two shapes
 *     look   bits and 8 * its cell, tribe, construction stage or -1, light instead of
 *            the sun's or -1
 *     blast  place of the blast that shakes it, and how much: 0 to 0.5. Then the part of the way
 *            between the two shapes that it made in that turn
 *     sway   how much tilt, roll and scale have changed in that turn, and 1 if the wind moves its leaves. In
 *            2D-HD, below 0: how it is in the ground, see `Digs.groundOf`
 *
 * A model of more than 32 triangles is in several pieces with the same numbers.
 */
export class Records {
  count = 0
  data = new Float32Array(1024 * STRIDE)
  /** The number of each one's object in `Things`. */
  thing = new Uint16Array(1024)
  private readonly game: Game
  private readonly banks: Banks
  private readonly things: Things
  private readonly at
  private readonly morphs: number
  private readonly burns: number
  private readonly exact: boolean
  /** Only in 2D-HD. */
  digs: Digs | undefined
  /** By the number of the object. Few change their shape. */
  private readonly shapes = new Map<number, Shape>()

  constructor(game: Game, banks: Banks, things: Things, exact = false) {
    this.exact = exact
    this.game = game
    this.banks = banks
    this.things = things
    this.at = offsets(game, 'object')
    this.burns = offsets(game, 'scenery').scenery_flags
    this.morphs = game.engine.address('morphs')
  }

  /** A new mission. */
  mission(): void {
    this.shapes.clear()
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
    const { data } = this.game.engine
    const { models: bank } = this.banks
    const model = data.getUint16(address + at.sprite, true)
    if (model >= bank.first.length) return
    const flags = data.getUint16(address + at.render_flags, true)
    const flags2 = data.getUint32(address + at.flags2, true)
    const flags3 = data.getUint32(address + at.flags3, true)
    const upright = (flags & UPRIGHT) !== 0
    const follows = flags2 & ON_GROUND && !(flags3 & (kind === STAGED ? STAGE_LIFTED : LIFTED))
    let bits = CELL * cell
    if (follows && kind !== FROM_BELOW) bits |= FOLLOW
    if (!upright && flags3 & SINKING) bits |= HEADING_FIRST
    if (kind === FROM_BELOW) bits |= BELOW
    this.shape(address, model, flags)
    this.step = 0
    if (flags & MORPHS && !this.exact) this.goOn(id)
    this.shaken(address, flags)
    const deep = this.digs?.groundOf(id) ?? 0
    const now = deep && this.digs!.trembles(id, things.shownTurn)
    const before = deep && this.digs!.trembles(id, things.shownTurn - 1)
    this.put(
      model,
      things.x[id]! + now,
      things.y[id]!,
      things.height[id]!,
      things.angle[id]!,
      things.dx[id]! + now - before,
      things.dy[id]!,
      things.dheight[id]!,
      things.dangle[id]!,
      things.tilt[id]!,
      things.roll[id]!,
      things.scale[id]! || bank.scale[model]!,
      bits,
      kind === STAGED || (kind === MODEL && bank.flags[model]! & 1) ? this.tribe(address, kind) : 0,
      kind === STAGED ? data.getInt8(address + at.draw_stage) : -1,
      this.pointedAt(id, address, kind),
      things.dtilt[id]!,
      things.droll[id]!,
      things.dscale[id]!,
      deep ? -deep : Number(this.isTree(address))
    )
  }

  /** A tree that stands and does not burn. */
  private isTree(address: number): boolean {
    const { at } = this
    const { bytes, data } = this.game.engine
    if (bytes[address + at.class] !== SCENERY || bytes[address + at.model]! > LAST_TREE)
      return false
    return bytes[address + at.state] === STANDING && !(data.getUint8(address + this.burns) & BURNS)
  }

  /** One model, in as many pieces as it needs. Its shape was set before. */
  // prettier-ignore
  put(
    model: number,
    x: number, y: number, height: number, angle: number,
    dx: number, dy: number, dheight: number, dangle: number,
    tilt: number, roll: number, scale: number,
    bits: number, tribe: number, stage: number, light: number,
    dtilt = 0, droll = 0, dscale = 0, leaves = 0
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
      out[to + 20] = this.blastX; out[to + 21] = this.blastY; out[to + 22] = this.push; out[to + 23] = this.step
      out[to + 24] = dtilt; out[to + 25] = droll; out[to + 26] = dscale; out[to + 27] = leaves
    }
  }

  private adding = 0
  private blastX = 0
  private blastY = 0
  private push = 0

  /**
   * The engine counts the pictures after a blast, but only of the models in the original's window.
   * It marks those. Beside it a count would never end, so nothing shakes there.
   */
  private shaken(address: number, flags: number): void {
    const { data, bytes } = this.game.engine
    const pictures = flags & COUNTED ? bytes[address + this.at.recovery_counter]! - 1 : 0
    this.push = pictures > 0 && pictures < 4 ? 2 ** -pictures : 0
    // The middle of a cell
    const cell = data.getUint16(address + BLAST_CELL, true)
    this.blastX = ((cell & 0xfe) + 1) * 256
    this.blastY = (((cell >> 8) & 0xfe) + 1) * 256
  }

  /** Two models whose points are blended, the way between them, and how much of it is new. */
  from = 0
  to = 0
  mix = 0
  step = 0
  /** All her models have the same points, so each of them can become any other. */
  private isAngel = false

  /**
   * The engine changes a shape once per turn, 12 times a second. Like the places it glides from one
   * turn to the next. The memory can be a turn ahead already, so the shape of the shown turn is kept.
   */
  private goOn(id: number): void {
    const { shownTurn } = this.things
    let known = this.shapes.get(id)
    if (known?.turn !== shownTurn) {
      const { from, to, mix } = this
      const now = { from, to, mix }
      let shown = { ...now, step: 0 }
      if (known?.turn === shownTurn - 1) {
        const { now: before } = known
        if (from === before.from && to === before.to) shown.step = Math.max(mix - before.mix, 0)
        else if (this.isAngel) shown = toNext(before, now)
        // The next two shapes begin where the last two end
        else if (from === before.to) shown = { ...before, mix: 1, step: 1 - before.mix }
      }
      known = { turn: shownTurn, now, shown }
      this.shapes.set(id, known)
    }
    const { from, to, mix, step } = known.shown
    this.from = from
    this.to = to
    this.mix = mix
    this.step = this.things.stands ? 0 : step
  }

  /** Stone Heads, doors and the Angel change their shape (0040c9f0). */
  private shape(address: number, model: number, flags: number): void {
    this.from = this.to = model
    this.mix = 0
    const { data, bytes } = this.game.engine
    const { at } = this
    this.isAngel = bytes[address + at.class] === PERSON && bytes[address + at.model] === ANGEL
    if (!(flags & MORPHS)) return
    const morph = this.morphs + data.getInt8(address + this.at.morph) * MORPH.size
    // The hoist beside a hut names a morph for another model. It stands still in the original
    if (data.getInt32(morph, true) !== model) return
    const changing = CHANGING[bytes[address + CHANGE]!]
    if (flags & ONCE && this.isAngel && changing && !this.exact) {
      ;[this.from, this.to, this.mix] = changing
      return
    }
    if (flags & ONCE) {
      const length = bytes[address + LENGTH]!
      const step = flags & HELD ? length : data.getInt16(address + FRAME, true) >> 2
      this.from = data.getInt16(address + FROM, true)
      this.to = data.getInt16(address + TO, true)
      this.mix = length ? step / length : 0
      return
    }
    const last = data.getInt32(morph + MORPH.parts, true) - 1
    const time = data.getUint16(address + this.at.frame_time, true) >> 2
    // What runs on to a frame is stopped there by `draw_land`. Beside its window it stands there
    const held = flags & HELD && !(flags & RUNS_ON && flags & COUNTED)
    const step = held ? bytes[address + HELD_STEP]! : time % (this.part(morph, last, 4) + 1)
    let i = 0
    while (i < last && !(this.part(morph, i, 3) <= step && step <= this.part(morph, i, 4))) i++
    this.from = this.part(morph, i, 0)
    this.to = this.part(morph, i, 1)
    const length = data.getInt32(morph + MORPH.lengths + 4 * i, true) + 1
    this.mix = (step - this.part(morph, i, 3)) / length
  }

  /** A number of a part of a morph: two models, and from 3 on its first and last step. */
  private part(morph: number, i: number, field: number): number {
    const at = morph + MORPH.prepared + MORPH.part * i + 2 * field
    return this.game.engine.data.getUint16(at, true)
  }

  private tribe(address: number, kind: number): number {
    const { data, bytes } = this.game.engine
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
    const { bytes, data } = game.engine
    if (globals.level_flags_1 & NO_LIGHT || !isPointing(game)) return -1
    const [tribe, group] = [data.getInt8(address + at.tribe), bytes[address + at.class]!]
    const own = tribe === globals.player_tribe
    const angel = group === 6 && bytes[address + at.model] === 8
    const busy = globals.pointer_tool === SELECTED || globals.pointer_tool === SPELL_IN_HAND
    const attacked = group === BUILDING && !own && bytes[address + DISGUISE]! & 0x10
    if (angel && own) return -1
    if (!(busy || own || group === VEHICLE || tribe === -1 || angel || attacked)) return -1
    return globals.hover_blink ? WHITE : GREY
  }
}

/** The shape of an object in the memory, and how it is shown in that turn. */
interface Shape {
  turn: number
  now: { from: number; to: number; mix: number }
  shown: { from: number; to: number; mix: number; step: number }
}

type Pose = Shape['now']
const nearest = ({ from, to, mix }: Pose) => (mix < 0.5 ? from : to)

/** The way from one pose to the next. The card blends two models: with more of them it is a little off. */
function toNext(before: Pose, now: Pose): Shape['shown'] {
  const used = [before, now].flatMap(({ from, to, mix }) => [
    ...(mix < 1 ? [from] : []),
    ...(mix > 0 ? [to] : []),
  ])
  const [first, second = first, third] = new Set(used)
  if (third !== undefined) return { from: nearest(before), to: nearest(now), mix: 1, step: 1 }
  /** How much of the second one is in a pose. */
  const share = ({ from, to, mix }: Pose) =>
    (from === second ? 1 - mix : 0) + (to === second ? mix : 0)
  if (first === second) return { from: first!, to: first!, mix: 0, step: 0 }
  return { from: first!, to: second!, mix: share(now), step: share(now) - share(before) }
}

/** `object.class` */
const [BUILDING, VEHICLE, SCENERY] = [2, 4, 5]
/** Trees are the first models of scenery. One that stands is in this state, and has no bit for fire. */
const [LAST_TREE, STANDING, BURNS] = [6, 1, 4]
/** Bit of `level_flags_1`: models under the pointer do not light up. */
const NO_LIGHT = 0x40000000

/** Does the pointer mean something in the world now (0046e030)? */
export function isPointing(game: Game): boolean {
  const { globals, state } = game
  if (showsBox(game) || globals.info_panel_pointed) return false
  if (globals.level_flags_1 & (LOCKED | STATISTICS_OPEN) || state.game_flags & LAND_SHAPING)
    return false
  return !isBookOpen(game)
}

/** Places of the points of models for the processor, as the vertex shader has them. */
export class Points {
  /**
   * The point, and of the model its middle, height and angle between the two turns, with sine and
   * cosine, the way between its two shapes, tilt, roll and scale. Last, for the wind: 1 at the lower end of
   * what hangs. An array, because fractions in fields are garbage.
   */
  readonly now = new Float64Array(14)
  /** Units of the map. */
  get x(): number {
    return this.now[0]!
  }
  get y(): number {
    return this.now[1]!
  }
  get height(): number {
    return this.now[2]!
  }
  get middleX(): number {
    return this.now[3]!
  }
  get middleY(): number {
    return this.now[4]!
  }
  get base(): number {
    return this.now[5]!
  }
  get angle(): number {
    return this.now[6]!
  }
  private readonly game: Game
  private readonly banks: Banks
  private readonly exact: boolean
  /** Address of the cells of the map. */
  private readonly cells: number
  private data!: Float32Array
  private at = 0

  constructor({ game, banks, exact }: Pick<Stage, 'game' | 'banks' | 'exact'>) {
    this.game = game
    this.banks = banks
    this.exact = exact
    this.cells = game.state.cells
  }

  /** Choose a record. */
  of(data: Float32Array, at: number, turnPart: number): void {
    const { now, exact } = this
    this.data = data
    this.at = at
    for (let i = 0; i < 4; i++) {
      now[3 + i] = down(data[at + i]! + data[at + 4 + i]! * (turnPart - 1), exact)
    }
    const angle = ((now[6]! % 2048) + 2048) % 2048
    now[6] = angle
    now[7] = Math.sin(angle * ROUND)
    now[8] = Math.cos(angle * ROUND)
    now[9] = data[at + 11]! + data[at + 23]! * (turnPart - 1)
    for (let i = 0; i < 3; i++)
      now[10 + i] = data[at + 8 + i]! + data[at + 24 + i]! * (turnPart - 1)
  }

  /** Work out where a point of the chosen model is. */
  take(number: number): void {
    const { data, at, exact, now } = this
    const { points } = this.banks.models
    const s = now[7]!
    const c = now[8]!
    const one = 4 * (data[at + 14]! + number)
    const two = 4 * (data[at + 15]! + number)
    const way = now[9]!
    const tilt = now[10]! * ROUND
    const roll = now[11]! * ROUND
    const scale = now[12]!
    let x = down(between(points[one]!, points[two]!, way, exact) * scale, exact)
    let y = down(between(points[one + 1]!, points[two + 1]!, way, exact) * scale, exact)
    let z = down(between(points[one + 2]!, points[two + 2]!, way, exact) * scale, exact)
    const first = data[at + 16]! & HEADING_FIRST
    if (first) {
      const right = x * c + z * s
      z = z * c - x * s
      x = right
    }
    if (tilt || roll) {
      const up = y * Math.cos(tilt) - z * Math.sin(tilt)
      z = y * Math.sin(tilt) + z * Math.cos(tilt)
      y = x * Math.sin(roll) + up * Math.cos(roll)
      x = x * Math.cos(roll) - up * Math.sin(roll)
    }
    if (!first) {
      const right = x * c + z * s
      z = z * c - x * s
      x = right
    }
    x = now[3]! + 2 * down(x, exact)
    z = now[4]! + 2 * down(z, exact)
    now[0] = x
    now[1] = z
    now[2] = now[5]!
    if (data[at + 16]! & FOLLOW) this.follow()
    now[2] = down(y, exact) + (exact ? Math.floor(now[2]) : now[2])
    if (data[at + 22]) this.shake()
  }

  /** The height becomes that of the ground there, where models follow it. */
  private follow(): void {
    const { now, cells, exact } = this
    const { data } = this.game.engine
    const column = Math.floor(now[0]! / 512)
    const row = Math.floor(now[1]! / 512)
    const flags = data.getUint32(cells + cellAt(column, row), true)
    if (!(flags & FOLLOWED)) return
    // The original counts in half units, and cuts each slope to whole ones (0044e940)
    let u = now[0]! / 512 - column
    let v = now[1]! / 512 - row
    if (exact) {
      u = Math.floor(u * 256) / 256
      v = Math.floor(v * 256) / 256
    }
    const here = data.getInt16(cells + cellAt(column, row) + HEIGHT, true)
    const right = data.getInt16(cells + cellAt(column + 1, row) + HEIGHT, true)
    const below = data.getInt16(cells + cellAt(column, row + 1) + HEIGHT, true)
    const across = data.getInt16(cells + cellAt(column + 1, row + 1) + HEIGHT, true)
    if (flags & CROSSED) {
      now[2] =
        u + v < 1
          ? here + down((right - here) * u, exact) + down((below - here) * v, exact)
          : across +
            down((below - across) * (1 - u), exact) +
            down((right - across) * (1 - v), exact)
    } else {
      now[2] =
        v > u
          ? here + down((below - here) * v, exact) + down((across - below) * u, exact)
          : here + down((right - here) * u, exact) + down((across - right) * v, exact)
    }
  }

  /** Push the point away from the blast. */
  private shake(): void {
    const { data, at, now, exact } = this
    const across = shortest(now[0]! - data[at + 20]!) / 2
    const away = shortest(now[1]! - data[at + 21]!) / 2
    const distance = Math.sqrt(across * across + away * away)
    const height = Math.min(Math.max(now[2]! - data[at + 2]!, 0), PUSH.height)
    const near = Math.max(1 - (distance / PUSH.reach) ** 2, 0)
    const way = down(down((height * PUSH.most) / PUSH.height, exact) * near * data[at + 22]!, exact)
    if (!way || !distance) return
    now[0]! += 2 * down((across / distance) * way, exact)
    now[1]! += 2 * down((away / distance) * way, exact)
  }
}

/** Some way from one number to another. The original cuts it to a whole number (0040cc60). */
function between(from: number, to: number, way: number, exact: boolean): number {
  const step = (to - from) * way
  return from + (exact ? Math.trunc(step + Math.sign(step) * 0.002) : step)
}

/** Rounds down in exact pictures. The sum of floats may lie a hair too low. */
const down = (value: number, exact: boolean) => (exact ? Math.floor(value + 0.002) : value)

/** Where a cell and its height are in the map. */
const cellAt = (column: number, row: number) => 16 * ((row & 127) * 128 + (column & 127))
const HEIGHT = 4

/** So deep in the ground a model is, from the last number of its record. No model is deeper than this. */
export const DEEPEST = 4096
const deepOf = (ground: number): number => (ground < 0 ? Math.floor(-ground) % DEEPEST : 0)

/** One point of a posed model, on the map and on the screen. */
class Projected {
  pose = 0
  leaf = 0
  low = 0
  x = 0
  height = 0
  y = 0
  across = 0
  down = 0
  depth = 0
}

/** One triangle at a time as the vertex shader has it, for the sorted list and the pointer. */
export class Triangles {
  /** Places of the three corners on the screen, in units. */
  readonly screen = new Float64Array(6)
  /** Depths of the corners. */
  readonly depths = new Float64Array(3)
  /** We see its front. The back is seen only of unfinished buildings. */
  front = true
  bucket = 0
  step = 0
  /** Shows the cut through an unfinished building. */
  cut = false
  /** For 2D-HD: where `Digs` keeps the dirt that clings to the chosen model, counted from 1, or 0 for none. */
  dirt = 0
  /** For 2D-HD: it moves leaves. */
  wind: Wind | undefined
  /** `addTo` has added a face that changes by itself, such as a flame. */
  flickers = false
  /** Faces share points. Keep their projections only for the chosen pose and view. */
  private pose = 0
  private readonly projected: Projected[] = []
  private readonly banks: Banks
  private readonly view: View
  private readonly points: Points
  /** Places of the three corners on the map, in units of heights. */
  private readonly corners = new Float64Array(9)
  private readonly edges = new Float64Array(6)
  private data!: Float32Array
  private at = 0

  constructor(stage: Pick<Stage, 'game' | 'banks' | 'view' | 'exact'>) {
    this.banks = stage.banks
    this.view = stage.view
    this.points = new Points(stage)
  }

  /** Choose the model. All of its pieces have the same pose. */
  of(data: Float32Array, at: number, turnPart: number): void {
    this.pose++
    this.data = data
    this.at = at
    this.points.of(data, at, turnPart)
  }

  private leaf(t: number): number {
    const { triangles } = this.banks.models
    const bits = triangles[t + 3]! | 0
    if (!(bits & SOFT)) return 0
    const tile = bits & 255
    const u = Math.min(triangles[t + 4]!, triangles[t + 6]!, triangles[t + 8]!)
    return isLeaf(tile, u) ? tile : 0
  }

  /** A point on a trunk may also be on a moving leaf. Hanging leaves can move by different amounts. */
  private project(number: number, leaf: number, low: number): Projected | undefined {
    const p = (this.projected[number] ??= new Projected())
    if (p.pose === this.pose && p.leaf === leaf && p.low === low) return p
    const { points, view } = this
    points.take(number)
    if (leaf) {
      points.now[13] = low
      this.wind!.swayAt(points.now, leaf === PALM)
    }
    if (!view.locateAt(points.now)) return
    p.pose = this.pose
    p.leaf = leaf
    p.low = low
    p.x = points.x / 2
    p.height = points.height
    p.y = points.y / 2
    p.across = view.found.x
    p.down = view.found.y
    p.depth = view.found.depth
    return p
  }

  /** Work out a triangle of the chosen model. False: nothing of it is seen. */
  take(triangle: number): boolean {
    const { corners, screen, depths, data, at } = this
    const { triangles } = this.banks.models
    const t = 16 * triangle
    const stages = triangles[t + 11]! >> 8
    const stage = data[at + 18]!
    this.cut = stage >= 0 && ((stages >> (stage + 4)) & 1) !== 0
    if (stage >= 0 && !((stages >> stage) & 1)) return false
    const leaf = this.wind && data[at + 27] === 1 ? this.leaf(t) : 0
    // What is in the ground is painted in the order that it has while it stands there
    const deep = deepOf(data[at + 27]!)
    let [sum, highest] = [0, -Infinity]
    for (let i = 0; i < 3; i++) {
      const number = triangles[t + i]! | 0
      const low = leaf === HANGING ? triangles[t + 5 + 2 * i]! : 0
      const p = this.project(number, leaf, low)
      if (!p) return false
      corners[3 * i] = p.x
      corners[3 * i + 1] = p.height
      corners[3 * i + 2] = p.y
      screen[2 * i] = p.across
      screen[2 * i + 1] = p.down
      depths[i] = p.depth
      sum += deep ? this.standing(p, deep) : p.depth
      highest = Math.max(highest, p.height)
    }
    const front =
      (screen[2]! - screen[0]!) * (screen[5]! - screen[1]!) -
      (screen[3]! - screen[1]!) * (screen[4]! - screen[0]!)
    this.front = front > 0
    if (deep && highest < data[at + 2]! + deep) return false
    if (!this.front && stage < 0) return false

    this.bucket = bucketOf(meanOf(sum), -16 * triangles[t + 10]!)
    this.step = STEP.model + (triangles[t + 11]! & 255)
    return true
  }

  private standing(p: Projected, deep: number): number {
    const { view } = this
    return view.locate(2 * p.x, 2 * p.y, p.height + deep) ? view.found.depth : p.depth
  }

  /** The original light. In 2D-HD the card lights the face instead. */
  private light(t: number, bits: number): number {
    const { data, at } = this
    let light = data[at + 19]!
    if (light < 0) {
      light = this.shine(t, bits, data[at + 16]! & BELOW)
      const first = this.depths[0]!
      if (first > DARKER) light = Math.max(light + Math.ceil((DARKER - first) / 256), 1)
    }
    if (bits & BRIGHT && !this.cut) light = Math.max(light, 32)
    return light | 0
  }

  private tile(bits: number): number {
    if (bits & PLAIN && !this.cut) return TILES
    const tile = this.cut ? CUT : bits + (bits & TRIBE_TILE ? this.data[this.at + 17]! : 0)
    if (this.banks.moves[tile & 255]) this.flickers = true
    return (this.banks.shownTiles.image.data as Float32Array)[tile & 255]! | 0
  }

  /**
   * Adds the soft faces of the piece at `at`, or all of them. Each piece still has its own light for flames.
   */
  addTo(list: Sorted, all = false, lamps?: Lamps, at = this.at, frame?: Screen): void {
    const { data, screen, depths, shape } = this
    const { triangles } = this.banks.models
    const first = data[at + 12]!
    const end = first + data[at + 13]!
    const stage = data[at + 18]!
    const cell = Math.floor(data[at + 16]! / CELL)
    const cuts = stage < 0 ? 0 : 1 << (stage + 12)
    // Few faces of a model are soft, and only a building that is not finished shows cuts
    const some = all || cuts ? undefined : this.softOf(first, end)
    const count = some ? some.length : end - first
    for (let i = 0; i < count; i++) {
      const triangle = some ? some[i]! : first + i
      const t = 16 * triangle
      const bits = triangles[t + 3]! | 0
      const isCut = triangles[t + 11]! & cuts
      if (!isCut && (bits & HIDDEN || !(all || bits & SOFT))) continue
      if (!this.take(triangle)) continue
      // A fire beside the picture can still light what is in it.
      const clipped = frame && !(bits & BRIGHT) && outside(screen, frame)
      if (!clipped) list.begin(this.bucket, cell, this.step)
      // Lightning keeps the last face's depths, even offscreen or across a switch to 2D-HD.
      const shines = bits & BRIGHT && !this.cut && BURNING.some(tile => tile === (bits & 255))
      const lit = this.cut ? SIDE : faceOf(triangle, this.points.angle)
      list.light(shines ? SHINES + FLAME : lit, depths[0]!, depths[1]!, depths[2]!)
      if (shines) this.flickers = true
      if (shines && lamps) this.shineOn()
      if (clipped) continue
      // The pointer adds light, except to flames that are already as bright as they can be.
      const light = list.lit
        ? FACE + (shines ? 0 : Math.max(data[at + 19]!, 0))
        : this.light(t, bits)
      const opacity = this.cut ? 1 : bits & GLASS ? PANE : bits & SOFT ? 1 : 0
      // A cut surface shows its whole tile: 0 0, 1 0, 1 1 and in the second half 0 0, 1 1, 0 1
      const second = bits & SECOND ? 1 : 0
      for (let k = 0; k < 3; k++) {
        shape[4 * k] = screen[2 * k]!
        shape[4 * k + 1] = screen[2 * k + 1]!
        const u = k === 0 || (second && k === 2) ? 0 : 1
        const v = k === 2 || (second && k === 1) ? 1 : 0
        shape[4 * k + 2] = this.cut ? u : triangles[t + 4 + 2 * k]!
        shape[4 * k + 3] = this.cut ? v : triangles[t + 5 + 2 * k]!
      }
      const deep = deepOf(data[at + 27]!)
      const sides = deep ? this.cutOff(data[at + 2]! + deep) : 3
      for (let last = 2; last < sides; last++) {
        const entry = list.triangle(this.tile(bits), light, opacity + DIRTY * this.dirt)
        list.cornerOf(entry, 0, shape, 0)
        list.cornerOf(entry, 1, shape, 4 * (last - 1))
        list.cornerOf(entry, 2, shape, 4 * last)
      }
    }
    if (lamps) this.throwLight(lamps, at)
  }

  /** The soft faces among some, by the first of them. Each piece of a model always has the same. */
  private soft = new Map<number, Uint32Array>()
  private softIn: Float32Array | undefined
  private softOf(first: number, end: number): Uint32Array {
    const { triangles } = this.banks.models
    if (this.softIn !== triangles) {
      this.softIn = triangles
      this.soft = new Map()
    }
    let found = this.soft.get(first)
    if (!found) {
      const faces = Array.from({ length: end - first }, (_, i) => first + i)
      found = Uint32Array.from(faces.filter(face => triangles[16 * face + 3]! & SOFT))
      this.soft.set(first, found)
    }
    return found
  }

  /** The corners of the face that is added: place on the screen and on the tile. Cut at the ground it can have four. */
  private readonly shape = new Float64Array(16)
  private readonly whole = new Float64Array(12)

  /** Leaves of the face what is above this height, and says how many corners that has. */
  private cutOff(ground: number): number {
    const { shape, whole, corners } = this
    whole.set(shape.subarray(0, 12))
    let count = 0
    for (let i = 0; i < 3; i++) {
      const next = (i + 1) % 3
      const [here, there] = [corners[3 * i + 1]! - ground, corners[3 * next + 1]! - ground]
      if (here >= 0) shape.set(whole.subarray(4 * i, 4 * i + 4), 4 * count++)
      if (here >= 0 === there >= 0) continue
      const way = here / (here - there)
      for (let k = 0; k < 4; k++)
        shape[4 * count + k] = whole[4 * i + k]! + (whole[4 * next + k]! - whole[4 * i + k]!) * way
      count++
    }
    return count
  }

  /** Place of all flames of the record together, and how many there are. */
  private readonly fire = new Float64Array(4)

  /** The triangle that was worked out last is a flame. */
  private shineOn(): void {
    const { corners: c, fire } = this
    for (let i = 0; i < 3; i++) fire[i]! += (c[i]! + c[i + 3]! + c[i + 6]!) / 3
    fire[3]!++
  }

  /** One light for all flames of the record, whose number is `id`. */
  private throwLight(lamps: Lamps, id: number): void {
    const { fire } = this
    const count = fire[3]!
    if (!count) return
    const lamp = count > MANY ? LAMP.blaze : LAMP.flame
    const [x, height, y] = [fire[0]! / count, fire[1]! / count, fire[2]! / count]
    lamps.add(2 * x, 2 * y, height, lamp, Math.min(count / 8, 1), id)
    fire.fill(0)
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
    const { points, corners: c, edges } = this
    const { triangles } = this.banks.models
    const under = below !== 0 && (bits & LIT_FROM_BELOW) !== 0
    if (!(bits & NORMAL)) {
      const both = triangles[t + 12 + (points.angle >> 9)]!
      return under ? both >> 6 : both & 63
    }
    points.take(triangles[t + 14]! | 0)
    edges[0] = points.x / 2 - c[0]!
    edges[1] = points.height - c[1]!
    edges[2] = points.y / 2 - c[2]!
    points.take(triangles[t + 15]! | 0)
    edges[3] = points.x / 2 - c[0]!
    edges[4] = points.height - c[1]!
    edges[5] = points.y / 2 - c[2]!
    return this.banks.lightOf(edges, under)
  }
}

/** All three corners are past one edge. Leave a unit for rounding on the card. */
function outside(p: Float64Array, { width, height }: Screen): boolean {
  return (
    (p[0]! < -1 && p[2]! < -1 && p[4]! < -1) ||
    (p[0]! > width + 1 && p[2]! > width + 1 && p[4]! > width + 1) ||
    (p[1]! < -1 && p[3]! < -1 && p[5]! < -1) ||
    (p[1]! > height + 1 && p[3]! > height + 1 && p[5]! > height + 1)
  )
}
