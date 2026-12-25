import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, SHOW_TURN } from './clock.ts'

/** Plays `seconds` with a picture at each of the given distances, over and over. */
function play(seconds: number, distances: number[], length = (_time: number) => 25) {
  const clock = new Clock()
  let [ticks, turns, shown] = [0, 0, 0]
  const places: { now: number; tick: number; turn: number }[] = []
  for (let now = 0, i = 0; now <= seconds * 1000; now += distances[i++ % distances.length]!) {
    for (const due of clock.advance(now, () => length(now))) {
      if (due === SHOW_TURN) assert.equal(++shown, turns, 'the memory still holds the shown turn')
      else {
        ticks++
        if (due.turn) turns++
      }
    }
    places.push({ now, tick: ticks - 1 + clock.tickPart, turn: shown - 1 + clock.turnPart })
  }
  return { ticks, turns, places }
}

/** Milliseconds between the pictures of usual screens, and of a slow and uneven page. */
const RATES = [...[30, 60, 120, 144, 165, 240].map(rate => [1000 / rate]), [3, 40, 11, 90, 180]]

test('40 ticks and 12 turns per second at any rate', () => {
  for (const distances of RATES) {
    const { ticks, turns } = play(10, distances)
    assert.ok(Math.abs(ticks - 400) <= 8, `${ticks} ticks`)
    assert.ok(Math.abs(turns - 120) <= 1, `${turns} turns`)
  }
})

test('what is shown moves evenly', () => {
  for (const distances of RATES) {
    const { places } = play(5, distances)
    for (const { now, tick, turn } of places.slice(20)) {
      assert.ok(Math.abs(tick - (now / 25 - 1)) < 1e-6)
      // Between two turns the way of the last one is shown
      assert.ok(Math.abs(turn - (now - 50) / 83) < 1e-6)
    }
  }
})

test('shown time never jumps back when ticks get longer', () => {
  const { places } = play(3, [1000 / 144], now => (now > 1000 && now < 2000 ? 41 : 25))
  for (let i = 1; i < places.length; i++) {
    assert.ok(places[i]!.tick >= places[i - 1]!.tick - 1e-9)
    assert.ok(places[i]!.turn >= places[i - 1]!.turn - 1e-9)
  }
})

test('turns come in the same ticks as in the original', () => {
  const clock = new Clock()
  const turns: number[] = []
  let ticks = 0
  for (let now = 0; ticks < 28; now += 25) {
    for (const due of clock.advance(now, () => 25)) {
      if (due !== SHOW_TURN && due.turn) turns.push(ticks)
      if (due !== SHOW_TURN) ticks++
    }
  }
  assert.deepEqual(turns, [0, 4, 7, 10, 14, 17, 20, 24, 27])
})

test('a hidden page is not caught up with', () => {
  const { ticks } = play(60, [1000 / 60, 1000 / 60, 10_000])
  assert.ok(ticks < 100)
})
