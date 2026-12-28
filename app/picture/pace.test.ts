// The frame limit: always as many refreshes between two pictures, on every screen.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pace, refreshesFor } from './pace.ts'

/** Refreshes between the pictures of some seconds. `missed`: refreshes that the browser does not tell of. */
function gapsOf(rate: number, limit: number, missed: (refresh: number) => boolean = () => false) {
  const pace = new Pace()
  pace.limit = limit
  const drawn: number[] = []
  for (let refresh = 1; refresh < 5 * rate; refresh++) {
    // Browsers tell the time with an error of a millisecond and more
    const now = (1000 * (refresh + 0.15 * Math.sin(refresh * 1.7))) / rate
    if (!missed(refresh) && !pace.rests(now) && refresh > 2 * rate) drawn.push(refresh)
  }
  return { pace, gaps: drawn.slice(1).map((refresh, i) => refresh - drawn[i]!) }
}

test('a limit of 60 is the nearest even rate of each screen', () => {
  const rates = [60, 75, 90, 100, 120, 144, 165, 240].map(rate => rate / refreshesFor(rate, 60))
  assert.deepEqual(rates, [60, 75, 45, 50, 60, 72, 55, 60])
  assert.equal(refreshesFor(59.94, 60), 1)
  assert.equal(refreshesFor(119.88, 60), 2)
})

test('all gaps are the same, and none is left out without a limit', () => {
  for (const [rate, every] of [
    [60, 1],
    [120, 2],
    [144, 2],
    [240, 4],
  ] as const) {
    const { pace, gaps } = gapsOf(rate, 60)
    assert.deepEqual([...new Set(gaps)], [every], `${rate}`)
    assert.equal(pace.rateFor(60), Math.round(rate / every))
    assert.deepEqual([...new Set(gapsOf(rate, 0).gaps)], [1])
  }
})

test('after a refresh that was missed the next picture comes at once', () => {
  const { gaps } = gapsOf(120, 60, refresh => refresh % 101 === 0)
  assert.ok(gaps.every(gap => gap === 2 || gap === 3))
  assert.ok(gaps.filter(gap => gap === 3).length <= 4)
})
