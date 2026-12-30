import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Meter, PICTURES } from './meter.ts'
import { Rhythm, rhythmOf } from './rhythm.ts'

const near = (found: number, wanted: number, part = 0.01) =>
  assert.ok(Math.abs(found - wanted) <= wanted * part, `${found} is not ${wanted}`)

/** Plays pictures. The browser's clock goes in steps of `cut` milliseconds. */
function play(gaps: number[], { cut = 0, engine = 2, drawing = 3 } = {}) {
  let now = 1000
  const clock = () => (cut ? Math.floor(now / cut) * cut : now)
  const meter = new Meter(clock)
  const [outer, inner] = [meter.section('outer'), meter.section('inner')]
  let time = now
  let late = 0
  for (const gap of gaps) {
    // The browser calls a little later than the time that it gives
    late = (late + 0.618) % 1
    now = time
    const given = clock()
    now += late
    meter.begin(given)
    meter.enter(outer)
    now += engine
    meter.enter(inner)
    now += drawing
    meter.leave()
    meter.leave()
    now += 1
    meter.end()
    time += gap
  }
  return meter
}

test('pictures per second, the middle, the worst and what was missed', () => {
  const gaps = Array.from({ length: 1001 }, (_, i) => (i % 50 === 7 ? 50 : 1000 / 60))
  const meter = play(gaps)
  meter.screen = 1000 / 60
  const { perSecond, middle, hundredth, worst, missed } = meter.summary(0, meter.count)
  near(perSecond, 1000 / ((49 * 1000) / 60 / 50 + 1))
  near(middle, 1000 / 60)
  near(hundredth, 50)
  near(worst, 50)
  assert.equal(missed, 40)
})

test('a section does not count what lies inside it', () => {
  const meter = play(Array(100).fill(10))
  const { work, sections } = meter.summary(0, 100)
  near(work.average, 6)
  assert.deepEqual(
    sections.map(({ name, average }) => [name, Math.round(average * 100) / 100]),
    [
      ['outer', 2],
      ['inner', 3],
      ['the rest', 1],
    ]
  )
})

test('averages are right with a clock in whole milliseconds, on every screen', () => {
  for (const rate of [60, 90, 120, 144]) {
    const meter = play(Array(1000).fill(1000 / rate), { cut: 1, engine: 0.3, drawing: 0.7 })
    const { perSecond, sections } = meter.summary(0, 1000)
    near(perSecond, rate)
    near(sections[0]!.average, 0.3, 0.2)
    near(sections[1]!.average, 0.7, 0.2)
  }
})

test('a hidden page is no slow picture, and old pictures go', () => {
  const meter = play(Array(PICTURES + 10).fill(10))
  assert.equal(meter.has(5), false)
  assert.equal(meter.recent(1000), meter.count - 100)
  meter.skip()
  meter.begin(1e6)
  near(meter.summary(meter.count - 100, meter.count).worst, 10)
})

test('a pause counts in the rate of this moment before it is over', () => {
  let now = 0
  const meter = new Meter(() => now)
  for (; now < 2000; now += 10) meter.begin(now)
  near(meter.now(1000), 100)
  now += 2990
  near(meter.now(1000), 2000 / 3010)
  meter.begin(now)
  now += 10
  meter.begin(now)
  near(meter.now(1000), 2000 / 3010)
  meter.skip()
  now += 5000
  near(meter.now(1000), 100)
})

test('the rhythm of the screen, also with a clock in whole milliseconds', () => {
  for (const rate of [60, 90, 120, 144, 240]) {
    for (const cut of [0.1, 1]) {
      const time = (i: number) => Math.floor((i * 1000) / rate / cut) * cut
      const gaps = Float64Array.from({ length: 16 }, (_, i) => time(i + 1) - time(i))
      gaps[3]! *= 2
      near(1000 / rhythmOf(gaps), rate, 0.05)
    }
  }
  assert.equal(rhythmOf(new Float64Array(16).fill(0.4)), 0)
  assert.equal(rhythmOf(Float64Array.from({ length: 16 }, (_, i) => 5 * i)), 0)
})

test('it asks at first, and once for each other rhythm that the game keeps to', () => {
  let [now, screen, slowest] = [0, 1000 / 120, 0]
  const meter = new Meter(() => now)
  const rhythm = new Rhythm(meter)
  rhythm.ask()
  /** Empty pictures during so many seconds, and what was missed in the last ten. */
  const run = (seconds: number) => {
    let empty = 0
    for (const end = now + seconds * 1000; now < end;) {
      if (rhythm.begin(now)) {
        meter.skip()
        empty++
        now += screen
        continue
      }
      meter.begin(now)
      now += Math.max(screen, slowest)
      rhythm.hear(meter.summary(meter.recent(10_000), meter.count))
    }
    return [empty, Math.round(1000 / meter.screen)]
  }
  assert.deepEqual(run(12), [17, 120])
  // The phone saves its battery
  screen = 1000 / 60
  assert.deepEqual(run(30), [17, 60])
  // The game is slow
  slowest = 1000 / 30
  assert.deepEqual(run(30), [17, 60])
  assert.ok(meter.summary(meter.recent(10_000), meter.count).missed > 290)
  slowest = 1000 / 20
  assert.deepEqual(run(20), [17, 60])
  for (const rate of [30, 20, 30, 20]) {
    slowest = 1000 / rate
    assert.deepEqual(run(20), [0, 60])
  }
  // The screen changes to and fro
  slowest = 0
  for (const rate of [120, 60, 120, 60]) {
    screen = 1000 / rate
    assert.deepEqual(run(20), [17, rate])
  }
})
