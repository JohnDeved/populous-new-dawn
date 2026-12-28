import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Color, Vector3 } from 'three/webgpu'
import type { Sky } from '../../parts.ts'
import { Daytime, huesAt, later, lightAt, MOONLIT, placeAt, USUAL } from './daytime.ts'
import type { Heaven } from './heaven.ts'
import { type Hues, ROWS } from './hues.ts'
import { Air, PLAIN } from './moods.ts'
import { lie } from './sun.ts'

const own: Hues = {
  rows: Float32Array.from(
    { length: ROWS * 6 },
    (_, i) => 0.4 + (i % 3) * 0.1 + (i % 6 > 2 ? 0.1 : 0)
  ),
  clouds: [new Color('#fff'), new Color('#ccd'), new Color('#99a')],
  isClosed: false,
}
const night = { ...own, rows: own.rows.map(one => one * 0.1) }
const day = (hour?: number): Sky => ({ hour, first: USUAL, runs: false, minutes: 10, wind: 1 })
const running = (): Sky => ({ ...day(), runs: true })
/** Shows a sky, and what the heaven has got. */
function begin(sky = day(), hues = own, turn = 0) {
  const got: Hues[] = []
  const [air, time] = [new Air(), new Daytime()]
  const dye = (given: Hues) => {
    got.push(given)
    air.cover.value.fromArray(PLAIN.cover)
  }
  air.show(PLAIN)
  time.mission(hues, turn, sky)
  // A turn each time, unless one is given
  let turns = turn
  const look = (seconds: number, next = ++turns) =>
    time.look(seconds, next, sky, air, { dye } as unknown as Heaven)
  return { air, got, sky, look }
}
const bright = ({ r, g, b }: Color) => 0.3 * r + 0.6 * g + 0.1 * b
const minutes = Array.from({ length: 24 * 60 }, (_, i) => i / 60)
/** All that is seen, as numbers. What has no light has no direction. */
function seen({ air, got }: ReturnType<typeof begin>): number[] {
  const { light, toSun, above, below, hazy, lamps, cover } = air
  const { rows, clouds } = got.at(-1)!
  const sun = toSun.value.toArray().map(one => one * bright(light.value))
  const colours = [light.value, above.value, below.value, ...clouds]
  const all = [...sun, ...colours.flatMap(one => one.toArray()), hazy.value, lamps.value, ...rows]
  return [...all, cover.value.y]
}
const most = (one: number[], two: number[]) =>
  Math.max(...one.map((value, i) => Math.abs(value - two[i]!)))

test('without an hour the light of the mission is not touched, and it comes back whole', () => {
  const { air, got, sky, look } = begin()
  air.cover.value.fromArray(PLAIN.cover)
  const parts = [air.toSun, air.light, air.above, air.below, air.hazy, air.lamps, air.cover]
  const state = () => JSON.stringify([...parts.map(one => one.value), air.rise])
  const before = state()
  assert.ok(!look(0))
  assert.equal(got.length, 0)
  sky.hour = 22
  assert.ok(look(1))
  assert.ok(!look(1))
  assert.notEqual(state(), before)
  sky.hour = undefined
  assert.ok(look(2))
  assert.equal(state(), before)
  assert.equal(got.at(-1), own)
})

test('sun and moon stand where the light of a mission comes from', () => {
  for (const hour of [USUAL, MOONLIT]) {
    const [around, high] = placeAt(hour)
    assert.ok(Math.abs(around - PLAIN.sun[0]) < 1e-9)
    assert.ok(Math.abs(high - PLAIN.sun[1]) < 1e-9)
  }
})

test('flat ground is never near black, and brightest by day', () => {
  const { air, sky, look } = begin()
  const flat = (hour: number) => {
    sky.hour = hour
    look(0)
    return bright(air.light.value) * air.toSun.value.y + bright(air.above.value)
  }
  const all = minutes.map(flat)
  assert.ok(Math.min(...all) > 0.18)
  assert.ok(Math.max(...all) < 1.3)
  assert.ok(flat(22) < 0.4 * flat(12))
})

test('nothing jumps from one minute of the day to the next', () => {
  const begun = begin(day(minutes.at(-1)))
  begun.look(0)
  let last = seen(begun)
  for (const hour of minutes) {
    begun.sky.hour = hour
    begun.look(0)
    const next = seen(begun)
    assert.ok(most(next, last) < 0.06, `${most(next, last)} at ${hour}`)
    last = next
  }
})

test('while the time runs the sun moves in every picture, always as far', () => {
  const { air, sky, look } = begin(running())
  const steps: number[] = []
  look(0)
  let last = air.around
  for (let picture = 1; picture < 600; picture++) {
    look(picture / 60)
    steps.push(air.around - last)
    last = air.around
  }
  const usual = (((-12.8 * 15) / 390 / 60) * Math.PI) / 180
  for (const step of steps) assert.ok(Math.abs(step - usual) < 1e-9, `${step}`)
  assert.ok(sky.hour! > USUAL)
})

test('a mission begins in its own light, and goes on from there without a jump', () => {
  const usual = new Air()
  usual.show(PLAIN)
  for (const [hues, hour] of [
    [own, USUAL],
    [night, MOONLIT],
  ] as const) {
    const begun = begin(running(), hues)
    begun.look(0)
    assert.equal(begun.sky.hour, hour)
    const { air, got } = begun
    assert.ok(most([...got.at(-1)!.rows], [...hues.rows]) < 1e-6)
    assert.ok(most(air.light.value.toArray(), usual.light.value.toArray()) < 1e-6)
    assert.ok(most(air.toSun.value.toArray(), usual.toSun.value.toArray()) < 1e-6)
    let last = seen(begun)
    for (let picture = 1; picture < 70 * 30; picture++) {
      begun.look(picture / 30)
      const next = seen(begun)
      assert.ok(most(next, last) < 0.003, `${most(next, last)} after ${picture / 30}`)
      last = next
    }
  }
})

test('the violet sky of mission 5 is a night, and the bright ones are not', () => {
  const sky = (low: string, middle: string, high: string) => {
    const [one, two, three] = [low, middle, high].map(colour => new Color(colour)) as [
      Color,
      Color,
      Color,
    ]
    const rows = Array.from({ length: ROWS * 2 }, (_, i) => {
      const up = Math.floor(i / 2) / (ROWS - 1)
      const now = new Color()
      return up < 0.5 ? now.lerpColors(one, two, 2 * up) : now.lerpColors(two, three, 2 * up - 1)
    })
    return { ...own, rows: Float32Array.from(rows.flatMap(colour => colour.toArray())) }
  }
  // As the original paints them: missions 5, 7 and 25, then 1, 2, 4, 14 and 23
  for (const [hues, hour] of [
    [sky('#7a14b4', '#4c1a86', '#3c2860'), MOONLIT],
    [sky('#404c64', '#22364c', '#1a3040'), MOONLIT],
    [sky('#6a1c54', '#501a50', '#401c48'), MOONLIT],
    [sky('#b0c090', '#92a0ac', '#a09ca0'), USUAL],
    [sky('#cc3c74', '#8c3470', '#703c68'), USUAL],
    [sky('#44686a', '#406474', '#446070'), USUAL],
    [sky('#3484c0', '#346ca4', '#40608c'), USUAL],
    [sky('#c43000', '#a81800', '#8c0c00'), USUAL],
  ] as const) {
    const { sky: still, look } = begin(day(), hues)
    look(0)
    assert.deepEqual([still.first, still.hour], [hour, undefined])
    assert.equal(begin(running(), hues).sky.hour, hour)
  }
})

test('a day has its minutes, and more of them for the sun', () => {
  assert.ok(Math.abs(later(9, 600, 10) - 9) < 1e-9)
  assert.ok(Math.abs(later(5.6, 390, 10) - 18.4) < 1e-9)
  assert.ok(Math.abs(later(18.4, 209.999, 10) - 5.6) < 1e-3)
})

test('the time stands still with the game, and a saved game has its hour again', () => {
  const { sky, look } = begin(running())
  look(10, 7)
  look(10.2, 7)
  const { hour } = sky
  assert.ok(hour! > USUAL)
  look(10.6, 7)
  look(11, 7)
  assert.equal(sky.hour, hour)
  assert.equal(begin(running(), own, 3000).sky.hour, later(USUAL, 249, 10))
})

test('an hour that the player picks is there at once, also while a mission still turns into the running day', () => {
  const { air, sky, look } = begin(running())
  const flat = () => bright(air.light.value) * air.toSun.value.y + bright(air.above.value)
  look(10, 7)
  look(10.2, 7)
  assert.ok(flat() > 0.8)
  sky.hour = 23
  look(10.4, 8)
  assert.ok(flat() < 0.3, `${flat()}`)
  // The time goes on from there
  look(10.6, 9)
  assert.ok(sky.hour > 23 && flat() < 0.3)
})

test('a mission in the evening has a sky of the day at noon', () => {
  assert.equal(huesAt(lightAt(12), own).rows[1], own.rows[1])
  const { got, look } = begin(day(12), night)
  look(0)
  assert.ok(got[0]!.rows[1]! > 0.4)
})

test('the grid of the shadows stays on the land, whatever the hour', () => {
  const [air, across, up] = [new Air(), new Vector3(), new Vector3()]
  for (const hour of [7, USUAL, 12, 17]) {
    air.show({ ...PLAIN, sun: placeAt(hour) })
    const { value: sun } = air.toSun
    lie(sun, across, up)
    assert.ok(Math.abs(across.x - Math.SQRT1_2) < 1e-9 && Math.abs(up.x + Math.SQRT1_2) < 1e-9)
    // All along a ray of light lies on one place of the map
    assert.ok(Math.abs(across.dot(sun)) < 1e-9 && Math.abs(up.dot(sun)) < 1e-9)
    // The light of a mission falls along the map
    if (hour === USUAL) assert.ok(Math.abs(across.y) < 1e-9)
  }
})
