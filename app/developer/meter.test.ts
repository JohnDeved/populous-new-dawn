import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Meter, PICTURES } from './meter.ts'

const near = (found: number, wanted: number, part = 0.01) =>
  assert.ok(Math.abs(found - wanted) <= wanted * part, `${found} is not ${wanted}`)

/** Plays pictures. The browser's clock goes in steps of `cut` milliseconds. */
function play(gaps: number[], { cut = 0, rules = 2, drawing = 3 } = {}) {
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
    now += rules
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
  const { perSecond, middle, hundredth, worst, missed } = meter.summary(0, meter.count)
  near(1000 / meter.screen, 60)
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
    const meter = play(Array(1000).fill(1000 / rate), { cut: 1, rules: 0.3, drawing: 0.7 })
    const { perSecond, sections } = meter.summary(0, 1000)
    near(perSecond, rate)
    near(1000 / meter.screen, rate, 0.05)
    near(sections[0]!.average, 0.3, 0.2)
    near(sections[1]!.average, 0.7, 0.2)
  }
})

test('a hidden page is no slow picture, and old pictures go', () => {
  const meter = play(Array(PICTURES + 10).fill(10))
  assert.equal(meter.has(5), false)
  assert.equal(meter.recent(1000), meter.count - 101)
  meter.skip()
  meter.begin(1e6)
  near(meter.summary(meter.count - 100, meter.count).worst, 10)
})
