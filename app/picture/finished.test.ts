import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { WebGPURenderer } from 'three/webgpu'
import { type Banks, STORE } from './banks.ts'
import { AT_ONCE, Finished } from './finished.ts'

/** What was written last. */
let sent = { origin: [0, 0], size: [0, 0], bytes: new Uint8Array() }
const device = {
  createTexture: () => ({ destroy() {} }),
  queue: {
    writeTexture(
      to: { origin: number[] },
      bytes: Uint8Array<ArrayBuffer>,
      _: object,
      size: number[]
    ) {
      sent = { origin: to.origin, size, bytes }
    },
  },
}
const renderer = { backend: { device } } as unknown as WebGPURenderer

/** A body of 3 x 2 texels in a picture with an empty first column, and a belt of 2 x 1. */
function banks(count = 2) {
  const store = new Uint8Array(STORE * STORE * 2)
  const put = (x: number, y: number, colour: number) =>
    store.set([colour, 255], 2 * (y * STORE + x))
  for (let i = 0; i < 6; i++) put(1 + (i % 3), 1 + Math.floor(i / 3), 1 + i)
  put(10, 1, 7)
  put(11, 1, 8)
  const colours = new Uint8Array(256 * 2 * 4)
  for (let i = 0; i < 256; i++) colours.set([i, 0, 0, 255], 4 * i)
  colours.set([200, 100, 0, 51], 4 * (256 + 1))
  const row = (body: number, belt: number) =>
    Uint16Array.from({ length: count }, (_, i) => (i === 1 ? belt : body))
  const pictures = {
    width: row(4, 2),
    height: row(2, 1),
    left: row(1, 10),
    top: row(1, 1),
    cutLeft: row(1, 0),
    cutTop: row(0, 0),
    cutWidth: row(3, 2),
    cutHeight: row(2, 1),
  }
  return {
    pictures: [pictures],
    animations: { element: new Uint16Array(3) },
    store: { image: { data: store } },
    colours: { image: { data: colours } },
  } as unknown as Banks
}

/** Rows of what was sent, without the empty line around it. */
const rows = () => {
  const [width, height] = sent.size as [number, number]
  return Array.from({ length: height - 2 }, (_, y) =>
    Array.from({ length: width - 2 }, (__, x) => sent.bytes[4 * ((y + 1) * width + x + 1)])
  )
}

test('the layers of a person become one picture, the last one on top', () => {
  const finished = new Finished(renderer, banks())
  const known = finished.whole(5)
  const place = finished.person(known, 2, [0, -2, -2, 0, 0, 1, 0, -1, 1, 0, 9], 10)
  // The body begins one texel after its box. The belt is mirrored, and stands out to the right
  assert.deepEqual([finished.x[place], finished.y[place]], [-1, -2])
  assert.deepEqual([finished.width[place], finished.height[place]], [3, 2])
  assert.deepEqual(rows(), [
    [1, 2, 3],
    [4, 8, 7],
  ])
  assert.deepEqual(sent.origin, [finished.left[place]! - 1, finished.top[place]! - 1])
  assert.equal(finished.whole(5)[2], place + 1)
  assert.equal(finished.whole(6)[2], 0)
})

test('colours are multiplied by their opacity, and a picture is painted once', () => {
  const finished = new Finished(renderer, banks())
  const place = finished.single(0, 0, true)
  const first = 4 * (sent.size[0]! + 1)
  assert.deepEqual([...sent.bytes.subarray(first, first + 4)], [40, 20, 0, 51])
  assert.equal(finished.single(0, 0, true), place)
  assert.notEqual(finished.single(0, 0, false), place)
})

test('only so many are painted for one list', () => {
  const finished = new Finished(renderer, banks(2 * AT_ONCE))
  for (let number = 0; number < AT_ONCE; number++) assert.ok(finished.single(0, number, false) >= 0)
  assert.equal(finished.single(0, AT_ONCE, false), -1)
  // Those that are there still count
  assert.equal(finished.single(0, 0, false), 0)
  finished.begin()
  assert.equal(finished.single(0, AT_ONCE, false), AT_ONCE)
})

test('a shadow lies under the body, and a third of it shows', () => {
  const finished = new Finished(renderer, banks())
  const known = finished.whole(5)
  // The belt as a shadow, half under the body
  finished.person(known, 0, [1, 2, 0, 0, 4, 0, -1, 0, 0, 0], 10)
  const [width] = sent.size as [number, number]
  const texel = (x: number, y: number) => [
    ...sent.bytes.subarray(4 * ((y + 1) * width + x + 1), 4 * ((y + 1) * width + x + 2)),
  ]
  assert.deepEqual(texel(2, 0), [3, 0, 0, 255])
  assert.deepEqual(texel(3, 0), [3, 0, 0, 85])
})

test('a full texture says so, and begins again with the next list', () => {
  const finished = new Finished(renderer, banks(10_000))
  let number = 0
  const seen = new Set<string>()
  for (; ; number++) {
    if (number % AT_ONCE === 0 && !finished['isFull']) finished.begin()
    const place = finished.single(0, number, false)
    if (place < 0) break
    seen.add(`${finished.left[place]} ${finished.top[place]}`)
  }
  assert.equal(seen.size, number)
  assert.ok(number > 8000)
  // What is in it stays until then
  assert.equal(finished.single(0, 0, false), 0)
  finished.begin()
  assert.ok(finished.single(0, 9999, false) >= 0)
})
