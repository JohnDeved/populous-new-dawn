/** What is written down of a match, with a real SQLite in place of D1. */
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import type { Database, Statement } from 'cloudflare:workers'
import { fileOfKept, type Kept } from '../bridge/match-kept.ts'
import { askReplay, pass, Place, type Page } from './place.ts'
import { forget } from './records.ts'

function records() {
  const sqlite = new DatabaseSync(':memory:')
  let [batches, broken] = [0, false]
  const db: Database = {
    prepare: query => {
      const made = (values: Parameters<Statement['bind']>) => ({
        bind: (...all: Parameters<Statement['bind']>) => made(all),
        run: () =>
          sqlite
            .prepare(query)
            .all(...values.map(one => (one instanceof ArrayBuffer ? new Uint8Array(one) : one))),
      })
      return made([])
    },
    async batch<Row>(all: Statement[]) {
      batches++
      if (broken) throw new Error('D1_ERROR: daily limit')
      return all.map(one => ({ results: (one as unknown as { run(): Row[] }).run() }))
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
    people: () => all('SELECT * FROM people ORDER BY name'),
    replays: () => all('SELECT * FROM replays'),
    minutes: () => all('SELECT * FROM minutes ORDER BY seat, turn'),
    tracks: () => all('SELECT * FROM tracks ORDER BY seat, part'),
    get batches() {
      return batches
    },
    breaks: () => (broken = true),
  }
}
/** What is packed comes later, in real time. */
const packs = (place: Place) => Promise.all(place.works.splice(0))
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

test('of each minute it keeps what a player saw, and nothing but numbers', () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  const watcher = place.join('eve')
  const minute = {
    turn: 1,
    moved: 3,
    quiet: [90, 400],
    worst: [[700, 3, 512, 0, 7]],
    about: 'a card',
  }
  b.say({ minute })
  // The same one again, and one who only watches
  b.say({ minute: { ...minute, moved: 9 } })
  watcher.say({ minute })
  a.say({ minute: { ...minute, name: 'a word', deep: [[[1]]], long: Array(130).fill(1), x1: 5 } })
  for (const wrong of ['word', 5, null, [], {}, { turn: -1 }, { turn: 'a word' }])
    a.say({ minute: wrong })
  const [first, second, ...more] = kept.minutes()
  assert.deepEqual(more, [])
  assert.deepEqual([first!.seat, second!.seat], [0, 1])
  assert.deepEqual(JSON.parse(second!.seen as string), minute)
  assert.deepEqual(JSON.parse(first!.seen as string), { ...minute, deep: [[0]] })
  // Nobody can fill the records
  for (let turn = 2; turn < 50; turn++) b.say({ minute: { turn } })
  assert.ok(kept.minutes().length < 8)
  for (let i = 0; i < 10; i++) {
    answer(60, a, b)
    b.say({ minute: { turn: 1000 + i } })
  }
  assert.equal(kept.minutes().filter(({ turn }) => (turn as number) >= 1000).length, 10)
})

/** Turn and seat of each. */
const turns = (orders: number[][]) => orders.map(([turn, seat]) => [turn, seat])

test('who has the link of a match gets all of it, with what each player saw', async () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  const watcher = place.join('eve')
  b.order(0x57, 20)
  a.order(0x58, 10)
  const parts = ['AAAA', 'AQID', 'AQI=']
  for (const track of parts) b.say({ track })
  a.say({ track: 'BBBB' })
  watcher.say({ track: 'CCCC' })
  for (const wrong of ['a', 'no base 64', 5, null, 'A'.repeat(1950)]) a.say({ track: wrong })
  a.say({ minute: { turn: 1, trip: [], quiet: [], ahead: [], wrong: [0, 0], worst: [] } })
  answer(5, a, b)
  a.say({ health: { on: 'Firefox 146, Windows', behind: 0, errors: 0, result: 'won' } })
  await packs(place)
  const [room] = kept.rooms()
  const ours = 'https://stonehead.app'
  const get = (id: unknown, from = ours, success = true) =>
    askReplay(kept.db, `${id}`, from, success)
  const found = await get(room!.id)
  assert.deepEqual([found.status, found.headers.get('Access-Control-Allow-Origin')], [200, ours])
  const file = await fileOfKept((await found.json()) as Kept)
  assert.deepEqual(
    file.tracks!.map(({ seat, parts: all }) => [seat, ...all]),
    [
      [0, 'BBBB'],
      [1, ...parts],
    ]
  )
  assert.deepEqual(turns(file.came!), [
    [20, 1],
    [10, 0],
  ])
  assert.deepEqual(turns(file.orders), turns(file.came!).toReversed())
  // The computers of the players are nobody's business
  assert.deepEqual([file.plan.names!.slice(0, 2), file.minutes], [['ann', 'bob'], undefined])
  assert.equal((await get(crypto.randomUUID())).status, 404)
  assert.equal((await get(room!.id, 'https://example.com')).status, 403)
  assert.equal((await get(room!.id, ours, false)).status, 429)
  // Nobody can fill the records
  for (let i = 0; i < 50; i++) b.say({ track: 'AAAA' })
  assert.ok(kept.tracks().length < 16)
})

test('after 30 days it is gone', async () => {
  const kept = records()
  const { a } = begin(new Place(kept.db))
  a.say({ minute: { turn: 1 } })
  a.say({ track: 'AAAA' })
  pass(3000)
  await forget(kept.db)
  assert.equal(kept.rooms().length, 1)
  const { now } = Date
  Date.now = () => now() + 31 * 24 * 3600 * 1000
  await forget(kept.db)
  Date.now = now
  assert.deepEqual([kept.rooms(), kept.people(), kept.minutes(), kept.tracks()], [[], [], [], []])
})

test('it says how each one has ended, and how well it ran there', () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  a.say({ health: { on: 'Firefox 146, Windows', fps: 60, low: 31, behind: 1, errors: 0 } })
  b.say({
    health: { on: 'Safari 26, Mac', fps: 22.4, low: 9, behind: 3, errors: 2, error: 'room: x' },
  })
  answer(61, a, b)
  const person = (name: string) => kept.people().find(one => one.name === name)!
  const { machine, fps, low, behind, errors, error, how } = person('bob')
  assert.deepEqual(
    [machine, fps, low, behind, errors, error, how],
    ['Safari 26, Mac', 22, 9, 3, 2, 'room: x', null]
  )
  // A reload begins to count anew, and nothing of before is lost
  b.say({ health: { on: 'Safari 26, Mac', behind: 0, errors: 0, result: 'lost' } })
  b.say({ leave: true })
  answer(1, a)
  a.say({
    health: { on: 'Firefox 146, Windows', fps: 58, low: 30, behind: 1, errors: 0, result: 'won' },
  })
  a.say({ leave: true })
  pass(4000)
  assert.deepEqual([person('ann').how, person('bob').how], ['won', 'lost'])
  assert.deepEqual([person('bob').behind, person('bob').error], [3, 'room: x'])
})

test('a match that was won is over at that moment, however all leave after it', async () => {
  const on = 'Firefox 146, Windows'
  for (const way of ['together', 'tabs', 'late']) {
    const kept = records()
    const place = new Place(kept.db)
    const { a, b } = begin(place)
    answer(30, a, b)
    const at = Date.now()
    a.say({ health: { on, behind: 0, errors: 0, result: 'won' } })
    b.say({ health: { on, behind: 0, errors: 0, result: 'lost' } })
    if (way === 'late') answer(170, a, b)
    for (const one of [a, b]) {
      if (way !== 'tabs') one.say({ leave: true })
      one.gone()
    }
    pass(5000)
    const [room] = kept.rooms()
    assert.deepEqual([room!.state, room!.ended], ['over', at], way)
    assert.deepEqual(
      kept.people().map(({ how, breaks }) => [how, breaks]),
      [
        ['won', 0],
        ['lost', 0],
      ]
    )
    pass(3_700_000)
    await place.match.alarm()
    assert.deepEqual([kept.rooms()[0]!.state, kept.rooms()[0]!.ended], ['over', at], way)
  }
})

test('a page that changes its mind writes no more, and ends no match', () => {
  const kept = records()
  const { a, b } = begin(new Place(kept.db))
  answer(5, a, b)
  const { batches } = kept
  for (let i = 0; i < 300; i++) {
    b.say({ health: { on: 'x', result: i % 2 ? 'lost' : 'won' } })
    answer(1, a, b)
  }
  assert.ok(kept.batches - batches <= 7, `${kept.batches - batches}`)
  assert.equal(kept.people()[1]!.how, 'won')
  assert.ok(a.turn() > 3600)
  assert.equal(b.room().seats[0]!.out, false)
})

test('who leaves before the end has given up, and who is silent is gone', () => {
  for (const [leaves, how] of [
    [true, 'gave up'],
    [false, 'gone'],
  ] as const) {
    const kept = records()
    const { a, b } = begin(new Place(kept.db))
    answer(5, a, b)
    if (leaves) b.say({ leave: true })
    answer(330, a)
    assert.equal(kept.people().find(({ name }) => name === 'bob')!.how, how)
  }
})

test('a match that everybody leaves open is kept whole, and a page cannot write it again and again', async () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  a.order(0x55)
  for (let i = 1; i <= 30; i++) {
    answer(5, a, b)
    a.sum(60 * i - 12, i)
  }
  const { batches } = kept
  for (let i = 0; i < 100; i++) b.say({ health: { on: 'x', result: 'won' } })
  await packs(place)
  assert.ok(kept.batches - batches <= 2, `${kept.batches - batches}`)
  answer(10, a, b)
  const turn = a.turn()
  for (const page of [a, b]) page.gone()
  pass(1000)
  await packs(place)
  const row = () => kept.replays()[0] as { turns: number; sums: Uint8Array }
  const first = row()
  assert.ok(first.turns >= turn && first.turns <= turn + 12, `${first.turns} ${turn}`)
  assert.equal(gunzipSync(first.sums).length, 30 * 8)
  place.restart()
  pass(3_700_000)
  await place.match.alarm()
  await packs(place)
  assert.deepEqual([row().turns, row().sums], [first.turns, first.sums])
})

test('a short break of the others does not excuse who gives up, and who comes back is not gone', () => {
  const kept = records()
  const place = new Place(kept.db)
  const a = place.join('ann', { new: '1' })
  const [b, c] = [place.join('bob'), place.join('cat')]
  for (const one of [a, b, c]) one.ready()
  a.say({ start: true })
  answer(5, a, b, c)
  for (const one of [b, c]) one.gone()
  answer(2, a)
  a.say({ leave: true })
  const [d, e] = ['bob', 'cat'].map(name => place.join(name, { played: '1' })) as [Page, Page]
  answer(5, d, e)
  const how = () => kept.people().map(one => one.how)
  assert.deepEqual(how(), ['gave up', null, null])
  // Long enough away, and then back
  e.gone()
  answer(40, d)
  d.say({ leave: true })
  pass(5000)
  assert.deepEqual(how(), ['gave up', null, 'gone'])
})

test('who waits for somebody that has gone, and then leaves, has not given up', () => {
  const kept = records()
  const { a, b } = begin(new Place(kept.db))
  answer(5, a, b)
  b.gone()
  answer(60, a)
  a.say({ leave: true })
  pass(5000)
  assert.equal(kept.rooms()[0]!.state, 'over')
  assert.deepEqual(
    kept.people().map(({ name, how }) => [name, how]),
    [
      ['ann', null],
      ['bob', 'gone'],
    ]
  )
})

test('whatever a page says of itself, only what is wanted is written down', () => {
  const kept = records()
  const { a, b } = begin(new Place(kept.db))
  for (const health of [
    7,
    null,
    'x',
    [],
    { on: 5, fps: -1, low: NaN, errors: 1e12, result: 'king' },
  ])
    a.say({ health })
  b.say({
    health: { on: 'y'.repeat(900), error: `'); DROP TABLE people; --${'z'.repeat(900)}`, more: 1 },
  })
  answer(61, a, b)
  const [ann, bob] = kept.people() as [Record<string, unknown>, Record<string, unknown>]
  assert.deepEqual([ann.machine, ann.fps, ann.errors, ann.how], ['unknown', null, 9999, null])
  assert.deepEqual([(bob.machine as string).length, (bob.error as string).length], [40, 160])
})

test('a room that never starts stays one, and keeps who was there', async () => {
  const kept = records()
  const place = new Place(kept.db)
  const a = place.join('ann', { new: '1' }, 'DE')
  pass(5000)
  a.say({ leave: true })
  a.gone()
  pass(3_700_000)
  await place.match.alarm()
  const [room] = kept.rooms()
  assert.deepEqual([room!.state, room!.began], ['left', null])
  assert.ok((room!.ended as number) > (room!.made as number))
  assert.deepEqual(
    kept.people().map(({ name, here }) => [name, here]),
    [['ann', 0]]
  )
})

test('what comes right after an entry is written a moment later', () => {
  const kept = records()
  const place = new Place(kept.db)
  const a = place.join('ann', { new: '1' })
  a.say({ options: { map: 80 }, places: 2 })
  pass(1000)
  const b = place.join('bob')
  pass(5000)
  assert.deepEqual([kept.rooms()[0]!.map, kept.people().length], [80, 2])
  a.say({ leave: true })
  a.gone()
  pass(500)
  b.say({ leave: true })
  b.gone()
  pass(5000)
  assert.ok(kept.people().every(({ here }) => here === 0))
})

test('the end is a time of day, also when the clock has stood', () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  answer(60, a, b)
  for (const one of [a, b]) one.gone()
  pass(1_800_000)
  const [c, d] = ['ann', 'bob'].map(name => place.join(name, { played: '1' })) as [Page, Page]
  answer(10, c, d)
  d.say({ leave: true })
  answer(5, c)
  const [room] = kept.rooms()
  const length = ((room!.ended as number) - (room!.began as number)) / 1000
  assert.ok(length > 1860 && length < 1880, `${length}`)
  // Who only looks at a match that stands does not make it play
  const other = records()
  const still = new Place(other.db)
  const { a: e, b: f } = begin(still)
  answer(60, e, f)
  for (const one of [e, f]) one.gone()
  pass(1_800_000)
  const { seen } = other.rooms()[0]!
  still.join('cat', { watch: '1' })
  pass(5000)
  assert.equal(other.rooms()[0]!.seen, seen)
})

test('nobody gets what belongs to another one, also after a sleep', () => {
  const kept = records()
  const place = new Place(kept.db)
  const a = place.join('ann', { new: '1' }, 'DE')
  const guest = place.join('guest', {}, 'US')
  guest.say({ trip: 900 })
  pass(5000)
  guest.say({ leave: true })
  guest.gone()
  pass(5000)
  place.wake()
  const b = place.join('bob')
  b.say({ trip: 40 })
  // He watches first, and keeps his country on the way to a seat
  const c = place.join('cat', { watch: '1' }, 'FR')
  c.say({ team: 9 })
  pass(5000)
  const person = (name: string) => kept.people().find(one => one.name === name)!
  assert.deepEqual([person('bob').worst, person('bob').country], [40, null])
  assert.deepEqual([person('guest').worst, person('cat').country], [900, 'FR'])
  assert.ok(person('cat').team !== null)
  void a
})

test('breaks are added up over a restart, and a sleep alone writes nothing', () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a } = begin(place)
  const back = () => place.join('bob', { played: '1' })
  for (let i = 0; i < 2; i++) {
    const page = back()
    answer(2, a, page)
  }
  answer(60, a)
  place.restart()
  const [c, d] = [place.join('ann', { played: '1' }), back()]
  answer(61, c, d)
  const before = kept.people().find(({ name }) => name === 'bob')!.breaks as number
  assert.ok(before >= 2)
  d.gone()
  const again = back()
  answer(61, c, again)
  assert.equal(kept.people().find(({ name }) => name === 'bob')!.breaks, before + 1)
  const other = records()
  const room = new Place(other.db)
  const e = room.join('ann', { new: '1' })
  pass(5000)
  const { batches } = other
  for (let i = 0; i < 20; i++) {
    room.wake()
    e.say({ trip: 20 + 5 * i })
    e.say({ chat: 'x' })
    pass(60_000)
  }
  assert.equal(other.batches, batches)
})

test('a match is kept with all its orders, so that it can be played again', async () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  a.order(0x55)
  pass(1000)
  b.order(0x2a)
  for (const page of [a, b]) page.sum(5, 77)
  answer(5, a, b)
  assert.equal(kept.replays().length, 0)
  b.say({ leave: true })
  answer(3, a)
  await packs(place)
  const [row] = kept.replays() as [{ plan: string; orders: Uint8Array; sums: Uint8Array }]
  const plan = JSON.parse(row.plan)
  assert.deepEqual(
    [plan.map, plan.teams, plan.empty, plan.names.slice(0, 2)],
    [109, [2, 3, 1, 1], [2], ['ann', 'bob']]
  )
  const orders = gunzipSync(row.orders)
  const commands = Array.from({ length: orders.length / 20 }, (_, i) => [
    orders[20 * i + 4],
    orders[20 * i + 17],
  ])
  assert.deepEqual(commands, [
    [0, 0x55],
    [1, 0x2a],
    [1, 0x1c],
  ])
  assert.deepEqual([...new Uint32Array(new Uint8Array(gunzipSync(row.sums)).buffer)], [5, 77])
  assert.ok(!JSON.stringify(row.plan).includes('---'))
  // Built again it has heard no sums, and those of before stay
  for (const page of [a, b]) page.gone()
  place.restart()
  pass(3_700_000)
  await place.match.alarm()
  await packs(place)
  const [later] = kept.replays() as [typeof row]
  assert.deepEqual([later.sums, later.plan], [row.sums, row.plan])
  assert.ok(gunzipSync(later.orders).length >= orders.length)
})

test('a match is kept, also when all leave in the turn of its end', async () => {
  const kept = records()
  const place = new Place(kept.db)
  const { a, b } = begin(place)
  a.order(0x55)
  answer(5, a, b)
  a.say({ health: { on: 'x', result: 'won' } })
  for (const page of [a, b]) page.say({ leave: true })
  await packs(place)
  assert.equal(kept.replays().length, 1)
})
