import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Moment } from '../parts.ts'
import { screenOf } from '../screen.ts'
import { bucketOf, View } from './view.ts'

const moment: Moment = {
  dt: 0,
  tickPart: 1,
  turnPart: 1,
  camera: {
    x: 100,
    y: 65000,
    angle: 0,
    curvature: 46000,
    scale: 40786,
    pitch: 1932,
    centreX: 0,
    centreY: 16,
    horizon: 195,
    preset: 0,
    globe: 0,
  },
  screen: { ...screenOf({ width: 640, height: 480, ratio: 1 }, { panel: 0 }), width: 540 },
}

/** What project_point (0046dbe0) of the original gives, see docs/original/drawing.md, chapter 2. */
const KNOWN = [
  { x: 0, y: 0, height: 0, across: 270, down: 256, bucket: 1792 },
  { x: 512, y: 0, height: 0, across: 320, down: 257, bucket: 1792 },
  { x: 0, y: 0, height: 256, across: 270, down: 209, bucket: 1786 },
  { x: 0, y: 5120, height: 0, across: 270, down: 164, bucket: 1941 },
]

test('places on the map land where the original has them, also over the seam of the map', () => {
  for (const exact of [true, false]) {
    const view = new View(exact)
    view.look(moment)
    // The original's card has the middle of a pixel at a whole number
    const shift = exact ? 0.5 : 0
    for (const { x, y, height, across, down, bucket } of KNOWN) {
      const { camera } = moment
      assert.ok(view.locate((camera.x + x) % 65536, (camera.y + y) % 65536, height))
      // The numbers there are cut to whole pixels
      assert.ok(Math.abs(view.found.x - shift - across) < 1)
      assert.ok(Math.abs(view.found.y - shift - down) < 1)
      assert.equal(bucketOf(view.found.depth, 0), bucket)
    }
    assert.equal(view.locate(moment.camera.x, moment.camera.y - 32000, 0), false)
  }
})

test('a picture notices another camera, also one that creeps, and nothing that nobody can see', () => {
  const view = new View(false)
  const look = (camera: Partial<Moment['camera']>, screen: Partial<Moment['screen']> = {}) => {
    const before = view.version
    view.look({ camera: { ...moment.camera, ...camera }, screen: { ...moment.screen, ...screen } })
    return view.version !== before
  }
  assert.ok(look({}))
  assert.ok(!look({}))
  const { x, angle, pitch, scale, curvature } = moment.camera
  for (const other of [{ x: x + 1 }, { angle: angle + 0.05 }, { pitch: pitch + 0.05 }])
    assert.ok(look(other) && look({}), JSON.stringify(other))
  for (const other of [{ scale: scale + 2 }, { curvature: curvature + 2 }, { back: 9000 }])
    assert.ok(look(other) && look({}), JSON.stringify(other))
  assert.ok(look({}, { width: 541 }) && look({}))
  // It comes nearer and nearer to where it goes
  assert.ok(!look({ x: x + 1e-6, angle: angle + 1e-6, scale: scale + 1e-5 }))
  assert.ok(look({ x: x + 0.05 }) && look({}), 'a place on the map')
  assert.ok(look({ x: 511.999 }) && look({ x: 512.001 }) && look({}), 'another cell')
  // Many small steps are a way
  let changes = 0
  for (let i = 1; i <= 1000; i++) changes += Number(look({ x: x + i / 1000 }))
  assert.ok(changes > 1 && changes <= 1000, `${changes}`)
})
