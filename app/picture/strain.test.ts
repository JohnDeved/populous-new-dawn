import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pace } from './pace.ts'
import { Strain } from './strain.ts'

const USUAL = 1000 / 120
/** A card whose time is known. */
const exactly = (time: number) => ({ least: time, most: time })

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
    if (strain.steps > 0 !== isHigh) changes.push(now / 1000)
    isHigh = strain.steps > 0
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
  assert.equal(strain.steps, 0)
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
    if (strain.steps) eased++
    now += (1000 / later) * cost[strain.steps ? 1 : 0]
  }
  return { part: eased / all, isHigh: strain.steps > 0, usual: pace.usual }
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

/**
 * A card that needs so many milliseconds for a picture at each step, on a screen of this rate. `hard`: so many times as
 * long it takes at a time. Tells the steps, and how many pictures a second there were in the end.
 */
function weak(
  costs: readonly number[],
  rate: number,
  seconds: number,
  hard = (_time: number) => 1
) {
  const strain = new Strain()
  const usual = 1000 / rate
  strain.rest(0)
  const steps = new Set<number>()
  const path: number[] = []
  let last = 0
  for (let now = 0; now < 1000 * seconds;) {
    const cost = costs[strain.steps]! * hard(now / 1000)
    // The next refresh after the card is done
    now += usual * Math.max(Math.ceil((cost + 1) / usual), 1)
    strain.look(now, usual, 3, exactly(cost + 1))
    if (path.at(-1) !== strain.steps) path.push(strain.steps)
    steps.add(strain.steps)
    if (now > 1000 * (seconds - 10)) last++
  }
  return { path, rate: last / 10, steps: strain.steps }
}

test('a weak card gets so few pixels that it holds 60 pictures a second, and keeps them', () => {
  // All steps of a window of 1920 x 1080. The first changes nothing there
  const found = weak([26, 26, 19, 13], 60, 120)
  assert.deepEqual(found.path, [0, 1, 2, 3])
  assert.ok(found.rate > 59)
  assert.deepEqual(weak([21, 21, 15, 11], 60, 120).path, [0, 1, 2])
})

test('on a fast screen nobody loses pixels that can be seen for more than 60 pictures a second', () => {
  assert.equal(weak([11, 11, 8, 6], 144, 120).steps, 1)
})

test('after a battle that was too much all pixels come back', () => {
  const found = weak([9, 9, 7, 5], 60, 120, time => (time > 20 && time < 50 ? 2.6 : 1))
  assert.deepEqual(found.path, [0, 1, 2, 3, 2, 1, 0])
})

test('other programs that disturb cost no pixels that can be seen', () => {
  const strain = new Strain()
  strain.rest(0)
  let most = 0
  for (let [now, i] = [0, 0]; now < 60_000; i++) {
    now += i % 10 ? 1000 / 60 : 2000 / 60
    // The card itself has time
    strain.look(now, 1000 / 60, 3, exactly(6))
    most = Math.max(most, strain.steps)
  }
  assert.equal(most, 1)
})

test('a card on which pictures pile up is too slow, also if none of them comes late', () => {
  const strain = new Strain()
  strain.rest(0)
  let now = 0
  for (let i = 0; i < 600; i++) strain.look((now += 1000 / 60), 1000 / 60, 3, exactly(80))
  assert.equal(strain.steps, 0, 'on a fast screen a card can be far behind and still in time')
  for (let i = 0; i < 120; i++) strain.look((now += i % 10 ? 17 : 34), 1000 / 60, 3, exactly(80))
  assert.ok(strain.steps > 0)
  for (let i = 0; i < 600; i++) strain.look((now += 1000 / 60), 1000 / 60, 3, exactly(80))
  assert.equal(strain.steps, 3)
})

test('a card that seems to have no time for more pixels is asked again only after minutes', () => {
  // A card that slows down when it has little to do always seems busy
  const strain = new Strain()
  strain.rest(0)
  let now = 0
  for (let i = 0; i < 400; i++) strain.look((now += i % 10 ? 17 : 34), 1000 / 60, 3, exactly(15))
  const { steps } = strain
  assert.ok(steps > 0)
  const from = now
  while (strain.steps === steps && now < 1e7)
    strain.look((now += 1000 / 60), 1000 / 60, 3, exactly(12))
  assert.ok(now - from > 240_000 && now - from < 360_000, `${(now - from) / 1000} s`)
})

/** After a moment that was too much the card needs this. So many seconds until the step back, from `steps` on. */
function backAfter(
  card: { least: number; most: number },
  steps: number,
  pixelsAt?: (steps: number) => number
) {
  const strain = new Strain(pixelsAt)
  strain.rest(0)
  strain.steps = steps
  let now = 0
  while (strain.steps === steps && now < 1e6) strain.look((now += 1000 / 60), 1000 / 60, 3, card)
  return now / 1000
}

/** The pixels of a window in which one step changes little. */
const small = (steps: number) =>
  Math.min(1920 * 1200, [3_686_400, 2_073_600, 1_990_000, 921_600][steps]!)

test('the way back counts the pixels of this window', () => {
  // Nearly as many as before in 1920 x 1200, and a third more in a large one
  assert.ok(backAfter(exactly(12), 2, small) < 6)
  assert.ok(backAfter(exactly(12), 2) > 240)
  // More than 1920 x 1080 is always tried
  assert.ok(backAfter(exactly(16), 1) < 6)
})

test('if the page cannot say how long the card takes the step back is tried after a minute', () => {
  const time = backAfter({ least: 6, most: 16 }, 2)
  assert.ok(time > 55 && time < 65, `${time} s`)
})

test('if such tries fail they become rare', () => {
  const strain = new Strain()
  strain.rest(0)
  strain.steps = 3
  const tries: number[] = []
  for (let [now, i] = [0, 0]; now < 3_600_000; i++) {
    const { steps } = strain
    // With more pixels it is too much, and then the page can say so
    now += steps < 3 && i % 10 === 0 ? 2000 / 60 : 1000 / 60
    strain.look(now, 1000 / 60, 9, steps < 3 ? exactly(19) : { least: 6, most: 16 })
    if (strain.steps < steps) tries.push(Math.round(now / 1000))
  }
  assert.ok(tries.length >= 9 && tries.length <= 14, `${tries}`)
  assert.ok(tries.at(-1)! - tries.at(-2)! > 290, `${tries}`)
})

test('a slow processor loses no pixels that can be seen, also if others disturb', () => {
  const strain = new Strain()
  strain.rest(0)
  let most = 0
  for (let [now, i] = [0, 0]; now < 60_000; i++) {
    now += i % 10 ? 1000 / 60 : 2000 / 60
    strain.look(now, 1000 / 60, 11, { least: 6, most: 16 })
    most = Math.max(most, strain.steps)
  }
  assert.equal(most, 1)
})

test('a slow processor, that hears late from the card, changes nothing', () => {
  const strain = new Strain()
  strain.rest(0)
  for (let [now, i] = [0, 0]; now < 60_000; i++)
    strain.look((now += 33), 1000 / 60, 28, exactly(30))
  assert.equal(strain.steps, 0)
})

test('who does not know the time of the card takes one step at the most', () => {
  const strain = new Strain()
  strain.rest(0)
  for (let [now, i] = [0, 0]; now < 60_000; i++) strain.look((now += i % 10 ? 17 : 34), 17, 3)
  assert.equal(strain.steps, 1)
})
