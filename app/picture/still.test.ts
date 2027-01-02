import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Banks } from './banks.ts'
import { STRIDE } from './records.ts'
import { Sorted } from './sorted.ts'
import { Still } from './still.ts'

const banks = { exact: false } as Banks
/** Three faces of a model, and something else before and behind them. */
function fill(list: Sorted, tile = 7) {
  for (const [bucket, step] of [
    [40, 1],
    [90, 2],
    [40, 0],
  ] as const) {
    list.begin(bucket, 5, step)
    list.light(3, bucket, step, 1)
    for (let half = 0; half < 2; half++) {
      const entry = list.triangle(tile, 20, 1)
      for (let k = 0; k < 3; k++) list.corner(entry, k, bucket + k, step, half, k)
    }
  }
}
const other = (list: Sorted, bucket: number) => {
  list.begin(bucket, 5, 3)
  list.area(bucket, 1, 2, 3, 4)
}
function seen(list: Sorted) {
  list.finish()
  const { data, spots, count } = list.buffer
  return [Array.from(data.slice(0, 16 * count)), Array.from(spots?.slice(0, 4 * count) ?? [])]
}

test('faces that are taken again are painted as if they were worked out again', () => {
  // So little room at first that it has to grow
  const [list, same] = [new Sorted(banks, 2), new Sorted(banks, 2)]
  for (const one of [list, same]) one.lit = true
  const [still, data] = [new Still(), new Float32Array(2 * STRIDE)]
  data[STRIDE + 12] = 9
  still.begin(1, 0)
  for (let now = 0; now < 90; now += 30) {
    for (const one of [list, same]) {
      one.clear()
      other(one, 41)
      if (one === same) fill(one)
      else {
        still.begin(1, now)
        if (now) assert.ok(still.again(one, 1, 77, data))
        else {
          const from = one.size
          fill(one)
          still.keep(one, from, 1, 77, data, false)
        }
      }
      other(one, 40)
      for (let i = 0; i < now; i++) other(one, 20 + i)
    }
    assert.deepEqual(seen(list), seen(same))
  }
})

test('they are only taken again while nothing has moved, and not for long', () => {
  const [list, data] = [new Sorted(banks), new Float32Array(STRIDE)]
  /** Kept with these numbers in the record, and asked for with others. */
  const taken = (
    { wind = false, view = 1, now = 50, id = 5, moved = false } = {},
    kept: Record<number, number> = {},
    later: Record<number, number> = {}
  ) => {
    const still = new Still()
    data.fill(0)
    for (const [i, value] of Object.entries(kept)) data[Number(i)] = value
    still.begin(moved ? 0 : 1, 0)
    still.begin(1, 0)
    still.keep(list, 0, 0, 5, data, wind)
    for (const [i, value] of Object.entries(later)) data[Number(i)] = value
    still.begin(view, now)
    return still.again(list, 0, id, data)
  }
  assert.ok(taken())
  assert.ok(taken({}, { 0: 300, 19: 25, 27: 1 }))
  assert.ok(!taken({ view: 2 }), 'another camera')
  assert.ok(!taken({ moved: true }), 'the camera was still on its way')
  assert.ok(!taken({}, { 16: 1 }), 'it follows the ground')
  assert.ok(!taken({ now: 200 }), 'later')
  assert.ok(!taken({ id: 6 }), 'another thing')
  assert.ok(!taken({}, {}, { 19: 25 }), 'the pointer is on it')
  for (const moves of [4, 5, 6, 7, 22, 23, 24, 25, 26])
    assert.ok(!taken({}, { [moves]: 0.5 }), `number ${moves}`)
  assert.ok(!taken({ wind: true }, { 27: 1 }), 'leaves in the wind')
  assert.ok(taken({ wind: true }), 'no leaves')
  assert.ok(!taken({}, { 27: -40 }), 'in the ground')
})
