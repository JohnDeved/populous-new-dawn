import type { Game } from '../../bridge/game.ts'
import { offsets } from './banks.ts'
import { CELL_SIZE, FINE } from './bake.ts'
import { MAP } from './ground.ts'

/** Marks on the whole map, and in a cell. More push out the oldest. */
const [MARKS, MOST] = [0x10000, 1500]
/**
 * All marks together last for so many turns at the least. Thousands of people would push each one out again after a few,
 * so then only some of their steps leave any, at the least one of so many.
 */
const [LASTS, FEWEST] = [60, 32]
/** A path looks different with this part of its marks more or less, but not for so few. */
const [WORN_BY, FEW] = [0.25, 16]
/** `next` of a mark that is not used, and of the last one of its cell. */
const [UNUSED, LAST] = [-1, -2]
const CELLS = MAP * MAP
/** A person leaves four marks side by side, in units of the map. */
const MARK = 16
/** Units of the map in a pixel of the finest picture of a cell. */
const PIXEL = CELL_SIZE / FINE
/** Bytes of a mark and of the list of a cell in the original's memory. */
const [MARK_SIZE, LIST_SIZE] = [8, 10]

/**
 * Where people have walked (004bf630). Nothing in the engine depends on it. Every cell has a list
 * of its marks, the oldest first.
 */
export class Footprints {
  /** The oldest and the newest mark of each cell. A new newest one means new marks. */
  private readonly first = new Int32Array(CELLS)
  readonly last = new Int32Array(CELLS)
  private readonly next = new Int32Array(MARKS)
  /** x and 65536 * y of each mark. */
  private readonly place = new Uint32Array(MARKS)
  /**
   * How many marks lie on each of the FINE * FINE pixels of a cell. Nothing for cells where nobody
   * has walked. A list has up to 1,500 marks, too many to count them for each picture of the cell.
   */
  readonly onPixels: (Uint16Array | undefined)[] = Array.from({ length: CELLS }, () => undefined)
  private readonly count = new Uint16Array(CELLS)
  /** So many have come or gone in each cell since `wears` said yes. */
  private readonly other = new Uint32Array(CELLS)
  /** The rows of pixels in each cell where marks have come or gone, as bits. The painter clears them. */
  readonly rows = new Uint32Array(CELLS)
  private cursor = 0
  /** Only each of so many steps leaves marks, the steps so far, and the turn in which the ring began anew. */
  private thinned = 1
  private steps = 0
  private begun = 0
  private readonly game: Game

  constructor(game: Game) {
    this.game = game
    const at = offsets(game, 'object')
    game.events.on('add_footprints', person => {
      if (this.steps++ % this.thinned) return
      const x = game.engine.data.getUint16(person + at.x, true)
      const y = game.engine.data.getUint16(person + at.y, true)
      this.add(x, y)
      this.add(x - MARK, y)
      this.add(x - MARK, y - MARK)
      this.add(x, y - MARK)
    })
    this.clear()
  }

  /** A new mission has none. A saved moment of the original holds its own. */
  mission(): void {
    this.clear()
    const { engine, globals } = this.game
    const { res_array_5: marks, res_array_6: lists, footprint_cursor } = globals
    if (!marks || !lists) return
    for (let i = 0; i < MARKS; i++) {
      this.place[i] = engine.data.getUint32(marks + i * MARK_SIZE, true)
      this.next[i] = engine.data.getInt32(marks + i * MARK_SIZE + 4, true)
    }
    for (let i = 0; i < CELLS; i++) {
      this.last[i] = engine.data.getInt32(lists + i * LIST_SIZE, true)
      this.first[i] = engine.data.getInt32(lists + i * LIST_SIZE + 4, true)
      this.count[i] = engine.data.getUint16(lists + i * LIST_SIZE + 8, true)
    }
    this.cursor = footprint_cursor
    // The ring goes on in the middle, so its first round says nothing
    this.begun = Infinity
    for (const first of this.first)
      for (let mark = first; mark >= 0; mark = this.next[mark]!) this.lay(this.place[mark]!, 1)
  }

  /** Whether the path in a cell is clearly more or less worn than when this said yes the last time. */
  wears(cell: number): boolean {
    if (this.other[cell]! < Math.max(WORN_BY * this.count[cell]!, FEW)) return false
    this.other[cell] = 0
    return true
  }

  clear(): void {
    this.first.fill(-1)
    this.last.fill(-1)
    this.next.fill(UNUSED)
    this.count.fill(0)
    this.other.fill(0)
    // All rows, or a cell that was painted before would keep old marks in those where nobody walks again
    this.rows.fill(0xffffffff)
    this.onPixels.fill(undefined)
    this.cursor = this.steps = 0
    this.thinned = 1
    this.begun = this.game.state.turn
  }

  /** One mark. It takes the place of the oldest one, on the map or in a full cell (004bf740). */
  private add(x: number, y: number): void {
    const { first, last, next, place, count } = this
    const cell = cellOf(x, y)
    let mark = this.cursor
    this.cursor = (mark + 1) % MARKS
    if (!this.cursor) this.thin()
    if (count[cell]! >= MOST) mark = first[cell]!
    if (next[mark] !== UNUSED) {
      const old = cellOf(place[mark]!, place[mark]! >> 16)
      if (first[old] === last[old]) first[old] = last[old] = -1
      else {
        mark = first[old]!
        first[old] = next[mark]!
      }
      count[old]!--
      this.lay(place[mark]!, -1)
    }
    place[mark] = (x & 0xffff) | (y << 16)
    next[mark] = LAST
    if (last[cell]! < 0) first[cell] = mark
    else next[last[cell]!] = mark
    last[cell] = mark
    count[cell]!++
    this.lay(place[mark]!, 1)
  }

  /** All marks have been used once more. */
  private thin(): void {
    const { turn } = this.game.state
    const took = turn - this.begun
    const steps = took > 0 ? (this.thinned * LASTS) / took : 1
    this.thinned = Math.min(Math.max(Math.round(steps), 1), FEWEST)
    this.begun = turn
  }

  /** One mark more or less on its pixel. */
  private lay(place: number, more: number): void {
    const x = Math.floor((place & (CELL_SIZE - 1)) / PIXEL)
    const y = Math.floor(((place >>> 16) & (CELL_SIZE - 1)) / PIXEL)
    const cell = cellOf(place, place >> 16)
    this.other[cell]!++
    this.rows[cell]! |= 1 << y
    const pixels = (this.onPixels[cell] ??= new Uint16Array(FINE * FINE))
    pixels[y * FINE + x]! += more
  }
}

const cellOf = (x: number, y: number) => ((x >> 9) & 127) + ((y >> 9) & 127) * MAP
