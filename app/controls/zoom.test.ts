// The free zoom goes evenly through the three views of the original.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { View } from './views.ts'
import { CLOSE, HIGH, NORMAL, SOFT, Zoom } from './zoom.ts'

const VIEWS: View[] = [
  { curvature: 58800, scale: 79186, pitch: 1988, centreY: 126, horizon: 343, seen: 1 },
  { curvature: 46000, scale: 40786, pitch: 1932, centreY: 16, horizon: 195, seen: 1 },
  { curvature: 0, scale: 39250, pitch: 1732, centreY: 16, horizon: 0, seen: 1 },
]
const begin = (z = NORMAL) => {
  const zoom = new Zoom()
  zoom.learn(VIEWS)
  zoom.go(z, 0)
  return zoom
}
const shownAt = (z: number) => {
  const camera = { ...VIEWS[1]! }
  begin(z).show(camera)
  return camera
}

test('close up and in the normal view it shows what the original shows, high up a little more', () => {
  for (const [i, z] of [CLOSE, NORMAL].entries()) assert.deepEqual(shownAt(z), VIEWS[i])
  const high = shownAt(HIGH)
  assert.equal(high.pitch, 1732)
  assert.ok(high.scale < 39250 && high.scale > 0.8 * 39250)
})

test('size and tilt change all the way, never back and never in a jump', () => {
  const step = 0.02
  let [before, fastest, slowest] = [shownAt(CLOSE), 0, Infinity]
  for (let z = CLOSE + step; z <= HIGH + 1e-9; z += step) {
    const now = shownAt(z)
    const smaller = Math.log2(before.scale / now.scale) / step
    const tilt = (before.pitch - now.pitch) / step
    assert.ok(smaller > 0 && tilt > 0, `at ${z}`)
    // Half a step of size is as much to see as 20 degrees
    const speed = smaller + (tilt * 180) / 1024 / 40
    fastest = Math.max(fastest, speed)
    slowest = Math.min(slowest, speed)
    before = now
  }
  assert.ok(fastest < 2.2 * slowest, `${slowest} to ${fastest}`)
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

test('the way toward a place adds up to as much as it is larger', () => {
  const zoom = begin()
  zoom.go(CLOSE, SOFT)
  let left = 1
  for (let i = 0; i < 300; i++) left *= 1 - zoom.step(1 / 60)
  assert.ok(Math.abs(left - VIEWS[1]!.scale / VIEWS[0]!.scale) < 1e-3)
})

test('the rules get the nearest view once the zoom rests, and not to and fro', () => {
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

test('it finds the place of a view by how that looks down', () => {
  const zoom = begin()
  for (const [i, { pitch }] of VIEWS.entries()) assert.equal(zoom.placeOf(pitch), i - 1)
  const between = zoom.placeOf(1960)
  assert.ok(between > CLOSE && between < NORMAL)
  assert.ok(!zoom.isBeyond(1732) && zoom.isBeyond(1700))
})
