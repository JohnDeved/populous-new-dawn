import assert from 'node:assert/strict'
import { test } from 'node:test'
import { turning } from '../items.ts'
import { inOriginal, shift } from './reward.ts'

/** The judge sees only 640 x 480. */
const SCREENS = [
  { width: 640, height: 480 },
  { width: 853.3, height: 480 },
  { width: 640, height: 1138 },
].map(size => ({ ...size, scale: 1, ratio: 1, panel: 100 }))

test('a reward flies through the middle of any screen to the same button', () => {
  for (const screen of SCREENS) {
    assert.deepEqual(shift(screen, 50), { x: 0, y: 0 })
    const middle = shift(screen, 370)
    assert.ok(Math.abs(370 + middle.x - (100 + screen.width) / 2) <= 1)
    assert.ok(Math.abs(240 + middle.y - screen.height / 2) <= 1)
  }
})

test('a reward starts where the player sees it', () => {
  for (const screen of SCREENS) {
    for (const [x, y] of [
      [120, 30],
      [400, 250],
      [600, 460],
    ] as const) {
      const start = inOriginal(screen, x, y)
      const more = shift(screen, start.x)
      assert.ok(Math.abs(start.x + more.x - x) <= 2 && Math.abs(start.y + more.y - y) <= 2)
    }
  }
})

test('what flies turns the shorter way around, and arrives', () => {
  assert.equal(turning(2040, 8, 0.5), 2048)
  assert.equal(turning(8, 2040, 0.25) & 2047, 4)
  assert.equal(turning(1000, 100, 1), 100)
})
