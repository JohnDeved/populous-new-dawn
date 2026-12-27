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

const grain = ({ width, pixels }: Picture) =>
  mean(pixels.map((value, i) => 100 * Math.abs(value - (pixels[i + width] ?? value))))

test('the wall goes on with the same grain, and without a pattern', () => {
  const strip = continued(wall, palette)('left', 1)
  const { width, pixels } = strip
  const part = grain(strip) / grain(wall)
  assert.ok(part > 0.8 && part < 1.25, String(part))
  const lines = [0, 1].map(odd => mean(pixels.filter((_, i) => Math.floor(i / width) % 2 === odd)))
  assert.ok(Math.abs(lines[0]! - lines[1]!) < 0.5, String(lines))
})

test('the grain is as strong as it is at the edge', () => {
  // It gets stronger to the right
  const rough = {
    ...wall,
    pixels: wall.pixels.map((_, i) => 90 + ((((i * 7919) >> 3) % 9) - 4) * (1 + (i % WIDTH) / 160)),
  }
  const strips = continued(rough, palette)
  for (const [side, from] of [
    ['left', 0],
    ['right', WIDTH - STRIP],
  ] as const) {
    const inside = rough.pixels.filter((_, i) => i % WIDTH >= from && i % WIDTH < from + STRIP)
    const part = grain(strips(side, 0)) / grain({ width: STRIP, height: HEIGHT, pixels: inside })
    assert.ok(part > 0.8 && part < 1.25, `${side}: ${part}`)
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
