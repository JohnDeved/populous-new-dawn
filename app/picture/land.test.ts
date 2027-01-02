import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellsFor } from './land.ts'

test('painting the land of 2D-HD never makes slow pictures slower', () => {
  // A processor that needs 0.25 ms for a cell, and 30 ms for all else of a picture
  let time = 30
  for (let i = 0; i < 100; i++) time = 30 + 0.25 * cellsFor(time / 1000, 4000, 0.25)
  assert.ok(time < 40, `${time} ms`)
  // A fast one keeps 2,400 cells a second, however slow its pictures are for other reasons
  assert.ok(cellsFor(1 / 15, 4000, 0.047) * 15 >= 2400)
})

test('a fast screen paints as many cells in a second as a usual one, and never for longer than a part of its picture', () => {
  const cost = 0.05
  for (const rate of [60, 120, 144, 240]) {
    const cells = cellsFor(1 / rate, 4000, cost)
    assert.ok(cells * cost <= Math.max(1000 / rate / 4, 1.1), `${rate}: ${cells} cells`)
    assert.ok(cells * rate >= 3600, `${rate}: ${cells} cells`)
  }
})

test('some cells are always painted, and without 2D-HD there is no limit', () => {
  assert.equal(cellsFor(1 / 60, 4000, 1000), 8)
  assert.equal(cellsFor(0, 4000, 0.05), 1)
  assert.equal(cellsFor(1 / 60, 6000), 800)
})
