import { type Game, MOST_OBJECTS as IDS } from '../../bridge/game.ts'
import type { Part } from '../parts.ts'
import { offsets } from './banks.ts'
import type { Stage } from './stage.ts'
import { twice } from './twice.ts'
import { cellOf, REACH } from './view.ts'

const CELLS = 128
/** Numbers of a frame. */
export const FRAME = 6
/** Farther than this in a turn is a jump: three cells. The shots of spells fly 1400. */
const JUMP = 1536

/** `draw_type.kind` */
export const [EFFECT, MODEL, STAGED, PERSON, DEBRIS, INSECTS, LINKED, FROM_BELOW] = [
  1, 3, 4, 10, 12, 13, 14, 15,
] as const
export const [TORNADO, BOLT, SWAMP] = [17, 18, 19] as const
/** The original draws these where they are, and all others one step behind, as bits. */
const AT_PLACE = (1 << DEBRIS) | (1 << INSECTS) | (1 << FROM_BELOW) | (1 << TORNADO) | (1 << BOLT)
/** `object.render_flags` */
const [HIDDEN, UPRIGHT, OWN_SCALE] = [0x10, 0x20, 0x200]
/** Fields of a model without a name in the record `object`. */
const [SCALE, TILT, ROLL] = [0x68, 0x6c, 0x6e]
/** See `Things.crowd`, and the seconds in which it comes or goes. */
const [CROWD, FOLLOWS] = [[800, 1200], 1] as const
/** `object.class` of sparks and the like. Their records are used again in the same turn. */
const SPARK = 7
/** `object.model` of the dust that fighting people raise, and of eight puffs so many are left out in a crowd. */
const [DUST, TOO_MANY] = [3, 6]
/** `object.flags3`: moves smoothly between two turns. */
const SMOOTH = 0x100
/** `level_flags`: only cells with the flag are seen. */
const FOG = 4
const SEEN = 8

/**
 * The objects around the camera, in the order in which the original visits them: cell by cell,
 * and in a cell from the last arrived to the first. And where all objects were and are going,
 * for pictures between two turns.
 */
export class Things {
  count = 0
  /** So many of them are people. */
  private people = 0
  /** In an array, because a fraction in a field is garbage. */
  private readonly much = new Float64Array(1)
  /** Address of the object, its id, how it is drawn, its draw type's address, and `cellOf`. */
  address = new Int32Array(512)
  id = new Uint16Array(512)
  kind = new Uint8Array(512)
  type = new Int32Array(512)
  cell = new Uint16Array(512)
  /** See `frame`. */
  private frames = new Float32Array(512 * FRAME)
  /** Works out the frames of those whom the graphics card has placed. */
  private owed: (() => void) | undefined
  /** Counts up whenever the list was made anew, or what is in it has gone on. */
  version = 0
  /** Counts up after each turn, and if somebody else is there or in another cell. Most ticks change neither. */
  moves = 0
  private hasMoved = false

  /** By id: where the object is at the end of the shown turn, and its way in that turn. */
  readonly x = new Float32Array(IDS)
  readonly y = new Float32Array(IDS)
  readonly height = new Float32Array(IDS)
  readonly angle = new Float32Array(IDS)
  readonly dx = new Float32Array(IDS)
  readonly dy = new Float32Array(IDS)
  readonly dheight = new Float32Array(IDS)
  readonly dangle = new Float32Array(IDS)
  /** The same for models: tilt, roll, and their own scale, or 0 for that of the model. */
  readonly tilt = new Float32Array(IDS)
  readonly roll = new Float32Array(IDS)
  readonly scale = new Float32Array(IDS)
  readonly dtilt = new Float32Array(IDS)
  readonly droll = new Float32Array(IDS)
  readonly dscale = new Float32Array(IDS)

  /** The offsets of the fields of an object. */
  readonly at
  private readonly game: Game
  private readonly isDrawn: ((column: number, row: number) => boolean) | undefined
  private readonly types: number
  /** Class, model and address of the object whose place is known. */
  private readonly known = new Int32Array(IDS)
  /** How many turns it has seen, up to 255 and from 0 again. */
  private readonly age = new Uint8Array(IDS)
  /** The turn whose places these are. */
  shownTurn = 0
  /** No turn has come since: everything stands, for example in a pause. */
  stands = false
  /** Turns that the engine is ahead of the places here: 1 for a moment after each turn, with a crowd for up to two ticks. */
  ahead = 0
  private stale = true
  /** The same things are there, but their animations have gone on. */
  private goesOn = false
  /** So many were in the game after the last tick. */
  private objects = 0
  private cellX = 0
  private cellY = 0
  private readonly around = circle(REACH)

  /**
   * `isDrawn` can leave out cells, counted from the camera's, for exact pictures. Those also move only
   * what the original moves between two turns.
   */
  constructor(game: Game, isDrawn?: (column: number, row: number) => boolean) {
    this.game = game
    this.isDrawn = isDrawn
    this.at = offsets(game, 'object')
    this.types = game.engine.address('draw_types')
  }

  /**
   * How much of a crowd is around the camera: 0 up to 800 people, 1 from 1200 on. There people lose little things that
   * nobody misses among so many, and they fade, so that nobody sees them go.
   */
  get crowd(): number {
    return this.much[0]!
  }

  /** A picture comes so many seconds after the last one. The crowd follows slowly, or things would jump with the camera. */
  follow(dt: number): void {
    const { much, people } = this
    const wanted = Math.min(Math.max((people - CROWD[0]) / (CROWD[1] - CROWD[0]), 0), 1)
    const most = dt / FOLLOWS
    much[0] = Math.min(Math.max(wanted, much[0]! - most), much[0]! + most)
  }

  /**
   * Counts up three times in a turn, and once in a whole crowd (`crowd` 1). What many people make dear, and what nobody
   * sees move from picture to picture, is only done then. With 60 pictures a second or more that is never in the one
   * after a turn, which has most to do.
   */
  beat(turnPart: number): number {
    const early = Number(turnPart >= 0.2)
    // A crowd is shown a tick later, and the engine works on the next turn from about the middle of this one on
    if (this.crowd === 1) return 3 * (this.shownTurn + early)
    return 3 * this.shownTurn + early + Number(turnPart >= 0.5) + Number(turnPart >= 0.8)
  }

  /** A new mission: forget all places. */
  mission(): void {
    this.known.fill(0)
    this.much[0] = 0
    this.shownTurn = -1
    this.turn()
  }

  /** The engine has moved on. */
  tick(): void {
    this.ahead = this.game.state.turn - this.shownTurn
    const { object_count, secondary_object_count } = this.game.globals
    const many = object_count + secondary_object_count
    // Between two turns a click can make something, such as a plan
    const isNew = !this.ahead && many !== this.objects
    this.objects = many
    // In a crowd what a turn has changed can wait for `turn`. It follows a tick later, and makes the list anew
    if (this.crowd === 1 && !isNew) this.goesOn = true
    else this.stale = true
  }

  /** The list stays, only who does not exist any more is nothing. */
  private forgetGone(): void {
    const { count, id, address, kind, known } = this
    const { data } = this.game.engine
    const table = this.game.globals.object_by_id
    for (let i = 0; i < count; i++) {
      const at = address[i]!
      const isSame = data.getUint32(table + 4 * id[i]!, true) === at
      if (!isSame || known[id[i]!] !== this.keyOf(at)) kind[i] = 0
    }
  }

  /** The shown time has reached the last turn: take over where everything goes. */
  turn(): void {
    const { turn } = this.game.state
    if (turn === this.shownTurn) return this.stand()
    this.stands = false
    const several = turn - this.shownTurn > 1
    this.shownTurn = turn
    this.ahead = 0
    const { data } = this.game.engine
    const table = this.game.globals.object_by_id
    for (let id = 1, end = this.game.objects; id < end; id++) {
      const address = data.getUint32(table + 4 * id, true)
      if (address) this.take(id, address, several)
      else this.known[id] = 0
    }
    this.stale = this.hasMoved = true
  }

  /** No turn was played, as in a pause: everything stays at the end of its way. */
  private stand(): void {
    this.stands = true
    const { dx, dy, dheight, dangle, dtilt, droll, dscale } = this
    for (const way of [dx, dy, dheight, dangle, dtilt, droll, dscale]) way.fill(0)
    this.stale = this.hasMoved = true
  }

  /** Where an object is shown, found by `locate`. An array, because fractions in fields are garbage. */
  private readonly shown = new Float64Array(3)
  get shownX(): number {
    return this.shown[0]!
  }
  get shownY(): number {
    return this.shown[1]!
  }
  get shownHeight(): number {
    return this.shown[2]!
  }

  /** Finds the place of an object between two turns. The original cuts its way to whole units. */
  locate(id: number, turnPart: number, exact: boolean): void {
    const back = turnPart - 1
    const { dx, dy, dheight, shown } = this
    shown[0] = this.x[id]! + (exact ? cut(dx[id]!, turnPart) : dx[id]! * back)
    shown[1] = this.y[id]! + (exact ? cut(dy[id]!, turnPart) : dy[id]! * back)
    shown[2] = this.height[id]! + (exact ? cut(dheight[id]!, turnPart) : dheight[id]! * back)
  }

  /**
   * A layer has painted the picture of a thing here, in units. The pointer finds it by that. `share` is
   * its size compared with the original's.
   */
  painted(
    i: number,
    x: number,
    y: number,
    width: number,
    height: number,
    bucket: number,
    share: number
  ): void {
    const { frames: frame } = this
    const at = FRAME * i
    frame[at] = x
    frame[at + 1] = y
    frame[at + 2] = width
    frame[at + 3] = height
    frame[at + 4] = bucket
    frame[at + 5] = share
  }

  /** Where each person or effect was painted last, see `painted`. */
  get frame(): Float32Array {
    const { owed } = this
    this.owed = undefined
    owed?.()
    return this.frames
  }

  /** Some frames are only worked out if somebody asks for them in this picture: this does it. */
  owe(frames: () => void): void {
    this.owed = frames
  }

  /** A new picture begins. */
  clear(): void {
    this.owed = undefined
    this.frames.fill(0, 0, FRAME * this.count)
  }

  /** Make the list for the cell under the camera, if something has changed. */
  gather(cellX: number, cellY: number): void {
    if (!this.stale && cellX === this.cellX && cellY === this.cellY) {
      if (this.goesOn) this.version++
      // In a crowd a turn is played in parts, and not only in ticks
      if (this.goesOn || (this.ahead && this.crowd === 1)) this.forgetGone()
      this.goesOn = false
      return
    }
    this.stale = this.goesOn = false
    this.cellX = cellX
    this.cellY = cellY
    this.version++
    const before = this.count
    this.count = this.people = 0
    const { game, at, around, types, isDrawn } = this
    const { data, bytes } = game.engine
    const cells = game.state.cells
    const table = game.globals.object_by_id
    const missing = TOO_MANY * this.crowd
    const fog = bytes[game.engine.address('level_flags')]! & FOG
    for (let i = 0; i < around.length; i += 2) {
      const column = (cellX + around[i]! + CELLS) & (CELLS - 1)
      const row = (cellY + around[i + 1]! + CELLS) & (CELLS - 1)
      const cell = cells + (row * CELLS + column) * 16
      let id = data.getUint16(cell + FIRST_OBJECT, true)
      const number = cellOf(around[i]!, around[i + 1]!)
      if (!id || (fog && !(bytes[cell]! & SEEN))) continue
      if (isDrawn && !isDrawn(around[i]!, around[i + 1]!)) continue
      for (let left = IDS; id && left; left--) {
        let address = data.getUint32(table + 4 * id, true)
        if (!address) break
        const next = data.getUint16(address + at.cell_next, true)
        let type = types + bytes[address + at.draw_type]! * DRAW_TYPE
        let kind = bytes[type]!
        const isOut =
          id % 8 < missing &&
          bytes[address + at.class] === SPARK &&
          bytes[address + at.model] === DUST
        if (!isOut && !(data.getUint16(address + at.render_flags, true) & HIDDEN)) {
          if (kind === LINKED) {
            // Shows the model of another object, for example of a vehicle that carries it
            id = data.getUint16(address + LINK, true)
            address = id && data.getUint32(table + 4 * id, true)
            if (address) type = types + bytes[address + at.draw_type]! * DRAW_TYPE
            kind = MODEL
          }
          if (address && kind) this.add(id, address, kind, type, number)
        }
        id = next
      }
    }
    if (this.hasMoved || this.count !== before) this.moves++
    this.hasMoved = false
  }

  private add(id: number, address: number, kind: number, type: number, cell: number): void {
    if (this.known[id] !== this.keyOf(address) || this.hasJumped(id, address)) {
      this.take(id, address, false)
      this.hasMoved = true
    }
    if (this.count === this.id.length) this.grow()
    const i = this.count++
    if (kind === PERSON) this.people++
    if (this.address[i] !== address || this.cell[i] !== cell || this.kind[i] !== kind)
      this.hasMoved = true
    this.id[i] = id
    this.address[i] = address
    this.kind[i] = kind
    this.type[i] = type
    this.cell[i] = cell
  }

  private keyOf(address: number): number {
    const { data } = this.game.engine
    return data.getUint16(address + this.at.class, true) + (address << 8)
  }

  /** Another object with the same id, or put somewhere else. */
  private hasJumped(id: number, address: number): boolean {
    const { at } = this
    const { data } = this.game.engine
    const x = data.getUint16(address + at.x, true)
    const y = data.getUint16(address + at.y, true)
    return (
      Math.abs(shortest(x - this.x[id]!)) > 2 * JUMP ||
      Math.abs(shortest(y - this.y[id]!)) > 2 * JUMP
    )
  }

  /**
   * An object is drawn on its way from where we have shown it last to its place. The original goes by
   * the velocity instead, so all that it moves without one jumps there: stones that rise, trees that
   * grow, buildings that shake, shots, sparks. What is new comes by its velocity here too.
   */
  private take(id: number, address: number, several: boolean): void {
    const { at } = this
    const { data, bytes } = this.game.engine
    const key = this.keyOf(address)
    const kind = bytes[this.types + bytes[address + at.draw_type]! * DRAW_TYPE]!
    const atPlace = (AT_PLACE >> kind) & 1
    let x = data.getUint16(address + at.x, true)
    let y = data.getUint16(address + at.y, true)
    let height = data.getInt16(address + at.height, true)
    let angle = data.getUint16(address + at.angle, true)
    let dx = data.getInt16(address + at.velocity_x, true)
    let dy = data.getInt16(address + at.velocity_y, true)
    let dheight = data.getInt16(address + at.velocity_height, true)
    let dangle = data.getInt16(address + at.angle_change, true)
    const age = bytes[address + at.counter]!
    const isNew =
      this.known[id] !== key ||
      (bytes[address + at.class] === SPARK && age < this.age[id]! && this.age[id]! < 200)
    if (atPlace && isNew) dx = dy = dheight = dangle = 0
    else if (!atPlace && !(data.getUint32(address + at.flags3, true) & SMOOTH)) {
      // The original leaves these one step behind
      ;[x, y, height, angle] = [x - dx, y - dy, height - dheight, angle - dangle]
      dx = dy = dheight = dangle = 0
    }
    const aside = this.game.asides?.get(id)
    if (aside) [x, y, height] = [x + aside.x, y + aside.y, height + aside.height]
    if (!isNew && (several || atPlace || !this.isDrawn)) {
      dx = shortest(x - this.x[id]!)
      dy = shortest(y - this.y[id]!)
      dheight = height - this.height[id]!
      dangle = turnOf(angle - this.angle[id]!)
      if (Math.abs(dx) > JUMP || Math.abs(dy) > JUMP) dx = dy = dheight = dangle = 0
    }
    this.takeBody(id, address, kind, isNew)
    this.known[id] = key
    this.age[id] = age
    this.x[id] = x
    this.y[id] = y
    this.height[id] = height
    this.angle[id] = angle
    this.dx[id] = dx
    this.dy[id] = dy
    this.dheight[id] = dheight
    this.dangle[id] = dangle
  }

  /** How a model stands, and how large it is. */
  private takeBody(id: number, address: number, kind: number, isNew: boolean): void {
    if (kind !== MODEL && kind !== STAGED && kind !== FROM_BELOW) return
    const { data } = this.game.engine
    const flags = data.getUint16(address + this.at.render_flags, true)
    const tilt = flags & UPRIGHT ? 0 : data.getInt16(address + TILT, true)
    const roll = flags & UPRIGHT ? 0 : data.getInt16(address + ROLL, true)
    const own = kind === MODEL && flags & OWN_SCALE
    const scale = own ? data.getUint32(address + SCALE, true) / 256 : 0
    const goesOn = !isNew && !this.isDrawn
    this.dtilt[id] = goesOn ? turnOf(tilt - this.tilt[id]!) : 0
    this.droll[id] = goesOn ? turnOf(roll - this.roll[id]!) : 0
    this.dscale[id] = goesOn && scale && this.scale[id] ? scale - this.scale[id]! : 0
    this.tilt[id] = tilt
    this.roll[id] = roll
    this.scale[id] = scale
  }

  private grow(): void {
    this.address = twice(this.address)
    this.id = twice(this.id)
    this.kind = twice(this.kind)
    this.type = twice(this.type)
    this.cell = twice(this.cell)
    this.frames = twice(this.frames)
  }
}

/** `cell.first_object`, `draw_type`, and the id that an object of kind LINKED shows. */
const [FIRST_OBJECT, DRAW_TYPE, LINK] = [6, 11, 0x68]

/** Way that is left, a hair more than calculated because 40 * 0.3 may give 11.99999. */
const cut = (way: number, part: number) => Math.trunc(way * part + Math.sign(way) * 1e-6) - way

/** Shortest way from one angle to another. */
const turnOf = (way: number) => ((way + 3072) & 2047) - 1024

/** Shortest way on the round map. */
export const shortest = (way: number) => ((Math.round(way) + 0x8000) & 0xffff) - 0x8000

/** Cells of a circle, row by row: x and y of each. */
function circle(radius: number): Int8Array {
  const cells: number[] = []
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius) cells.push(x, y)
  }
  return Int8Array.from(cells)
}

/** Prepares what the other layers draw. First of all layers. */
export function objects({ banks, sorted, things, view }: Stage): Part {
  return {
    mission() {
      banks.load()
      things.mission()
      return banks.loadInsect()
    },
    tick() {
      banks.moveTiles()
      things.tick()
    },
    turn: () => things.turn(),
    draw({ dt }) {
      things.gather(view.cell.value.x, view.cell.value.y)
      things.follow(dt)
      things.clear()
      sorted.clear()
    },
  }
}
