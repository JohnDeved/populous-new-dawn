import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type WebGPURenderer } from 'three/webgpu'
import type { Moment } from '../../parts.ts'
import { EYE, View } from '../view.ts'
import { HEAPS, paintHeaps, paintHigh } from './clouds.ts'
import { shineOf } from './effects.ts'
import { LAMP, Lamps } from './lamps.ts'
import { Region } from './region.ts'
import { snapped } from './sun.ts'

/** The original's normal view, seen from high above, and close up. */
const VIEWS = [
  { scale: 40786, pitch: 1932, curvature: 46000, centreY: 16 },
  { scale: 39250, pitch: 1732, curvature: 0, centreY: 16 },
  { scale: 79186, pitch: 1988, curvature: 58800, centreY: 126 },
]
const lookFrom = (camera: object, width: number, angle = 300) => {
  const view = new View(false)
  const screen = { width, height: 480, panel: 100, scale: 1 }
  view.look({ camera: { x: 9000, y: 60000, angle, centreX: 0, ...camera }, screen } as Moment)
  const region = new Region()
  region.look(view)
  return { view, region, screen }
}

test('the region holds all land that is seen, in every view and window', () => {
  for (const camera of VIEWS) {
    for (const width of [640, 1100, 1800]) {
      const { view, region, screen } = lookFrom(camera, width)
      for (let across = -44; across <= 44; across++) {
        for (let down = -44; down <= 44; down++) {
          const [x, y] = [9000 + across * 512, 60000 + down * 512]
          if (!view.locate(x, y, 0)) continue
          const { found } = view
          // Behind the horizon the land comes down again
          if (found.depth + EYE > region.horizon) continue
          const inside = found.x > screen.panel && found.x < width && found.y > 0 && found.y < 480
          if (!inside) continue
          const far = Math.hypot(across * 256 - region.middleX, down * 256 - region.middleZ)
          assert.ok(far <= region.reach, `${JSON.stringify(camera)} ${width}: ${across}, ${down}`)
        }
      }
    }
  }
})

test('the horizon is where the round land ends, also at the sides', () => {
  const { view, region } = lookFrom(VIEWS[0]!, 1800)
  const { zoom, middle, found } = view
  /** How far flat land stays below the horizon, at the least, in each part of the picture. */
  const below = new Map<number, number>()
  for (let x = -90; x <= 90; x++) {
    for (let y = -90; y <= 90; y++) {
      if (!view.locate(9000 + x * 256, 60000 + y * 256, 0)) continue
      if (found.x < 0 || found.x > 1800) continue
      const side = (found.x / 900 - 1 - middle.value.x) / zoom.value.x
      const slope = region.rise - region.fall * Math.sqrt(1 + side * side)
      const row = (1 - (middle.value.y + slope * zoom.value.y)) * 240
      const column = Math.floor(found.x / 200)
      below.set(column, Math.min(below.get(column) ?? Infinity, found.y - row))
    }
  }
  assert.equal(below.size, 9)
  for (const gap of below.values()) assert.ok(gap > -0.01 && gap < 0.5, String(gap))
})

test('the size of the region does not change while the camera turns', () => {
  const sizes = [0, 100, 777, 1500].map(angle => lookFrom(VIEWS[0]!, 853, angle).region.reach)
  assert.equal(new Set(sizes).size, 1)
})

test('a place of the land keeps its place in a texel of the shadows while the camera moves', () => {
  const texel = 3.7
  const parts = [0, 11.3, 250.9, 4000.1].map(camera => {
    const seen = 1234.5 - camera
    return ((seen - snapped(900, camera, texel)) / texel + 1e6) % 1
  })
  for (const part of parts) assert.ok(Math.abs(part - parts[0]!) < 1e-6)
})

test('with too many lights the farthest ones go', () => {
  const lamps = new Lamps({} as WebGPURenderer, 3, () => ({}) as never)
  lamps.look(lookFrom(VIEWS[0]!, 640).region, 4500, 30000)
  lamps.begin(9000, 60000, 0)
  const steady = { ...LAMP.magic, flicker: 0 }
  // The third one is across the edge of the map
  for (const away of [900, 200, 6000, 400]) lamps.add(9000, 60000 + away, 0, steady)
  assert.equal(lamps.count, 3)
  const ways = [0, 1, 2].map(i => lamps.data[8 * i + 2]!).toSorted((a, b) => a - b)
  assert.deepEqual(ways, [100, 200, 450])
})

test('clouds are the same each time, and half the sky is half of it', () => {
  const heaps = paintHeaps()
  assert.deepEqual(heaps, paintHeaps())
  assert.equal(heaps.length, HEAPS.width * (HEAPS.near + HEAPS.far) * 4)
  const high = paintHigh()
  const covered = high.filter(value => value >= 128).length / high.length
  assert.ok(Math.abs(covered - 0.5) < 0.01)
})

test('fire shines, smoke does not', () => {
  assert.equal(shineOf(1120)?.lamp, LAMP.spark)
  assert.equal(shineOf(1385), undefined)
})
