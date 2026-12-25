import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Banks } from './banks.ts'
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
  list.finish()
  const { data, count } = list.buffer
  const names = Array.from({ length: count }, (_, i) => data[16 * i + 15]! - 16)
  // The bucket behind first. Then the later row, and of two at one place the later one
  assert.deepEqual(names, [3, 2, 1, 5, 4, 6])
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
