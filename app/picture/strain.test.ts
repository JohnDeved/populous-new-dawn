import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pace } from './pace.ts'
import { Strain } from './strain.ts'

const USUAL = 1000 / 120

/** Plays seconds. `isLate`: whether a picture needs two refreshes. Tells when the card was found to have too much. */
function play(
  seconds: number,
  isLate: (time: number, picture: number, isHigh: boolean) => boolean,
  work = 3
) {
  const strain = new Strain()
  strain.rest(0)
  const changes: number[] = []
  let isHigh = false
  for (let [now, picture] = [0, 0]; now < 1000 * seconds; picture++) {
    now += isLate(now / 1000, picture, isHigh) ? 2 * USUAL : USUAL
    strain.look(now, USUAL, work)
    if (strain.isHigh !== isHigh) changes.push(now / 1000)
    isHigh = strain.isHigh
  }
  return changes
}

test('an even picture, a few late ones, and one stop change nothing', () => {
  assert.deepEqual(
    play(60, () => false),
    []
  )
  assert.deepEqual(
    play(60, (_, picture) => picture % 60 === 0),
    []
  )
  assert.deepEqual(
    play(60, time => time > 20 && time < 20.15),
    []
  )
})

test('late pictures of a slow processor change nothing', () => {
  assert.deepEqual(
    play(60, (_, picture) => picture % 10 === 0, 9),
    []
  )
})

test('a hard moment is noticed within a second, and is over soon after it', () => {
  const changes = play(60, (time, picture) => time > 20 && time < 30 && picture % 20 === 0)
  assert.equal(changes.length, 2)
  assert.ok(changes[0]! > 20 && changes[0]! < 21, `${changes}`)
  assert.ok(changes[1]! > 34 && changes[1]! < 37, `${changes}`)
})

test('while it stays hard the tries to go back become rare', () => {
  // Fewer pixels help, all of them are too many
  const changes = play(300, (time, picture, isHigh) => time > 10 && !isHigh && picture % 20 === 0)
  const tries = changes.filter((_, i) => i % 2)
  assert.ok(tries.length >= 4 && tries.length <= 8, `${tries}`)
  assert.ok(tries.at(-1)! - tries.at(-2)! > 59)
  // Each try is short
  for (let i = 1; i + 1 < changes.length; i += 2) assert.ok(changes[i + 1]! - changes[i]! < 1.2)
})

test('the page in the background is no strain', () => {
  const strain = new Strain()
  strain.rest(0)
  for (let i = 1; i < 60; i++) strain.look(3000 + 1000 * i, USUAL, 3)
  assert.equal(strain.isHigh, false)
})

/** The menu, which any card can draw, and then a mission. `cost`: refreshes for a picture with all pixels, and with fewer. */
function mission(rate: number, cost: readonly [number, number], seconds: number, later = rate) {
  const [pace, strain] = [new Pace(), new Strain()]
  let [now, eased, all] = [0, 0, 0]
  for (; now < 5000; now += 1000 / rate) {
    pace.rests(now)
    strain.rest(now)
  }
  for (const end = now + 1000 * seconds; now < end;) {
    pace.rests(now)
    strain.look(now, pace.usual, 3)
    all++
    if (strain.isHigh) eased++
    now += (1000 / later) * cost[strain.isHigh ? 1 : 0]
  }
  return { part: eased / all, isHigh: strain.isHigh, usual: pace.usual }
}

test('a card that is slow all the time is not taken for a slow screen', () => {
  for (const rate of [60, 120, 144]) assert.ok(mission(rate, [2, 1], 120).part > 0.8, `${rate}`)
})

test('a card that is slow with fewer pixels too keeps them if they help', () => {
  for (const cost of [
    [3, 2],
    [4, 3],
  ] as const)
    assert.ok(mission(120, cost, 300).part > 0.8, `${cost}`)
})

test('a slower screen is not taken for a slow card for long', () => {
  const { isHigh, usual } = mission(120, [1, 1], 30, 60)
  assert.equal(isHigh, false)
  assert.ok(Math.abs(usual - 1000 / 60) < 0.1)
})
