import assert from 'node:assert/strict'
import { test } from 'node:test'
import { positionDistance } from '../app/native-math.ts'

test('positionDistance returns the integer floor on packed toroidal inputs', () => {
  function check(x, y, originX, originY) {
    const squared = x * x + y * y
    const distance = positionDistance(
      { x: originX, y: originY },
      { x: (originX + x) & 65535, y: (originY + y) & 65535 }
    )
    if (!Number.isInteger(distance) || distance < 0 ||
        distance * distance > squared || (distance + 1) * (distance + 1) <= squared) {
      assert.fail(`invalid floor for delta (${x}, ${y}): ${distance}`)
    }
  }

  // Wrap at the packed coordinate seam for each axis.
  for (let x = 0; x <= 128; x++) {
    for (let y = 0; y <= 128; y++) check(x, y, 65520, 65520)
  }
  // Exercise every signed X delta with representative Y boundaries.
  for (let x = -32768; x <= 32767; x++) {
    for (const y of [0, 1, -32768, 32767, 16384]) check(x, y, 44799, 19283)
  }
})
