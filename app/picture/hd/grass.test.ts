import assert from 'node:assert/strict'
import { test } from 'node:test'
import { densityOf, leavesAt } from './grass.ts'

/** Pixels of a texel of the land where the camera looks in the normal view, in a window so high. */
const texelIn = (height: number) => (((8 * 40786) / 32 / 6500) * height) / 480

test('the normal view has all its grass in small and large windows, and it only leaves far out', () => {
  for (const height of [450, 540, 1080, 1956]) {
    const texel = texelIn(height)
    // From the lower edge of the picture to where the camera looks
    for (const distance of [0.6, 0.75, 0.9, 1]) {
      const dense = densityOf(1, texel, distance) * leavesAt(1)
      assert.ok(dense > 0.95, `${height}: ${dense} at ${distance}`)
    }
    // Closer than that it stays, and beyond the middle it gets thin
    assert.ok(densityOf(2, 2 * texel, 1) > 0.99)
    assert.ok(densityOf(1, texel, 1.55) === 0)
  }
  // A step of the wheel outward changes nothing yet, and in the high view hardly any is left
  assert.equal(leavesAt(0.75), 1)
  assert.ok(leavesAt(0.5) < 0.3)
  assert.equal(leavesAt(0.4), 0)
})
