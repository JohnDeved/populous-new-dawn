import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, SHOW_TURN } from './clock.ts'

/**
 * Plays `seconds` with a picture at each of the given distances, over and over. `hurries`: in this picture
 * the next tick cannot wait.
 */
function play(
  seconds: number,
  distances: number[],
  length = (_time: number, _ticks: number) => 25,
  hurries = (_time: number) => false
) {
  const clock = new Clock()
  let [ticks, turns, shown] = [0, 0, 0]
  /** The ticks that have a turn. */
  const withTurn: number[] = []
  const places: { now: number; tick: number; turn: number }[] = []
  for (let now = 0, i = 0; now <= seconds * 1000; now += distances[i++ % distances.length]!) {
    const due = clock.advance(
      now,
      () => length(now, ticks),
      () => hurries(now)
    )
    for (const one of due) {
      if (one === SHOW_TURN) assert.equal(++shown, turns, 'the memory still holds the shown turn')
      else {
        ticks++
        if (one.turn) turns = withTurn.push(ticks)
      }
    }
    places.push({ now, tick: ticks - 1 + clock.tickPart, turn: shown - 1 + clock.turnPart })
  }
  return { ticks, turns, withTurn, places }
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

/** Some ticks are longer, as while a reward flies: from these times on, and not at the start. */
const CHANGES = [0, 2000, 3950]
const lengths = (_: number, ticks: number) => (ticks > 80 && ticks < 120 ? 50 : 25)

test('ticks that come early are the same ones, and the shown time does not notice', () => {
  // A few pictures hurry, then most of them, then all
  for (const share of [0.1, 0.7, 1]) {
    for (const distances of RATES) {
      const late = play(6, distances, lengths)
      const early = play(6, distances, lengths, now => (now * 0.6180339887) % 1 < share)
      // So the game is no faster
      assert.ok(early.ticks - late.ticks <= 1)
      const { length } = late.withTurn
      assert.deepEqual(early.withTurn.slice(0, length), late.withTurn)
      for (const [i, { now, tick, turn }] of early.places.entries()) {
        const { tick: before, turn: turnBefore } = early.places[Math.max(i - 1, 0)]!
        assert.ok(tick >= before - 1e-9 && turn >= turnBefore - 1e-9, `back at ${now}`)
        // A tick that comes early makes the next ones longer a little sooner, or shorter
        if (CHANGES.some(change => Math.abs(now - change) < 250)) continue
        const wanted = late.places[i]!
        assert.ok(Math.abs(tick - wanted.tick) + Math.abs(turn - wanted.turn) < 1e-6, `at ${now}`)
      }
    }
  }
})

test('turns can be shown later, and there is always a tick between a turn and its places', () => {
  for (const rate of [60, 120]) {
    const [clock, late] = [new Clock(83, 25), new Clock()]
    let played = 0
    let least = Infinity
    for (let i = 0; i < 20 * rate; i++) {
      const now = (i * 1000) / rate
      for (const due of clock.advance(now, () => 25)) {
        if (due !== SHOW_TURN) played = due.turn ? now : played
        else if (i > rate) least = Math.min(least, now - played)
      }
      Array.from(late.advance(now, () => 25))
      if (i < rate) continue
      // Only the turns are later, by a tick
      assert.equal(clock.tickPart, late.tickPart)
      const behind = (late.turnPart - clock.turnPart + 1) % 1
      assert.ok(Math.abs(behind - 25 / 83) < 1e-6, `${behind}`)
    }
    assert.ok(least >= 25 - 1e-6 && least < 60, `${least} ms`)
  }
})
