import type { Game } from '../../game/game.ts'
import type { Part } from '../parts.ts'
import { offsets } from './banks.ts'
import type { Stage } from './stage.ts'
import { twice } from './twice.ts'
import { cellOf, REACH } from './view.ts'

const CELLS = 128
/** Numbers of a frame. */
export const FRAME = 6
/** Ids of objects are smaller than this. */
const IDS = 2000
/** Farther than this in a turn is a jump: two cells. */
const JUMP = 1024

/** `draw_type.kind` */
export const [EFFECT, MODEL, STAGED, PERSON, DEBRIS, INSECTS, LINKED, FROM_BELOW] = [
  1, 3, 4, 10, 12, 13, 14, 15,
] as const
export const [TORNADO, BOLT, SWAMP] = [17, 18, 19] as const
/** The original draws these where they are, and all others one step behind, as bits. */
const AT_PLACE = (1 << DEBRIS) | (1 << INSECTS) | (1 << FROM_BELOW) | (1 << TORNADO) | (1 << BOLT)
/** `object.render_flags` */
const HIDDEN = 0x10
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
  /** Address of the object, its id, how it is drawn, its draw type's address, and `cellOf`. */
  address = new Int32Array(512)
  id = new Uint16Array(512)
  kind = new Uint8Array(512)
  type = new Int32Array(512)
  cell = new Uint16Array(512)
  /** Where a person or effect was painted last, see `painted`. */
  frame = new Float32Array(512 * FRAME)
  /** Counts up whenever the list was made anew. */
  version = 0

  /** By id: where the object is at the end of the shown turn, and its way in that turn. */
  readonly x = new Float32Array(IDS)
  readonly y = new Float32Array(IDS)
  readonly height = new Float32Array(IDS)
  readonly angle = new Float32Array(IDS)
  readonly dx = new Float32Array(IDS)
  readonly dy = new Float32Array(IDS)
  readonly dheight = new Float32Array(IDS)
  readonly dangle = new Float32Array(IDS)

  /** The offsets of the fields of an object. */
  readonly at
  private readonly game: Game
  private readonly isDrawn: ((column: number, row: number) => boolean) | undefined
  private readonly types: number
  /** Class, model and address of the object whose place is known. */
  private readonly known = new Int32Array(IDS)
  /** The turn whose places these are. */
  shownTurn = 0
  /** No turn has come since: everything stands, for example in a pause. */
  stands = false
  /** Turns that the rules are ahead of the places here: 1 for a moment after each turn. */
  ahead = 0
  private stale = true
  private cellX = 0
  private cellY = 0
  private readonly around = circle(REACH)

  /** `isDrawn` can leave out cells, counted from the camera's. */
  constructor(game: Game, isDrawn?: (column: number, row: number) => boolean) {
    this.game = game
    this.isDrawn = isDrawn
    this.at = offsets(game, 'object')
    this.types = game.rules.address('draw_types')
  }

  /** A new mission: forget all places. */
  mission(): void {
    this.known.fill(0)
    this.shownTurn = -1
    this.turn()
  }

  /** The rules have moved on. */
  tick(): void {
    this.stale = true
    this.ahead = this.game.state.turn - this.shownTurn
  }

  /** The shown time has reached the last turn: take over where everything goes. */
  turn(): void {
    const { turn } = this.game.state
    if (turn === this.shownTurn) return this.stand()
    this.stands = false
    const several = turn - this.shownTurn > 1
    this.shownTurn = turn
    this.ahead = 0
    const { data } = this.game.rules
    const table = this.game.globals.object_by_id
    for (let id = 1; id < IDS; id++) {
      const address = data.getUint32(table + 4 * id, true)
      if (address) this.take(id, address, several)
      else this.known[id] = 0
    }
    this.stale = true
  }

  /** No turn was played, as in a pause: everything stays at the end of its way. */
  private stand(): void {
    this.stands = true
    for (const way of [this.dx, this.dy, this.dheight, this.dangle]) way.fill(0)
    this.stale = true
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
    const { frame } = this
    const at = FRAME * i
    frame[at] = x
    frame[at + 1] = y
    frame[at + 2] = width
    frame[at + 3] = height
    frame[at + 4] = bucket
    frame[at + 5] = share
  }

  /** A new picture begins. */
  clear(): void {
    this.frame.fill(0, 0, FRAME * this.count)
  }

  /** Make the list for the cell under the camera, if something has changed. */
  gather(cellX: number, cellY: number): void {
    if (!this.stale && cellX === this.cellX && cellY === this.cellY) return
    this.stale = false
    this.cellX = cellX
    this.cellY = cellY
    this.version++
    this.count = 0
    const { game, at, around, types, isDrawn } = this
    const { data, bytes } = game.rules
    const cells = game.state.cells
    const table = game.globals.object_by_id
    const fog = bytes[game.rules.address('level_flags')]! & FOG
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
        if (!(data.getUint16(address + at.render_flags, true) & HIDDEN)) {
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
  }

  private add(id: number, address: number, kind: number, type: number, cell: number): void {
    if (this.known[id] !== this.keyOf(address) || this.hasJumped(id, address)) {
      this.take(id, address, false)
    }
    if (this.count === this.id.length) this.grow()
    const i = this.count++
    this.id[i] = id
    this.address[i] = address
    this.kind[i] = kind
    this.type[i] = type
    this.cell[i] = cell
  }

  private keyOf(address: number): number {
    const { data } = this.game.rules
    return data.getUint16(address + this.at.class, true) + (address << 8)
  }

  /** Another object with the same id, or put somewhere else. */
  private hasJumped(id: number, address: number): boolean {
    const { at } = this
    const { data } = this.game.rules
    const x = data.getUint16(address + at.x, true)
    const y = data.getUint16(address + at.y, true)
    return (
      Math.abs(shortest(x - this.x[id]!)) > 2 * JUMP ||
      Math.abs(shortest(y - this.y[id]!)) > 2 * JUMP
    )
  }

  /**
   * An object is drawn on its way from the place before its last turn to its place. Its
   * velocity says how far that was. If several turns were played at once, or the original does
   * not blend it, the way starts where we have shown it last.
   */
  private take(id: number, address: number, several: boolean): void {
    const { at } = this
    const { data, bytes } = this.game.rules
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
    if (atPlace && this.known[id] !== key) dx = dy = dheight = dangle = 0
    else if (!atPlace && !(data.getUint32(address + at.flags3, true) & SMOOTH)) {
      // The original leaves these one step behind
      ;[x, y, height, angle] = [x - dx, y - dy, height - dheight, angle - dangle]
      dx = dy = dheight = dangle = 0
    } else if ((several || atPlace) && this.known[id] === key) {
      dx = shortest(x - this.x[id]!)
      dy = shortest(y - this.y[id]!)
      dheight = height - this.height[id]!
      dangle = ((angle - this.angle[id]! + 3072) & 2047) - 1024
      if (Math.abs(dx) > JUMP || Math.abs(dy) > JUMP) dx = dy = dheight = dangle = 0
    }
    this.known[id] = key
    this.x[id] = x
    this.y[id] = y
    this.height[id] = height
    this.angle[id] = angle
    this.dx[id] = dx
    this.dy[id] = dy
    this.dheight[id] = dheight
    this.dangle[id] = dangle
  }

  private grow(): void {
    this.address = twice(this.address)
    this.id = twice(this.id)
    this.kind = twice(this.kind)
    this.type = twice(this.type)
    this.cell = twice(this.cell)
    this.frame = twice(this.frame)
  }
}

/** `cell.first_object`, `draw_type`, and the id that an object of kind LINKED shows. */
const [FIRST_OBJECT, DRAW_TYPE, LINK] = [6, 11, 0x68]

/** Way that is left, a hair more than calculated because 40 * 0.3 may give 11.99999. */
const cut = (way: number, part: number) => Math.trunc(way * part + Math.sign(way) * 1e-6) - way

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
    draw() {
      things.gather(view.cell.value.x, view.cell.value.y)
      things.clear()
      sorted.clear()
    },
  }
}
