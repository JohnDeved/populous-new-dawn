// How many pixels the world of 2D-HD gets when the player leaves it to us.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sharpnessFor } from './looks.ts'

const [WIDE, HIGH] = [3600, 1956]
const pixels = (width: number, height: number, steps?: number) =>
  Math.round(width * height * sharpnessFor({ hd: 'high' }, width, height, steps) ** 2)

test('auto draws as many pixels as 2560 x 1440 has, and as 1920 x 1080 while the card has too much to do', () => {
  assert.equal(pixels(WIDE, HIGH), 2560 * 1440)
  assert.equal(pixels(WIDE, HIGH, 1), 1920 * 1080)
  assert.equal(pixels(2560, 1440, 1), 1920 * 1080)
})

test('a card that is still too slow gets fewer, but never fewer than 1280 x 720 has', () => {
  assert.equal(pixels(WIDE, HIGH, 2), 1600 * 900)
  assert.equal(pixels(1920, 1080, 2), 1600 * 900)
  assert.equal(pixels(1920, 1080, 3), 1280 * 720)
  assert.equal(pixels(1920, 1080, 9), 1280 * 720)
  assert.equal(pixels(1280, 720, 3), 1280 * 720)
})

test('never more than the window has, and all of them in the other looks', () => {
  assert.equal(sharpnessFor({ hd: 'high' }, 2560, 1440), 1)
  assert.equal(sharpnessFor({ hd: 'high' }, 1920, 1080, 1), 1)
  assert.equal(sharpnessFor({ hd: 'high' }, 800, 600), 1)
  assert.equal(sharpnessFor({ hd: 'off' }, WIDE, HIGH, 3), 1)
})
