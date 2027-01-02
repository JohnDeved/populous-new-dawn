/** Rows of cells of a whole new land, for the three pictures on the card that the ground of 2D-HD has. */
import { EVEN, type Given, Painter } from '../bake.ts'
import { allSizes } from '../copies.ts'
import { MAP } from '../ground.ts'
import { Making, PARTS } from './making.ts'

/** What a thread has to do: every so many rows, from the first one on. */
export interface Order {
  painter: Given
  /** See `Making.table`. */
  table: Making['table']
  /** So many sizes the painted ground has on the card. */
  levels: number
  first: number
  each: number
}
/** One of them: the painted ground, and what `Materials` has of it. The pictures are as `CellTexture.put` takes them. */
export interface Row extends Record<'land' | 'colour' | 'made' | 'plants' | 'mean', Bytes> {
  row: number
}
type Bytes = Uint8Array<ArrayBuffer>

const small = (picture: Uint8Array) =>
  allSizes(picture, MAP * PARTS, PARTS, 4, Math.log2(PARTS) + 1)

export function paintRows(order: Order, act: (row: Row) => void): void {
  const { table, levels, first, each } = order
  const painter = Painter.from(order.painter)
  // The shore is known once there are colours
  painter.calmOf(0, EVEN)
  const making = new Making()
  making.table = table
  const { side } = painter
  const width = MAP * side
  const land = new Uint32Array(width * side)
  for (let row = first; row < MAP; row += each) {
    const from = row * MAP
    for (let i = 0; i < MAP; i++) {
      painter.paint(from + i, land, i * side, width)
      making.paint(painter, from + i, i * PARTS, MAP * PARTS)
    }
    const [colour, made] = making.bytes
    act({
      row,
      land: allSizes(new Uint8Array(land.buffer), width, side, 4, levels),
      colour: small(colour),
      made: small(made),
      plants: making.plants.slice(from, from + MAP),
      mean: making.mean.slice(3 * from, 3 * (from + MAP)),
    })
  }
}
