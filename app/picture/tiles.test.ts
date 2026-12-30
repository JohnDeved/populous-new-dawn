import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Painter } from './bake.ts'
import { MAP } from './ground.ts'
import { eachRun } from './tiles.ts'

test('only the oldest cells of a picture are grouped, even across the end of the queue', () => {
  const painter = new Painter()
  const cells = MAP * MAP
  painter.addAll()
  while (painter.count > 2) painter.take()
  // Four cells around each corner. The second group has lower numbers but must wait.
  painter.refresh(2 * MAP + 7)
  painter.refresh(MAP + 2)
  const runs: number[][] = []
  eachRun(painter, 6, (cell, run) => runs.push([cell, run]))
  assert.deepEqual(
    runs.toSorted(([a], [b]) => a - b),
    [
      [MAP + 6, 2],
      [2 * MAP + 6, 2],
      [cells - 2, 2],
    ]
  )
  assert.equal(painter.count, 4)
  assert.equal(painter.next, MAP + 2)
})
