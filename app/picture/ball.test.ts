// The ball of 2D-HD: there and back, and where it meets a line of sight.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Moment } from '../parts.ts'
import { COSINE, SINE, unwrapped, wrapped } from './ball.ts'
import { View } from './view.ts'

const near = (a: number, b: number, most: number, what = '') =>
  assert.ok(Math.abs(a - b) < most, `${what}: ${a} is not ${b}`)

const lookFrom = (pitch: number, back: number, radius: number) => {
  const view = new View(false)
  view.isRound = true
  const camera = { x: 9000, y: 60000, angle: 300, scale: 40786, pitch, centreX: 0, centreY: 16 }
  const screen = { width: 853, height: 480, panel: 100, scale: 1 }
  view.look({ camera: { ...camera, back, radius }, screen } as unknown as Moment)
  return view
}
/** Close up, the normal view, the high one, on the way, and the whole world right from above. */
const LOOKS: Parameters<typeof lookFrom>[] = [
  [1988, 6500, 9344],
  [1932, 6500, 11392],
  [1732, 7730, 11392],
  [1580, 13000, 10000],
  [1536, 48000, 8704],
]

test('a place on the ball leads back to its place on the map', () => {
  const [on, back] = [new Float64Array(3), new Float64Array(3)]
  for (const radius of [8704, 11392]) {
    for (let x = -12000; x <= 12000; x += 1500) {
      for (let z = -12000; z <= 12000; z += 1500) {
        for (const height of [-300, 0, 900]) {
          on.set([x, height, z])
          wrapped(on, radius)
          unwrapped(on[0]!, on[1]!, on[2]!, radius, back)
          near(back[0]!, x, 1e-5)
          near(back[1]!, height, 1e-5)
          near(back[2]!, z, 1e-5)
        }
      }
    }
  }
})

const row = (u: number, numbers: readonly number[]) =>
  numbers.reduceRight((sum, number) => sum * u + number, 0)

test('the rows of the shader are sine and cosine as far as anybody sees', () => {
  for (let half = 0; half < 1.35; half += 0.01) {
    near(row(half * half, SINE) * half, Math.sin(half), 2e-6)
    near(row(half * half, COSINE), Math.cos(half), 2e-7)
  }
})

test('what stands at a place of the screen is found again from there, in every view', () => {
  for (const look of LOOKS) {
    const view = lookFrom(...look)
    for (let across = -20; across <= 20; across += 4) {
      for (let down = -20; down <= 20; down += 4) {
        const [x, y] = [9000 + across * 512, 60000 + down * 512]
        if (!view.locate(x, y, 100)) continue
        const { x: right, y: below, depth } = view.found
        view.aim(right, below)
        view.reach(depth)
        near(view.reached[0]!, x, 1e-3)
        near(view.reached[1]!, y, 1e-3)
        near(view.reached[2]!, 100, 1e-3)
      }
    }
  }
})

test('a line of sight comes down to a height where `enter` says, and beside the ball it never does', () => {
  for (const look of LOOKS) {
    const view = lookFrom(...look)
    view.aim(476, 300)
    const depth = view.enter(700)
    view.reach(depth)
    near(view.reached[2]!, 700, 1e-3)
    view.reach(depth - 50)
    assert.ok(view.reached[2]! > 700)
  }
  const far = lookFrom(1536, 48000, 8704)
  far.aim(476, 80)
  assert.ok(far.enter(700) > -48000)
  far.aim(850, 5)
  assert.ok(Number.isNaN(far.enter(700)))
})

test('the normal view is nearly the one of the original in the middle of the picture', () => {
  const round = lookFrom(1932, 6500, 11392)
  const flat = new View(false)
  const camera = { x: 9000, y: 60000, angle: 300, scale: 40786, pitch: 1932, centreX: 0 }
  const screen = { width: 853, height: 480, panel: 100, scale: 1 }
  flat.look({ camera: { ...camera, centreY: 16, curvature: 46000 }, screen } as unknown as Moment)
  for (let ahead = -8; ahead <= 16; ahead += 4) {
    const [x, y] = [
      9000 + 512 * ahead * Math.sin(300 * (Math.PI / 1024)),
      60000 + 512 * ahead * Math.cos(300 * (Math.PI / 1024)),
    ]
    round.locate(x, y, 0)
    flat.locate(x, y, 0)
    near(round.found.y, flat.found.y, 12, `${ahead} cells ahead`)
  }
})
