// The free zoom goes evenly through the three views of the original.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Camera } from '../parts.ts'
import type { View } from './views.ts'
import { CLOSE, NORMAL, SOFT, TILTS, Zoom } from './zoom.ts'

const NORMAL_VIEW: View = {
  curvature: 46000,
  scale: 40786,
  pitch: 1932,
  centreY: 16,
  horizon: 195,
  seen: 1,
}
const begin = (z = NORMAL) => {
  const zoom = new Zoom()
  zoom.fit(540, 480, NORMAL_VIEW.scale)
  zoom.go(z, 0)
  return zoom
}
const shownAt = (z: number, tilts: keyof typeof TILTS) => {
  const camera = { back: 0, radius: 0, pitch: 0, scale: 0, centreY: 0 } as Required<Camera>
  const zoom = begin(z)
  zoom.tilts = tilts
  zoom.show(camera, NORMAL_VIEW)
  return { ...camera, down: ((2048 - camera.pitch) * 180) / 1024 }
}

for (const tilts of ['calm', 'steep'] as const)
  test(`all gets evenly smaller, and the view tilts little by little, never back, ${tilts}`, () => {
    const step = 0.02
    let before = shownAt(CLOSE, tilts)
    for (let z = CLOSE + step; z <= 2.6; z += step) {
      const now = shownAt(z, tilts)
      assert.equal(now.scale, NORMAL_VIEW.scale)
      assert.ok(Math.abs(Math.log2(now.back / before.back) - step) < 1e-9)
      const tilt = (now.down - before.down) / step
      assert.ok(tilt > -1e-9 && tilt < 60, `${tilt} degrees for a step at ${z}`)
      before = now
    }
    assert.ok(Math.abs(shownAt(4, tilts).down - 90) < 1e-9)
  })

test('the player tilts the view within limits, and that ends far out', () => {
  const zoom = begin()
  zoom.tilt(-90)
  assert.equal(zoom.pitch, 12)
  zoom.tilt(200)
  assert.equal(zoom.pitch, 65)
  zoom.tilt(-25)
  assert.equal(zoom.pitch, 40)
  zoom.go(2, 0)
  for (let i = 0; i < 200; i++) zoom.step(0.02)
  assert.ok(Math.abs(zoom.tilted) < 1e-3)
})

test('it takes the same time and way at any frame rate, and ends where the player wants', () => {
  const ways = [1 / 40, 1 / 60, 1 / 144].map(dt => {
    const zoom = begin()
    zoom.wheel(-100)
    for (let time = 0; time < SOFT - 1e-9; time += dt) zoom.step(dt)
    const early = zoom.z
    for (let time = 0; time < 2; time += dt) zoom.step(dt)
    assert.ok(Math.abs(zoom.z + 100 / 360) < 1e-3)
    return early
  })
  for (const way of ways) assert.ok(Math.abs(way + (100 / 360) * 0.63) < 0.02, String(way))
})

test('the engine gets the nearest view once the zoom rests, and not to and fro', () => {
  const zoom = begin()
  zoom.go(0.55, SOFT)
  zoom.step(1)
  assert.equal(zoom.due(0), undefined)
  assert.equal(zoom.due(2), undefined)
  zoom.go(0.7, SOFT)
  zoom.step(0.1)
  assert.equal(zoom.due(0), undefined)
  zoom.step(0.3)
  assert.equal(zoom.due(0), 2)
  zoom.go(CLOSE, SOFT)
  zoom.step(1)
  assert.equal(zoom.due(2), 3)
  // On the way to the world view it is another one
  assert.equal(zoom.due(4), undefined)
})

test('it finds the place at which the engine looks down like this', () => {
  const zoom = begin()
  for (const [pitch, place] of [
    [1988, -1],
    [1960, -0.5],
    [1932, 0],
    [1832, 0.5],
    [1732, 1],
    [1536, zoom.most],
  ])
    assert.ok(Math.abs(zoom.placeOf(pitch!) - place!) < 1e-9, `${pitch}: ${zoom.placeOf(pitch!)}`)
})

test('the whole world is as large, and seen from right above, however much a view shows', () => {
  const [lines, wide] = [480, 780]
  for (const seen of [1, 1.25, 1.6, 2]) {
    const zoom = new Zoom()
    zoom.fit(wide * seen, lines * seen, NORMAL_VIEW.scale)
    zoom.go(Infinity, 0)
    const camera = {} as Required<Camera>
    zoom.show(camera, { ...NORMAL_VIEW, seen })
    const sine = camera.radius / (camera.radius + camera.back)
    const radius = ((sine / Math.sqrt(1 - sine ** 2)) * camera.scale) / 32
    assert.ok(Math.abs(radius / (lines * seen) - 0.45) < 0.001, `${seen}: ${radius}`)
    assert.equal(camera.pitch, 1536)
    assert.ok(camera.far > 6 * 6500)
  }
})
