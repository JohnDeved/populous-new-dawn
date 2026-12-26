/**
 * What the shaders know about the ground: the corners of all cells, now and one turn ago.
 * A copy of the game's memory, made once per turn.
 */
import { floor, int, ivec2, mix, mod, textureLoad, uniform } from 'three/tsl'
import { DataTexture, FloatType, type Node, RGBAFormat } from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import type { Files } from '../parts.ts'
import { needed } from './colours.ts'

/** Cells along each side of the map. */
export const MAP = 128
const CELLS = MAP * MAP
/** Bytes of a cell, and where its parts are. */
const [CELL, HEIGHT, BUILDING, CATEGORY] = [16, 4, 8, 12]
/** Bits of a cell's flags. */
const [CROSSED, FOOTPRINT, FOLLOWED, MARKED] = [1, 0x200, 0x20000, 0x100000]
/** Bytes of a terrain category; bits of its first, and of its last byte. */
const CATEGORY_SIZE = 14
const [ALL_LAND, ALL_SEA, COAST, CORNER_IS_LAND] = [1, 2, 0x3c, 0x80]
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
}

export class Ground {
  /** Way from the turn before the shown one to the shown one, 0 to 1. */
  readonly part = uniform(1)
  /** Height and light of each corner now, then the same one turn ago. Waves included. */
  private readonly corners = table()
  /** Bits, and height of the map without waves. */
  private readonly cells = table()
  /** Two samples of it make a wave. */
  private waves: Uint8Array = new Uint8Array()

  private readonly game: Game
  private readonly files: Files

  constructor(game: Game, files: Files) {
    this.game = game
    this.files = files
  }

  mission(): void {
    this.waves = needed(this.files, 'data/watdisp.dat')
    this.turn()
    this.turn()
  }

  /** The memory holds a new turn: what was now is before. */
  turn(): void {
    const { game, waves } = this
    const { bytes, data } = game.rules
    const start = game.state.cells
    const categories = game.rules.address('terrain_categories')
    const fog = this.fog
    const turn = (game.state.turn & 255) * 257
    const corners = this.corners.image.data as Float32Array
    const cells = this.cells.image.data as Float32Array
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
        (flags & FOOTPRINT && !(flags & MARKED) ? BIT.footprint : 0) |
        (flags & FOLLOWED ? BIT.followed : 0) |
        (kind & ALL_SEA && !fog ? BIT.sea : 0)
      if (cells[at] !== bits || cells[at + 1] !== height) {
        cells[at] = bits
        cells[at + 1] = height
        this.cells.needsUpdate = true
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
    this.corners.needsUpdate = true
  }

  /** For the processor: height of a corner as shown, waves included. */
  cornerAt(column: number, row: number): number {
    const corners = this.corners.image.data as Float32Array
    const at = 4 * ((row & (MAP - 1)) * MAP + (column & (MAP - 1)))
    const before = corners[at + 2]!
    return before + (corners[at]! - before) * this.part.value
  }

  /** For the processor: bits of a cell, see BIT. */
  bitsAt(column: number, row: number): number {
    const at = 4 * ((row & (MAP - 1)) * MAP + (column & (MAP - 1)))
    return (this.cells.image.data as Float32Array)[at]!
  }

  /** This mission hides what nobody has seen. */
  get fog(): boolean {
    return (this.game.globals.level_flags & FOG) !== 0
  }

  /** x: height, y: light of a corner as shown, given its column and row, any time around the map. */
  corner(place: Node<'vec2'>): Node<'vec2'> {
    const both = this.read(this.corners, place)
    return mix(both.zw, both.xy, this.part)
  }

  /** x: bits, see BIT. y: height without waves. */
  cell(place: Node<'vec2'>): Node<'vec4'> {
    return this.read(this.cells, place)
  }

  private read(from: DataTexture, place: Node<'vec2'>): Node<'vec4'> {
    const { x, y } = mod(place, MAP)
    return textureLoad(from, ivec2(int(x), int(y)))
  }
}

/** Is a bit of BIT set in this number? */
export const has = (bits: Node<'float'>, bit: number): Node<'float'> => mod(floor(bits.div(bit)), 2)

function table(): DataTexture {
  return new DataTexture(new Float32Array(CELLS * 4), MAP, MAP, RGBAFormat, FloatType)
}
