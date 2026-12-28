// How many pixels the world of 2D-HD gets when the player leaves it to us.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { easedFrom, sharpnessFor } from './looks.ts'

const of = (width: number, height: number, ratio = 1) =>
  sharpnessFor({ hd: 'high' }, width, height, ratio)

test('auto leaves pixels out only in 2D-HD, and where a window has very many', () => {
  assert.equal(of(1920, 1080), 1)
  assert.equal(of(2560, 1440), 1)
  assert.equal(of(3600, 1956), 0.8)
  assert.equal(of(3840, 2160), 0.7)
  assert.equal(of(7680, 4320), 0.5)
  assert.equal(sharpnessFor({ hd: 'off' }, 3840, 2160, 2), 1)
})

test('and where they are so close that nobody sees them', () => {
  const ratios = [1, 1.25, 1.5, 1.75, 2, 2.2].map(ratio => of(1600, 900, ratio))
  assert.deepEqual(ratios, [1, 1, 0.9, 0.8, 0.7, 0.7])
  // The limit for large windows holds as well
  assert.equal(of(5120, 2880, 2), 0.5)
  // Phones do not smooth edges, so they keep all
  assert.equal(of(1200, 2600, 3), 1)
})

test('a card with too much to do gets one step less', () => {
  assert.deepEqual([1, 0.8, 0.7, 0.5].map(easedFrom), [1, 0.7, 0.6, 0.5])
})
