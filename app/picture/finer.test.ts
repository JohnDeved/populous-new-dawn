import assert from 'node:assert/strict'
import { test } from 'node:test'
import { finerTiles } from './finer.ts'

const SIDE = 32
/** Two tiles: one of a single colour, and one that is cut aslant into dark and bright. */
function tiles(): Uint8Array {
  const out = new Uint8Array(2 * SIDE * SIDE * 4)
  for (let i = 0; i < 2 * SIDE * SIDE; i++) {
    const [tile, y, x] = [i >> 10, (i >> 5) & 31, i & 31]
    const value = tile ? (x > y ? 200 : 40) : 90
    out.set([value, value, value, tile ? value : 255], 4 * i)
  }
  return out
}

test('an even tile gets no grain', () => {
  const detail = Int8Array.from({ length: 256 * 256 }, (_, i) => (i * 7919) % 97)
  const large = finerTiles(tiles(), SIDE, 1, detail, Uint8Array.of(1, 0))
  const bytes = (2 * SIDE) ** 2 * 4
  assert.ok(large.subarray(0, bytes).every((value, i) => value === (i % 4 < 3 ? 90 : 255)))
  const bright = large.subarray(bytes).filter((_, i) => i % 4 === 0)
  assert.ok(new Set(bright).size > 20)
})

test('an enlarged tile keeps its colours, and an edge that runs aslant has no steps', () => {
  const large = finerTiles(tiles(), SIDE, 2)
  const side = 4 * SIDE
  const at = (tile: number, x: number, y: number) => large[((tile * side + y) * side + x) * 4]!
  for (let i = 0; i < side * side; i++) assert.equal(large[4 * i], 90)
  for (let y = 8; y < side - 8; y++) {
    // The edge lies between the texels y and y + 1 of the old tile in each of its rows
    assert.ok(at(1, y - 3, y) < 60 && at(1, y + 6, y) > 180, `row ${y}`)
    assert.equal(at(1, y, y), at(1, 60, 60))
  }
})
