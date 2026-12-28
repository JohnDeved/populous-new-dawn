// How many pixels the world of 2D-HD gets when the player leaves it to us.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sharpnessFor } from './looks.ts'

const of = (width: number, height: number) => sharpnessFor({ hd: 'high' }, width, height)

test('auto leaves pixels out only in 2D-HD, and only where a window has very many', () => {
  assert.equal(of(1920, 1080), 1)
  assert.equal(of(2560, 1440), 1)
  assert.equal(of(3600, 1956), 0.8)
  assert.equal(of(3840, 2160), 0.7)
  assert.equal(of(7680, 4320), 0.5)
  assert.equal(sharpnessFor({ hd: 'off' }, 3840, 2160), 1)
})
