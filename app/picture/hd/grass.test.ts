import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EYE } from '../view.ts'
import { densityOf, leavesAt } from './grass.ts'

/** Pixels of a texel of the land where the camera looks in the normal view, in a window so high. */
const texelIn = (height: number) => (((8 * 40786) / 32 / 6500) * height) / 480

test('the normal view has all its grass in small and large windows, and it only leaves far out', () => {
  for (const height of [450, 540, 1080, 1956]) {
    const texel = texelIn(height)
    // From the lower edge of the picture to where the camera looks
    for (const distance of [0.6, 0.75, 0.9, 1]) {
      const dense = densityOf(texel, distance, EYE) * leavesAt(1)
      assert.ok(dense > 0.95, `${height}: ${dense} at ${distance}`)
    }
    // Closer than that it stays
    assert.ok(densityOf(2 * texel, 1, EYE / 2) > 0.99)
  }
  // A step of the wheel outward changes nothing yet, and in the high view hardly any is left
  assert.equal(leavesAt(0.75), 1)
  assert.ok(leavesAt(0.5) < 0.3)
  assert.equal(leavesAt(0.4), 0)
})

test('grass ends in each view after the same number of cells, most of it in the haze of the normal view', () => {
  for (const back of [EYE / 1.75, EYE, EYE / 0.75, 2 * EYE]) {
    const at = (cells: number) => densityOf(9, 1 + (cells * 256) / back, back)
    // In the normal view the haze begins after 6 cells and is full after 13.5
    assert.equal(at(6), 1)
    assert.ok(at(13.5) < 0.4, String(at(13.5)))
    assert.equal(at(18), 0)
  }
})
