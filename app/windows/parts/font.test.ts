// Letters as shapes for the browser: what is around them, and that every table has its size.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fontOf, outline } from './font.ts'

/** Twice the size of a shape. A hole counts below 0. */
const sizeOf = (shape: readonly (readonly [number, number])[]) =>
  shape.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = shape[(i + 1) % shape.length]!
    return sum + x * nextY - nextX * y
  }, 0)
const around = (...rows: string[]) =>
  outline(rows[0]!.length, rows.length, (x, y) => rows[y]![x] === '#')

test('a shape has a corner only where it turns, and a hole goes the other way', () => {
  assert.deepEqual(around('##', '##'), [
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ],
  ])
  const ring = around('####', '#..#', '####').map(sizeOf)
  assert.deepEqual(ring, [24, -4])
  // Pixels that only touch at a corner
  const all = around('#.#', '.#.', '#.#').map(sizeOf)
  assert.equal(
    all.reduce((sum, size) => sum + size, 0),
    10
  )
})

test('the tables of a font lie in order, one behind the other', () => {
  const [dark, light] = [
    [40, 20, 0, 255],
    [250, 240, 200, 255],
  ]
  const letter = {
    width: 2,
    height: 2,
    pixels: new Uint8ClampedArray([...dark!, ...light!, ...dark!, 0, 0, 0, 0]),
  }
  const nothing = { width: 1, height: 2, pixels: new Uint8ClampedArray(8) }
  const font = new DataView(fontOf('Test', { height: 2, letters: [nothing, letter] }).buffer)
  const names: string[] = []
  let end = 12 + 16 * font.getUint16(4)
  for (let row = 12; row < 12 + 16 * font.getUint16(4); row += 16) {
    names.push(String.fromCharCode(...new Uint8Array(font.buffer, row, 4)))
    assert.equal(font.getUint32(row + 8), end)
    end += (font.getUint32(row + 12) + 3) & ~3
  }
  assert.equal(end, font.byteLength)
  assert.deepEqual(names, names.toSorted())
  assert.ok(names.includes('COLR') && names.includes('glyf'))
})
