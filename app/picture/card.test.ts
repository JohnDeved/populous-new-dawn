import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CardTime } from './card.ts'

/** What is found of a card that needs so long for a picture, if one comes each `apart` milliseconds. `most`: of them wait. */
async function found(takes: number, apart: number, most = Infinity): Promise<number> {
  let now = 0
  const card = new CardTime(() => now)
  const answers: { at: number; answer: () => void }[] = []
  let free = 0
  for (let i = 0; i < 400; i++) {
    // With too many waiting the browser gives the next one later
    now = Math.max(now + apart, free - most * takes)
    for (const { at, answer } of answers.splice(
      0,
      answers.findLastIndex(one => one.at <= now) + 1
    )) {
      const before = now
      now = at
      answer()
      await Promise.resolve()
      now = before
    }
    free = Math.max(free, now) + takes
    const at = free
    card.ask({
      onSubmittedWorkDone: () =>
        new Promise(done => answers.push({ at, answer: () => done(undefined) })),
    })
  }
  return card.usual
}

test('a card that has time says how long it needs', async () => {
  assert.equal(await found(6, 1000 / 60), 6)
  assert.equal(await found(3, 1000 / 144), 3)
})

test('pictures that wait for each other do not count twice', async () => {
  // Too slow for the screen, and the browser lets three or any number wait
  assert.ok(Math.abs((await found(22, 1000 / 60, 3)) - 22) < 1)
  assert.ok(Math.abs((await found(22, 1000 / 60)) - 22) < 1)
  // As many as it can, with many of them waiting all the time
  assert.ok(Math.abs((await found(1.8, 1.7, 50)) - 1.8) < 0.2)
})

test('it says nothing before there are enough answers, and without a queue', () => {
  const card = new CardTime()
  card.ask(undefined)
  assert.equal(card.usual, 0)
})
