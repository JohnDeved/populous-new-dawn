import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Weathers } from '../../parts.ts'
import { Air, PLAIN } from './moods.ts'
import { Weather } from './weather.ts'

const begin = (wish: Weathers, seed = 3, bank = 'c') => {
  const [weather, air] = [new Weather(), new Air()]
  air.show(PLAIN)
  weather.mission(seed, bank, wish, air)
  return { weather, air }
}
/** Light on flat ground beside that of a clear day. */
const lightOf = ({ light, above, toSun }: Air) => {
  const { r, g, b } = light.value
  const sky = above.value
  return ((r + g + b) * toSun.value.y + sky.r + sky.g + sky.b) / 3
}

test('changing weather is the same each time, has no jumps and is mostly fair', () => {
  for (const bank of 'cgmt') {
    const [one, two] = [begin('changing', 5, bank), begin('changing', 5, bank)]
    let [bad, before] = [0, { ...one.weather.now }]
    for (let i = 1; i < 36_000; i++) {
      const time = i / 5
      one.weather.look(time, 'changing', one.air)
      two.weather.look(time, 'changing', two.air)
      const { now } = one.weather
      assert.deepEqual(now, two.weather.now)
      for (const name of ['cover', 'sun', 'sky', 'haze', 'rain', 'snow', 'dust'] as const) {
        assert.ok(Math.abs(now[name] - before[name]) < 0.03, `${bank} ${time} ${name}`)
      }
      before = { ...now }
      if (Math.max(now.rain, now.snow, now.dust, now.ash) > 0.1) bad++
    }
    assert.ok(bad > 0 && bad < 18_000, `${bank}: ${bad}`)
  }
})

test('people stay easy to see in every weather', () => {
  const usual = lightOf(begin('clear').air)
  for (const wish of ['sun', 'rain', 'storm', 'snow'] as const) {
    const { weather, air } = begin(wish)
    weather.look(1, wish, air)
    const part = lightOf(air) / usual
    assert.ok(part > 0.5 && part < 1.3, `${wish}: ${part}`)
  }
})

test('the weather stands still while the game does, and clear changes nothing', () => {
  const { weather, air } = begin('storm')
  for (let i = 0; i < 100; i++) weather.look(7, 'storm', air)
  assert.equal(weather.lines, 0)
  assert.equal(weather.blown, 0)
  const clear = begin('clear')
  clear.weather.look(1, 'clear', clear.air)
  assert.deepEqual(clear.air.light.value, begin('off').air.light.value)
  assert.equal(clear.air.dull.value.x, 0)
  assert.equal(clear.air.hazy.value, PLAIN.haze)
})

test('a loaded game has the weather that it had', () => {
  const [one, two] = [begin('changing', 10), begin('changing', 10)]
  for (let i = 1; i < 4300; i++) one.weather.look(i / 10, 'changing', one.air)
  for (const time of [429.95, 430]) two.weather.look(time, 'changing', two.air)
  assert.equal(one.weather.kind, two.weather.kind)
  assert.ok(Math.abs(one.weather.now.rain - two.weather.now.rain) < 0.01)
  assert.ok(Math.abs(one.weather.wet.value - two.weather.wet.value) < 0.3)
})

test('a storm at night is no darker than the darker of the two', () => {
  const night = begin('storm')
  night.air.light.value.multiplyScalar(0.25)
  night.air.above.value.multiplyScalar(0.4)
  night.weather.takes(night.air)
  const clear = lightOf(night.air)
  night.weather.look(1, 'storm', night.air)
  assert.ok(lightOf(night.air) > 0.85 * clear)
})
