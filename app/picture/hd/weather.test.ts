import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Weathers } from '../../parts.ts'
import { Air, PLAIN } from './moods.ts'
import { Weather } from './weather.ts'
import { DRIVEN } from './wet.ts'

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

test('missions begin with the weather that fits them, and a fair time follows a bad one', () => {
  for (const [mission, bank, kind] of [
    [1, 'c', 'clear'],
    [11, '6', 'storm'],
    [18, 'g', 'snow'],
    [23, 'u', 'ash'],
    [40, 'c', 'clear'],
    [82, 'j', 'storm'],
    [131, 'h', 'snow'],
  ] as const) {
    const { weather, air } = begin('changing', mission, bank)
    assert.equal(weather.kind, kind)
    const { rain, snow, ash } = weather.now
    // It is there from the first picture on, with wet ground or snow on it
    assert.equal(rain > 0.4, kind === 'storm')
    assert.equal(snow > 0.4, kind === 'snow')
    assert.equal(ash > 0.4, kind === 'ash')
    if (kind === 'clear') continue
    for (let time = 0; time < 300; time += 0.5) weather.look(time, 'changing', air)
    // Over lava ash also falls in a fair time
    assert.ok(weather.kind !== kind || kind === 'ash', weather.kind)
  }
})

test('people stay easy to see in every weather', () => {
  const usual = lightOf(begin('clear').air)
  for (const [wish, bank] of [
    ['sun', 'c'],
    ['rain', 'c'],
    ['storm', 'c'],
    ['snow', 'c'],
    // A sandstorm
    ['storm', '4'],
  ] as const) {
    const { weather, air } = begin(wish, 3, bank)
    weather.look(1, wish, air)
    const part = lightOf(air) / usual
    assert.ok(part > 0.5 && part < 1.3, `${wish}: ${part}`)
  }
})

test('a sandstorm colours the air, and nothing of it is left after', () => {
  const { weather, air } = begin('storm', 3, '4')
  const clear = begin('clear', 3, '4').air
  weather.look(1, 'storm', air)
  assert.equal(weather.kind, 'dust')
  for (const name of ['haze', 'low', 'high'] as const) {
    const { r, g, b } = air[name].value
    assert.ok(r > 1.2 * g && g > 1.2 * b, `${name}: ${r} ${g} ${b}`)
  }
  assert.ok(weather.streams.value.x > 0.9)
  // From the planet the sky is as ever
  weather.look(1, 'storm', air, 1)
  assert.equal(weather.streams.value.x, 0)
  assert.equal(air.sandy.value.w, 0)
  for (let time = 1; time < 12; time += 0.5) weather.look(time, 'clear', air)
  assert.deepEqual(air.haze.value, clear.haze.value)
  assert.deepEqual(air.light.value, clear.light.value)
  assert.equal(weather.streams.value.x, 0)
})

test('at night a sandstorm is no brighter than the night, so far things do not shine in it', () => {
  const { weather, air } = begin('storm', 3, '4')
  const part = (name: 'haze' | 'low' | 'light') => {
    const { r, g, b } = air[name].value
    return 0.3 * r + 0.6 * g + 0.1 * b
  }
  // A blue night
  for (const name of ['haze', 'low', 'middle', 'high'] as const)
    air[name].value.set(0.01, 0.02, 0.09)
  air.light.value.set(0.1, 0.16, 0.4)
  weather.takes(air)
  const [haze, light] = [part('haze'), part('light')]
  weather.look(1, 'storm', air)
  assert.ok(part('haze') <= haze, `${part('haze')} ${haze}`)
  assert.ok(Math.abs(part('haze') - part('low')) < 0.1 * haze, 'as bright as the sky behind it')
  assert.ok(part('light') < light)
})

test('dust and sand move evenly while a sandstorm comes and goes, however long the game has run', () => {
  const { weather, air } = begin('clear', 3, '4')
  const all = { streams: 0, rolled: 0, churned: 0 }
  const read = () => ({
    streams: weather.streams.value.y,
    rolled: weather.rolled,
    churned: weather.churned,
  })
  const steps = { calm: { ...all }, storm: { ...all } }
  // Half an hour is over
  for (let time = 0; time <= 1800; time += 0.5) weather.look(time, 'clear', air)

  let before = read()
  for (let i = 1; i < 400; i++) {
    weather.look(1800 + i / 20, i < 200 ? 'storm' : 'clear', air)
    const now = read()
    // The clock of the sand begins anew
    if (now.streams < before.streams) now.streams += DRIVEN.loop
    const moved = (name: keyof typeof all) => now[name] - before[name]
    // Not faster than a full storm at any time
    assert.ok(
      moved('churned') > 0 && moved('churned') < 0.0046 + 0.0002,
      `${i}: ${moved('churned')}`
    )
    assert.ok(moved('streams') > 0 && moved('rolled') > 0, `${i}`)
    for (const name of ['streams', 'rolled', 'churned'] as const) {
      if (i === 190) steps.storm[name] = moved(name)
      if (i === 399) steps.calm[name] = moved(name)
    }
    before = read()
  }
  assert.ok(steps.storm.rolled > 4 * steps.calm.rolled, 'dust is faster than mist')
  assert.ok(steps.storm.churned > 3 * steps.calm.churned)
  const { value: at } = weather.streams
  const still = { ...at }
  for (let i = 0; i < 9; i++) weather.look(1820 - 1 / 20, 'clear', air)
  assert.equal(weather.streams.value.y, still.y, 'in a pause')
  // And nothing jumps when that clock begins anew: the noise repeats after 8
  const { loop, large, small, changes } = DRIVEN
  for (const whole of [(loop * large) / 8, (loop * small) / 8, changes])
    assert.ok(Number.isInteger(whole))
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
