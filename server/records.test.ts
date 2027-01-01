/** What is written down of a match, with a real SQLite in place of D1. */
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import type { Database } from 'cloudflare:workers'
import { pass, Place, type Page } from './place.ts'
import { forget } from './records.ts'

function records() {
  const sqlite = new DatabaseSync(':memory:')
  let [batches, broken] = [0, false]
  const db: Database = {
    prepare: query => {
      const made = (values: (string | number | null)[]) => ({
        bind: (...all: (string | number | null)[]) => made(all),
        run: () => sqlite.prepare(query).run(...values),
      })
      return made([])
    },
    async batch(all) {
      batches++
      if (broken) throw new Error('D1_ERROR: daily limit')
      for (const one of all) (one as unknown as { run(): void }).run()
    },
  }
  const all = (query: string) =>
    sqlite
      .prepare(query)
      .all()
      .map(one => ({ ...one }))
  return {
    db,
    rooms: () => all('SELECT * FROM rooms ORDER BY made'),
    people: () => all('SELECT * FROM people ORDER BY number'),
    get batches() {
      return batches
    },
    breaks: () => (broken = true),
  }
}
function answer(seconds: number, ...pages: Page[]) {
  for (let i = 0; i < seconds; i++) {
    pass(1000)
    for (const page of pages) page.say('here')
  }
}
function begin(place: Place) {
  const a = place.join('ann', { new: '1' }, 'DE')
  pass(4000)
  const gone = place.join('guest', {}, 'US')
  pass(4000)
  gone.say({ leave: true })
  gone.gone()
  pass(12_000)
  const b = place.join('bob', {}, 'FR')
  a.say({ options: { map: 109, secret: 'x' }, places: 3 })
  for (const one of [a, b]) one.ready()
  a.say({ start: true })
  assert.ok(a.room().playing)
  return { a, b }
}

test('a match stands there with its players, their countries and their lines', () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  const [room] = kept.rooms()
  assert.deepEqual([room!.state, room!.map, room!.ended], ['plays', 109, null])
  assert.ok((room!.began as number) > (room!.made as number))
  // Who has only looked in is not one of them
  assert.deepEqual(
    kept.people().map(({ name, country, here }) => [name, country, here]),
    [
      ['ann', 'DE', 1],
      ['bob', 'FR', 1],
    ]
  )
  for (const trip of [40, 60, 50, 900]) a.say({ trip })
  answer(61, a, b)
  const before = kept.rooms()[0]!
  assert.deepEqual([kept.people()[0]!.ping, kept.people()[0]!.worst], [50, 60])
  assert.ok((before.turns as number) >= 720)
  // His line breaks, and he comes back
  b.gone()
  const again = place.join('bob', { played: '1' }, 'FR')
  again.say({ leave: true })
  answer(2, a)
  const [over] = kept.rooms()
  assert.equal(over!.state, 'over')
  assert.ok((over!.ended as number) >= (over!.began as number) + 60_000)
  const bob = kept.people().find(({ name }) => name === 'bob')!
  assert.equal(bob.breaks, 1)
  assert.ok((bob.out as number) > 720)
  // What comes after that does not change it
  a.say({ leave: true })
  a.gone()
  assert.deepEqual([kept.rooms()[0]!.state, kept.rooms()[0]!.ended], ['over', over!.ended])
})

test('nothing secret is in there, and nobody else reads the country', () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  a.say({ chat: 'a word' })
  answer(61, a, b)
  const all = JSON.stringify([kept.rooms(), kept.people()])
  for (const word of ['ann---', 'bob---', 'a word', 'secret']) assert.ok(!all.includes(word), word)
  assert.ok(!JSON.stringify([a.said, b.said]).includes('DE'))
})

test('a match writes once in a minute, and a room that waits only when something happens', () => {
  const kept = records()
  const place = new Place(kept.db)
  const a = place.join('ann', { new: '1' })
  const waits = kept.batches
  for (let i = 0; i < 50; i++) a.say({ trip: 20 + i })
  pass(600_000)
  assert.equal(kept.batches, waits)
  const other = records()
  const { a: c, b: d } = begin(new Place(other.db))
  const { batches } = other
  answer(600, c, d)
  assert.ok(other.batches - batches <= 11, `${other.batches - batches}`)
})

test('when the records do not work the match goes on, and without them nothing is asked', async () => {
  const kept = records()
  kept.breaks()
  const { a, b } = begin(new Place(kept.db))
  answer(70, a, b)
  await Promise.resolve()
  assert.ok(a.turn() > 800)
  const { a: c, b: d } = begin(new Place())
  answer(5, c, d)
  assert.ok(c.turn() > 50)
})

test('a match whose players are all gone ends where its clock stood', async () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  answer(30, a, b)
  for (const one of [a, b]) one.gone()
  const at = Date.now()
  pass(3000)
  // An hour later
  pass(3_700_000)
  await place.match.alarm()
  const [room] = kept.rooms()
  assert.equal(room!.state, 'left')
  assert.ok(Math.abs((room!.ended as number) - at) < 20_000, `${(room!.ended as number) - at}`)
  assert.ok(kept.people().every(({ here }) => here === 0))
})

test('after 30 days it is gone', async () => {
  const kept = records()
  begin(new Place(kept.db))
  pass(3000)
  await forget(kept.db)
  assert.equal(kept.rooms().length, 1)
  const { now } = Date
  Date.now = () => now() + 31 * 24 * 3600 * 1000
  await forget(kept.db)
  Date.now = now
  assert.deepEqual([kept.rooms(), kept.people()], [[], []])
})
