import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Color } from 'three/webgpu'
import type { Sky } from '../../parts.ts'
import { Daytime, huesAt, lightAt, placeAt, USUAL } from './daytime.ts'
import type { Heaven } from './heaven.ts'
import { type Hues, ROWS } from './hues.ts'
import { Air, PLAIN } from './moods.ts'

const own: Hues = {
  rows: Float32Array.from(
    { length: ROWS * 6 },
    (_, i) => 0.4 + (i % 3) * 0.1 + (i % 6 > 2 ? 0.1 : 0)
  ),
  clouds: [new Color('#fff'), new Color('#ccd'), new Color('#99a')],
  isClosed: false,
}
const day = (hour?: number): Sky => ({ hour, runs: false, minutes: 1 })
/** Shows a sky, and what the heaven has got. */
function begin() {
  const got: Hues[] = []
  const heaven = { dye: (hues: Hues) => void got.push(hues) } as unknown as Heaven
  const [air, time] = [new Air(), new Daytime()]
  air.show(PLAIN)
  time.mission(own)
  return { air, got, look: (seconds: number, sky: Sky) => time.look(seconds, sky, air, heaven) }
}
const bright = ({ r, g, b }: Color) => 0.3 * r + 0.6 * g + 0.1 * b
const minutes = Array.from({ length: 24 * 60 }, (_, i) => i / 60)

test('without an hour the light of the mission is not touched, and it comes back whole', () => {
  const { air, got, look } = begin()
  const state = () =>
    JSON.stringify(
      [air.toSun, air.light, air.above, air.below, air.hazy, air.lamps].map(one => one.value)
    )
  const before = state()
  assert.ok(!look(0, day()))
  assert.equal(got.length, 0)
  assert.ok(look(1, day(22)))
  assert.ok(!look(1, day(22)))
  assert.notEqual(state(), before)
  assert.ok(look(2, day()))
  assert.equal(state(), before)
  assert.equal(got.at(-1), own)
})

test('the sun stands at its usual place at the usual hour', () => {
  const [around, high] = placeAt(USUAL)
  assert.equal(around, PLAIN.sun[0])
  assert.ok(Math.abs(high - PLAIN.sun[1]) < 0.2)
})

test('flat ground is never near black, and brightest by day', () => {
  const { air, look } = begin()
  const flat = (hour: number) => {
    look(0, day(hour))
    return bright(air.light.value) * air.toSun.value.y + bright(air.above.value)
  }
  const all = minutes.map(flat)
  assert.ok(Math.min(...all) > 0.2)
  assert.ok(Math.max(...all) < 1.3)
  assert.ok(flat(22) < 0.4 * flat(12))
})

test('nothing jumps from one minute to the next', () => {
  const { air, got, look } = begin()
  const now = (hour: number) => {
    look(0, day(hour))
    const { rows, clouds } = got.at(-1)!
    // The light on what faces it. Its direction may change where it has none
    const { light, toSun, above, below, hazy, lamps } = air
    const sun = toSun.value.toArray().map(one => one * bright(light.value))
    const colours = [light.value, above.value, below.value, ...clouds]
    return [...sun, ...colours.flatMap(one => one.toArray()), hazy.value, lamps.value, ...rows]
  }
  let last = now(minutes.at(-1)!)
  for (const hour of minutes) {
    const next = now(hour)
    const step = Math.max(...next.map((one, i) => Math.abs(one - last[i]!)))
    assert.ok(step < 0.05, `${step} at ${hour}`)
    last = next
  }
})

test('the time runs with the clock of the game and stands still with it', () => {
  const { look } = begin()
  const sky = { ...day(), runs: true }
  look(10, sky)
  look(10.5, sky)
  assert.equal(sky.hour, USUAL + 0.2)
  look(10.5, sky)
  // Another game was loaded
  look(500, sky)
  assert.equal(sky.hour, USUAL + 0.2)
})

test('a mission in the evening has a sky of the day at noon', () => {
  const dark = { ...own, rows: own.rows.map(one => one * 0.05) }
  assert.ok(huesAt(lightAt(12), dark).rows[1]! > 0.4)
  assert.equal(huesAt(lightAt(12), own).rows[1], own.rows[1])
})
