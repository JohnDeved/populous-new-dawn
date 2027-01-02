import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CardTime } from './card.ts'

/**
 * What is found of a card that `takes` so long for a picture. One comes each `apart` milliseconds, and the page works for
 * `work` of them. No more than `most` pictures wait for the card.
 */
async function found(takes: number, apart: number, work = 1, most = Infinity) {
  let now = 0
  let free = 0
  let answers: { at: number; answer: () => void }[] = []
  const card = new CardTime(() => now)
  const queue = {
    onSubmittedWorkDone: () =>
      new Promise<undefined>(done => answers.push({ at: free, answer: () => done(undefined) })),
  }
  /** The page is idle until then, and hears each answer as it comes. */
  const idle = async (until: number) => {
    const due = answers.filter(({ at }) => at <= until)
    answers = answers.filter(({ at }) => at > until)
    for (const { at, answer } of due) {
      now = Math.max(now, at)
      answer()
      await Promise.resolve()
    }
    now = until
  }
  for (let i = 0, next = 0; i < 400; i++) {
    next = Math.max(next + apart, now, free - most * takes)
    await idle(next)
    card.begin()
    now += work
    free = Math.max(free, now) + takes
    card.has(queue)
    card.end()
  }
  return card
}

test('a card that has time says how long it needs', async () => {
  for (const [takes, rate] of [
    [6, 60],
    [3, 144],
  ] as const) {
    const { least, most } = await found(takes, 1000 / rate)
    assert.equal(least, takes)
    assert.equal(most, takes)
  }
})

test('pictures that wait for each other do not count twice', async () => {
  // Too slow for the screen, and the browser lets three or any number wait. Then as many as it can, and 50 wait
  for (const [takes, apart, work, most] of [
    [22, 1000 / 60, 3, 3],
    [22, 1000 / 60, 3, Infinity],
    [1.8, 1.7, 0.4, 50],
  ] as const) {
    const card = await found(takes, apart, work, most)
    assert.ok(card.least > 0.85 * takes && card.least <= takes, `${takes}: ${card.least}`)
    assert.ok(card.most >= takes && card.most < 1.15 * takes, `${takes}: ${card.most}`)
  }
})

test('the work of the page is not the time of the card', async () => {
  // The card is done while the page works for the next picture, and the page hears it only then
  const { least, most } = await found(6, 1000 / 60, 11)
  assert.ok(least <= 6 && least > 5, `${least}`)
  assert.ok(most > 16, `${most}`)
})

test('it says nothing before there are enough answers, and nothing of pictures that were not drawn', async () => {
  const card = new CardTime()
  let asked = 0
  const queue = { onSubmittedWorkDone: () => (asked++, Promise.resolve(undefined)) }
  for (let i = 0; i < 100; i++) {
    card.begin()
    // Another look is made, and the last picture stays
    if (i < 20) card.has(queue)
    card.end()
  }
  await Promise.resolve()
  assert.equal(asked, 4)
  assert.equal(card.least + card.most, 0)
})
