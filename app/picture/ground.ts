/**
 * What the shaders know about the ground: the corners of all cells, now and one turn ago.
 * A copy of the game's memory, made once per turn.
 */
import { floor, int, ivec2, mix, mod, textureLoad, uniform, vec2 } from 'three/tsl'
import { DataTexture, FloatType, type Node, RGBAFormat } from 'three/webgpu'
import type { Game } from '../../bridge/game.ts'
import type { Files } from '../parts.ts'
import { needed } from './colours.ts'

/** Cells along each side of the map. */
export const MAP = 128
const CELLS = MAP * MAP
/** Bytes of a cell, and where its parts are. */
const [CELL, HEIGHT, BUILDING, CATEGORY, SHADE] = [16, 4, 8, 12, 14]
/** Bits of a cell's flags. */
const [CROSSED, FOOTPRINT, FOLLOWED, BLOCKED, MARKED] = [1, 0x200, 0x20000, 0x80000, 0x100000]
/** Bytes of a terrain category; bits of its first, and of its last byte. */
const CATEGORY_SIZE = 14
const [ALL_LAND, ALL_SEA, COAST, CORNER_IS_LAND] = [1, 2, 0x3c, 0x80]
/** `object.model` of a Vault. */
export const VAULT = 18
/** Bit of `level_flags`: cells nobody has seen are dark. */
const FOG = 4

/** Bits in the table `cells`. */
export const BIT = {
  /** The cell is cut from its right to its lower corner, not from upper left to lower right. */
  crossed: 1,
  /** A building stands on this corner: the land is painted a bit earlier. */
  footprint: 2,
  /** Models on this cell follow the ground. */
  followed: 4,
  /** Open sea, with the texture of the water. */
  sea: 8,
  /** The whole cell is under a building or a Stone Head: painted earlier too. */
  under: 16,
}

export class Ground {
  /** Way from the turn before the shown one to the shown one, 0 to 1. */
  readonly part = uniform(1)
  /** Height and light of each corner now, then the same one turn ago. Waves included. */
  private readonly corners = table()
  /** Bits, height of the map without waves, now and one turn ago, and the shade of what stands there. */
  private readonly cells = table()
  /** Another number after each turn that has changed the land. The sea always moves, and does not count. */
  version = 0
  /** Some of the land is on its way in the shown turn. */
  moves = false
  /** Two samples of it make a wave. */
  private waves: Uint8Array = new Uint8Array()

  private readonly game: Game
  private readonly files: Files

  constructor(game: Game, files: Files) {
    this.game = game
    this.files = files
  }

  mission(wholeFeet = false, sinks = false): void {
    this.waves = needed(this.files, 'data/watdisp.dat')
    this.turn(wholeFeet, sinks)
    this.turn(wholeFeet, sinks)
  }

  /**
   * The memory holds a new turn: what was now is before. `wholeFeet`: the ground under a building or a
   * Stone Head never covers its foot. In the original it does from some sides. `sinks`: nor that of a Vault that
   * sinks, because what is under the ground is cut away.
   */
  turn(wholeFeet = false, sinks = false): void {
    const { game, waves } = this
    const { bytes, data } = game.engine
    const start = game.state.cells
    const categories = game.engine.address('terrain_categories')
    const fog = this.fog
    const turn = (game.state.turn & 255) * 257
    const corners = this.corners.image.data as Float32Array
    const cells = this.cells.image.data as Float32Array
    let [isOld, moves] = [true, false]
    for (let i = 0; i < CELLS; i++) {
      const cell = start + CELL * i
      const flags = data.getUint32(cell, true)
      const category = categories + (bytes[cell + CATEGORY]! & 15) * CATEGORY_SIZE
      const kind = bytes[category]!
      const land =
        kind & ALL_LAND || (kind & COAST && bytes[category + CATEGORY_SIZE - 1]! & CORNER_IS_LAND)
      let height = data.getInt16(cell + HEIGHT, true)
      const at = 4 * i
      corners[at + 2] = corners[at]!
      corners[at + 3] = corners[at + 1]!
      const bits =
        (flags & CROSSED ? BIT.crossed : 0) |
        (hasFootprint(flags) ? BIT.footprint : 0) |
        (wholeFeet &&
        (flags & BLOCKED || hasFootprint(flags) || (sinks && this.isVault(flags, cell)))
          ? BIT.under
          : 0) |
        (flags & FOLLOWED ? BIT.followed : 0) |
        (kind & ALL_SEA && !fog ? BIT.sea : 0)
      const shade = bytes[cell + SHADE]! & 15
      const isOther = cells[at] !== bits || cells[at + 3] !== shade
      if (isOther || cells[at + 1] !== height || cells[at + 2] !== height) {
        cells[at] = bits
        cells[at + 3] = shade
        cells[at + 2] = cells[at + 1]!
        cells[at + 1] = height
        isOld = false
        moves ||= cells[at + 2] !== height
      }
      let light = (data.getUint16(cell + BUILDING, true) >> 10) + 32
      if (!land) {
        // 16 numbers per cell in a square of 256 (0046cb90)
        const place = ((i & 127) + (i >> 7) * 256) * 16
        const both = waves[(place + turn) & 0xffff]! + waves[(place + 76 - turn) & 0xffff]!
        height = both >> 3
        light = Math.min((both >> 4) + 16, 32)
      }
      corners[at] = height
      corners[at + 1] = light
    }
    this.moves = moves
    if (!isOld) {
      this.cells.needsUpdate = true
      this.version++
    }
    this.corners.needsUpdate = true
  }

  /** A Vault that sinks is on this cell. The engine marks what an island lifts in the same way. */
  private isVault(flags: number, cell: number): boolean {
    if (!(flags & FOOTPRINT && flags & MARKED)) return false
    const { engine, globals } = this.game
    const id = engine.data.getUint16(cell + BUILDING, true) & 0x3ff
    const address = id && engine.data.getUint32(globals.object_by_id + 4 * id, true)
    return address !== 0 && this.game.view('object', address).model === VAULT
  }

  /** For the processor: height of a corner as shown, waves included. */
  cornerAt(column: number, row: number): number {
    const corners = this.corners.image.data as Float32Array
    const at = 4 * ((row & (MAP - 1)) * MAP + (column & (MAP - 1)))
    const before = corners[at + 2]!
    return before + (corners[at]! - before) * this.part.value
  }

  /** The waves move this corner. */
  isSea(column: number, row: number): boolean {
    const { game } = this
    const { bytes } = game.engine
    const cell = game.state.cells + (CELL / 4) * placeOf(column, row)
    const category =
      game.engine.address('terrain_categories') + (bytes[cell + CATEGORY]! & 15) * CATEGORY_SIZE
    const [kind, last] = [bytes[category]!, bytes[category + CATEGORY_SIZE - 1]!]
    return !(kind & ALL_LAND || (kind & COAST && last & CORNER_IS_LAND))
  }

  /** This mission hides what nobody has seen. */
  get fog(): boolean {
    return (this.game.globals.level_flags & FOG) !== 0
  }

  /**
   * Height of the ground as shown at a place of the map, without waves (0044e940). The original
   * counts in steps of two units, and rounds the way along each side down.
   */
  heightAt(
    x: number,
    y: number,
    round: (value: number) => number = Math.floor,
    part = this.part.value
  ): number {
    const column = Math.floor(x / 512)
    const row = Math.floor(y / 512)
    const u = round(x / 2) / 256 - column
    const v = round(y / 2) / 256 - row
    const here = this.level(column, row, part)
    const across = this.level(column + 1, row + 1, part)
    const right = this.level(column + 1, row, part)
    const below = this.level(column, row + 1, part)
    if (this.bitsAt(column, row) & BIT.crossed) {
      return u + v < 1
        ? here + round((right - here) * u) + round((below - here) * v)
        : across + round((below - across) * (1 - u)) + round((right - across) * (1 - v))
    }
    return v < u
      ? here + round((right - here) * u) + round((across - right) * v)
      : here + round((below - here) * v) + round((across - below) * u)
  }

  /** Bits of a cell, see BIT. */
  bitsAt(column: number, row: number): number {
    return (this.cells.image.data as Float32Array)[placeOf(column, row)]!
  }

  /** Height of a corner as shown, without waves, or in another `part` of the turn: 1 is its end. */
  level(column: number, row: number, part = this.part.value): number {
    const cells = this.cells.image.data as Float32Array
    const at = placeOf(column, row)
    return cells[at + 2]! + (cells[at + 1]! - cells[at + 2]!) * part
  }

  /** x: height, y: light of a corner as shown, given its column and row, any time around the map. */
  corner(place: Node<'vec2'>): Node<'vec2'> {
    const both = this.read(this.corners, place)
    return mix(both.zw, both.xy, this.part)
  }

  /** x: bits, see BIT. y: height as shown, without waves. */
  cell(place: Node<'vec2'>): Node<'vec2'> {
    const cell = this.read(this.cells, place).toVar()
    return vec2(cell.x, mix(cell.z, cell.y, this.part))
  }

  /** How dark buildings and trees make a corner, 0 to 15. 6 is under a building (00450d50). */
  shade(place: Node<'vec2'>): Node<'float'> {
    return this.read(this.cells, place).w
  }

  private read(from: DataTexture, place: Node<'vec2'>): Node<'vec4'> {
    const { x, y } = mod(place, MAP)
    return textureLoad(from, ivec2(int(x), int(y)))
  }
}

const hasFootprint = (flags: number) => (flags & (FOOTPRINT | MARKED)) === FOOTPRINT

/** Where the numbers of a cell begin in a table. */
const placeOf = (column: number, row: number) =>
  4 * ((row & (MAP - 1)) * MAP + (column & (MAP - 1)))

/** Is a bit of BIT set in this number? */
export const has = (bits: Node<'float'>, bit: number): Node<'float'> => mod(floor(bits.div(bit)), 2)

function table(): DataTexture {
  return new DataTexture(new Float32Array(CELLS * 4), MAP, MAP, RGBAFormat, FloatType)
}
