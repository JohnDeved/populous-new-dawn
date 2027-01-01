import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { besideBars, frameNow, inFrame, isWide, setFrame } from './frame.ts'

const open = (innerWidth: number, innerHeight: number, devicePixelRatio = 1) =>
  Object.assign(globalThis, { innerWidth, innerHeight, devicePixelRatio })
afterEach(() => setFrame(false))

test('the game has the whole window, or the largest 4:3 in its middle', () => {
  open(1920, 1080)
  assert.deepEqual({ ...frameNow() }, { left: 0, top: 0, width: 1920, height: 1080 })
  setFrame(true)
  assert.deepEqual({ ...frameNow() }, { left: 240, top: 0, width: 1440, height: 1080 })
  open(1280, 1024)
  assert.deepEqual({ ...frameNow() }, { left: 0, top: 32, width: 1280, height: 960 })
  open(1024, 768)
  assert.deepEqual({ ...frameNow() }, { left: 0, top: 0, width: 1024, height: 768 })
})

test('its edges are at whole pixels of the display', () => {
  setFrame(true)
  for (const [width, height, ratio] of [
    [1366, 768, 1],
    [1536, 731, 1.25],
    [1707, 960, 1.5],
    [390, 844, 3],
  ] as const) {
    open(width, height, ratio)
    const { left, top, width: wide, height: high } = frameNow()
    for (const bar of [left, top]) assert.ok(Math.abs(bar * ratio - Math.round(bar * ratio)) < 1e-6)
    assert.ok(Math.abs(wide / high - 4 / 3) < 0.01)
  }
})

test('beside it the pointer is at its edge', () => {
  open(1920, 1080)
  assert.deepEqual(inFrame({ clientX: -5, clientY: 20 }), { x: -5, y: 20 })
  setFrame(true)
  assert.deepEqual(inFrame({ clientX: 340, clientY: 20 }), { x: 100, y: 20 })
  assert.deepEqual(inFrame({ clientX: 3, clientY: 20 }), { x: 0, y: 20 })
  assert.deepEqual(inFrame({ clientX: 1919, clientY: 1079 }), { x: 1439, y: 1079 })
})

test('a notch under a black bar takes nothing from it, and there is no room for a wider panel', () => {
  const notch = { left: 47, top: 0, right: 47, bottom: 21 }
  open(844, 390)
  assert.ok(isWide())
  setFrame(true)
  assert.ok(!isWide())
  assert.deepEqual(besideBars(notch), { left: 0, top: 0, right: 0, bottom: 21 })
})
