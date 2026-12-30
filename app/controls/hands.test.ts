// Against recordings of the original, made with tests/original/camera.py and `tests/original/camera.ts --write`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Drag, Hands } from './hands.ts'

interface Part {
  name: string
  /** Place and angle. */
  start: [number, number, number]
  /** For each picture of the original: bits, drag, way of the mouse, place and angle after it. */
  pictures: number[]
}

const parts = JSON.parse(readFileSync(new URL('hands.json', import.meta.url), 'utf8')) as Part[]
const FIELDS = 7
const TICK = 25
/**
 * Furthest from the original, in map units (512 is a cell): it cuts off in every picture, up
 * to a unit for each axis and movement. The ways are 1,000 to 38,000 units long.
 */
const LIMITS: Record<string, number> = {
  'drag 1': 31, // pan
  'drag 2': 1, // turn
  'keys 1': 8, // forward half a second
  'keys 2': 10, // forward 0.1 seconds
  'keys 3': 39, // fast forward
  'keys 4': 34, // sideways
  'keys 5': 99, // diagonal
  'keys 6': 1, // turn
  'keys 7': 39, // forward and turn
  'keys 8': 70, // fast forward, then back
  'keys 9': 43, // edges of the screen
}

const near = (way: number, whole: number) => way - whole * Math.round(way / whole)

/** Plays a recording with pictures of these lengths, in milliseconds. Gives the largest errors. */
function play({ start, pictures }: Part, lengths: number[]) {
  const hands = new Hands()
  const [x, y, angle] = start
  const count = pictures.length / FIELDS
  let [apart, turned] = [0, 0]
  let now = 0
  let next = 0
  for (let i = 0; now < count * TICK - 1e-6; i++) {
    next += lengths[i % lengths.length]!
    // Keys go down and up when they did in the original, not with our pictures
    while (now < next - 1e-6 && now < count * TICK - 1e-6) {
      const tick = Math.floor(now / TICK + 1e-6)
      const [bits, drag, dx, dy, ...place] = pictures.slice(tick * FIELDS, (tick + 1) * FIELDS)
      const until = Math.min(next, (tick + 1) * TICK)
      const part = (until - now) / TICK
      hands.move(
        (until - now) / 1000,
        angle + hands.angle,
        bits!,
        drag as Drag,
        dx! * part,
        dy! * part
      )
      now = until
      if (now < (tick + 1) * TICK - 1e-6) continue
      apart = Math.max(
        apart,
        Math.hypot(near(x + hands.x - place[0]!, 0x10000), near(y + hands.y - place[1]!, 0x10000))
      )
      turned = Math.max(turned, Math.abs(near(angle + hands.angle - place[2]!, 0x800)))
    }
  }
  return { apart, turned }
}

for (const part of parts) {
  test(`the hands move the camera as the original: ${part.name}`, () => {
    for (const lengths of [[25], [1000 / 60], [1000 / 144], [3, 40, 11, 90]]) {
      const { apart, turned } = play(part, lengths)
      assert.ok(apart < LIMITS[part.name]!, `${apart} units at ${lengths}`)
      assert.ok(turned < 4, `${turned} of 2048 at ${lengths}`)
    }
  })
}

test('a held key moves evenly, and a drag follows the mouse at once', () => {
  const hands = new Hands()
  for (const dt of [0.003, 0.04, 0.007]) {
    const before = hands.y
    hands.move(dt, 0, 1)
    assert.ok(Math.abs(hands.y - before - 7680 * dt) < 1e-6)
  }
  hands.stop()
  hands.move(0.007, 0, 0, 1, 10, 0)
  assert.ok(Math.abs(hands.x + 10 * 12 * 1.59375) < 1e-6)
})
