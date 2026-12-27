import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Picture } from './pictures.ts'
import { continued, type Side, STRIP } from './wall.ts'

const [WIDTH, HEIGHT] = [640, 480]
/** Greys, and a wall that is lighter to the right and has some grain. */
const palette = Uint8Array.from({ length: 1024 }, (_, i) => (i % 4 < 3 ? i >> 2 : 0))
const wall = {
  width: WIDTH,
  height: HEIGHT,
  pixels: Int16Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
    const x = i % WIDTH
    return 40 + Math.floor(x / 8) + (((i * 7919) >> 3) % 9)
  }),
}

const mean = (values: Int16Array) => values.reduce((sum, value) => sum + value, 0) / values.length

test('the wall beside the menus comes out the same, whatever is asked for first', () => {
  const [one, other] = [continued(wall, palette), continued(wall, palette)]
  one('left', 0)
  one('top', 1)
  const last = one('left', 2)
  assert.deepEqual(other('left', 2), last)
  assert.deepEqual([last.width, last.height], [STRIP, HEIGHT])
})

test('the wall goes on with the light of its edge', () => {
  const strips = continued(wall, palette)
  for (const [side, light] of Object.entries({ left: 44, right: 123 })) {
    const { pixels } = strips(side as Side, 0)
    assert.ok(Math.abs(mean(pixels) - light) < 8, `${side}: ${mean(pixels)}`)
  }
})

test('the first strip goes on from the picture that is shown, the others are the same', () => {
  const strips = continued(wall, palette)
  const lighter = { ...wall, pixels: wall.pixels.map(value => value + 20) }
  /** The column beside the wall. */
  const beside = ({ width, pixels }: Picture) =>
    mean(pixels.filter((_, i) => i % width === width - 1))
  const more = beside(strips('left', 0, lighter)) - beside(strips('left', 0))
  assert.ok(Math.abs(more - 20) < 3, String(more))
  assert.equal(strips('left', 1, lighter), strips('left', 1))
})
