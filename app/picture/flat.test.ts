import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataArrayTexture, DataTexture } from 'three/webgpu'
import { type Banks, EFFECTS } from './banks.ts'
import { Flat } from './flat.ts'
import { Sorted } from './sorted.ts'

/** A picture of 28 x 20 whose middle 20 x 10 is not empty and lies at 100, 200 in the store. */
const one = (...numbers: number[]) => numbers.map(number => Uint16Array.of(number))
const [width, height, left, top, cutLeft, cutTop, cutWidth, cutHeight] = one(
  28,
  20,
  100,
  200,
  4,
  5,
  20,
  10
)
const sizes = { width, height, left, top, cutLeft, cutTop, cutWidth, cutHeight }
const pictures = []
pictures[EFFECTS] = { ...sizes, storeWidth: cutWidth, storeHeight: cutHeight }
const banks = {
  pictures,
  store: new DataArrayTexture(new Uint8Array(8), 2, 2, 2),
  colours: new DataTexture(new Uint8Array(8), 2, 1),
  exact: false,
} as unknown as Banks

test('pictures on the maps leave out their empty margins, as the store does', () => {
  const flat = new Flat(banks, false)
  flat.picture(0, 50, 60)
  assert.deepEqual(
    [...flat.data.subarray(0, 12)],
    [54, 65, 74, 65, 74, 75, 54, 75, 100, 200, 120, 210]
  )
  // Twice as wide
  flat.clear()
  flat.picture(0, 50, 60, 1, 1, 0xffffff, 56, 20)
  assert.deepEqual([...flat.data.subarray(0, 6)], [58, 65, 98, 65, 98, 75])
})

test('a turned picture reads its own texels', () => {
  const list = new Sorted(banks)
  list.begin(0, 0, 0)
  list.turned(EFFECTS, 0, 10, 20, 40, 30, 0, 1)
  list.finish()
  const [x, y, right, , , low, u, v, end, , , bottom] = list.buffer.data
  assert.deepEqual([x, y, right, low], [10, 20, 50, 50])
  assert.deepEqual([u, v, end, bottom], [100.5, 200.5, 119.5, 209.5])
})
