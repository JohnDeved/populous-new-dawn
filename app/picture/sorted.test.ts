import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOST_OBJECTS } from '../../bridge/game.ts'
import { type Banks, unpackPictures } from './banks.ts'
import { Sorted } from './sorted.ts'
import { cellOf, paintOf, STEP } from './view.ts'

test('things are painted from back to front, whatever the order in which they come', () => {
  const list = new Sorted({} as Banks)
  const add = (name: number, bucket: number, column: number, row: number, step: number) => {
    list.begin(bucket, cellOf(column, row), step)
    list.triangle(name, 0, 1)
  }
  add(1, 1800, 0, 1, STEP.sprite)
  add(2, 1800, 0, 1, STEP.sprite)
  add(3, 1900, 0, 0, STEP.sprite)
  add(4, 1800, 3, 0, STEP.model)
  add(5, 1800, 3, 0, STEP.land)
  add(6, 1700, 0, 9, STEP.land)
  // In one cell the lower order is on top, also of what came before
  list.begin(1700, cellOf(0, 9), STEP.land, -1)
  list.triangle(7, 0, 1)
  list.finish()
  const { data, count } = list.buffer
  const names = Array.from({ length: count }, (_, i) => data[16 * i + 15]! - 16)
  // The bucket behind first. Then the later row, and of two at one place the later one
  assert.deepEqual(names, [3, 2, 1, 5, 4, 6, 7])
})

test('in a crowd the last of all things still keeps its place', () => {
  const list = new Sorted({} as Banks)
  const last = cellOf(45, 45)
  const add = (name: number, step: number, order: number) => {
    list.begin(1800, last, step, order)
    list.triangle(name, 0, 1)
  }
  add(1, STEP.sprite, MOST_OBJECTS - 1)
  add(2, STEP.sprite, 3)
  add(3, STEP.sprite + 1, 0)
  list.finish()
  const { data, count } = list.buffer
  const names = Array.from({ length: count }, (_, i) => data[16 * i + 15]! - 16)
  assert.deepEqual(names, [3, 1, 2])
})

test('a thing that fades takes all of its entries with it, and not the next thing', () => {
  const list = new Sorted({} as Banks)
  list.begin(1900, 0, STEP.sprite)
  list.share = 0.5
  list.triangle(1, 0, 1)
  list.dark(0, 0, 1, 1, 0.5)
  list.begin(1800, 0, STEP.sprite)
  list.triangle(2, 0, 1)
  list.finish()
  const { data, count } = list.buffer
  assert.deepEqual(
    Array.from({ length: count }, (_, i) => data[16 * i + 13]),
    [0.5, 0.25, 1]
  )
})

test('every place has its own depth for the card', () => {
  const last = cellOf(45, 45)
  assert.ok(paintOf(1280, last, STEP.land) < paintOf(1281, 0, 0))
  for (const paint of [paintOf(1280, 0, 1), paintOf(1900, 77, 3), paintOf(2559, last, STEP.land)]) {
    assert.ok(paint < 1)
    // A whole number of steps, exact in 32 bits
    assert.equal((paint * 2 ** 23) % 1, 0)
    assert.equal(Math.fround(paint), paint)
  }
})

test('pictures lose their empty margins, and large ones shrink like in the original', () => {
  // One of 3 x 3 with a texel in the middle, and one of 70 x 2 with two runs in its first row
  const wide = Array.from({ length: 66 }, (_, i) => i + 1)
  const small = [0, -1, 1, 9, -1, 0, 0]
  const large = [3, 91, 92, 93, -1, 66, ...wide, 0, 0]
  const size = 8 + 2 * 8
  const file = new Uint8Array([...Array.from({ length: size }, () => 0), ...small, ...large])
  const data = new DataView(file.buffer)
  data.setUint32(4, 2, true)
  for (const [i, [width, height, at]] of [
    [3, 3, size],
    [70, 2, size + small.length],
  ].entries()) {
    data.setUint16(8 + 8 * i, width!, true)
    data.setUint16(10 + 8 * i, height!, true)
    data.setUint32(12 + 8 * i, at!, true)
  }
  const out = new Uint8Array(2048 * 2048 * 2)
  const of = (shrink: boolean) => {
    out.fill(0)
    const pictures = unpackPictures(file, out, shrink)
    const texel = (i: number, x: number) =>
      out[2 * (pictures.top[i]! * 2048 + pictures.left[i]! + x)]
    return { pictures, texel }
  }
  const { pictures, texel } = of(false)
  assert.deepEqual([pictures.cutLeft[0], pictures.cutTop[0], pictures.storeWidth[0]], [1, 1, 1])
  assert.equal(texel(0, 0), 9)
  assert.deepEqual([pictures.storeWidth[1], texel(1, 2), texel(1, 3), texel(1, 4)], [70, 93, 0, 1])

  const half = of(true)
  assert.deepEqual([half.pictures.storeWidth[1], half.pictures.cutWidth[1]], [35, 70])
  // Every second texel of each run, from its first
  assert.deepEqual(
    [0, 1, 2, 3].map(x => half.texel(1, x)),
    [91, 93, 1, 3]
  )
})
