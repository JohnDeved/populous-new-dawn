// What the records say of a minute of a match must be what the player really saw.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMinute, tellMinute } from '../bridge/match-minute.ts'
import { skip } from './match-play.ts'
import { play, table } from './match-table.ts'

/** Commands: choose only this one, and send. The first walks to a place. */
const [PICK, SEND, WALK] = [0x7b, 0x57, 3]

test('a minute has the line, the corrections and the orders of the player', { skip }, async t => {
  const one = await table(t)
  const { game, match, order, orders, other, server, turn, wait } = one
  const { minute } = match.log
  play(one, 30)
  const calm = minute.take()!
  assert.deepEqual([calm.turn, calm.turns, calm.moved, calm.skipped, calm.lost], [1, 29, 0, 0, 0])
  // Turns that are closed now and as he has seen them are no mistake
  assert.deepEqual(calm.wrong, [0, 0])
  assert.deepEqual(calm.trip, [100, 100, 100])
  assert.ok(calm.ahead[0]! >= 2 && calm.cost > 0)
  assert.ok(Math.max(...calm.quiet) < 100, `${calm.quiet}`)
  assert.ok(calm.still[0] === 0 && calm.still[1]! < 100 && calm.still[2] === 1, `${calm.still}`)

  // Nothing comes for a second. Meanwhile somebody of the others walks away
  const closed = match.turn - 2
  for (let i = 0; i < 12; i++) turn()
  const { id } = one.braves(1).at(-1)!
  const { start_x, start_y } = game.tribe(0)
  const far = ((start_x >> 8) & 0xfe) | (start_y & 0xfe00)
  server(closed + 1, other(closed + 2, 1, PICK, 0, id), other(closed + 2, 1, SEND, WALK, far))
  for (let i = 0; i < 3; i++) turn()
  const hole = minute.take()!
  assert.ok(Math.max(...hole.quiet) >= 1000, `${hole.quiet}`)
  assert.ok(hole.corrected >= 1 && hole.moved >= 1)
  const [at, people, way, seat] = hole.worst[0]!
  assert.ok(at! > closed && people! >= 1 && way! > 112 && seat === 1, `${hole.worst}`)
  assert.ok(hole.wrong[1]! > 0 && hole.wrong[0]! >= hole.wrong[1]!)

  // The server gives his order a later turn. He has nobody in his hand, but it is an order
  play(one, 10)
  minute.take()
  turn(() => order(PICK, 0, one.braves()[0]!.id))
  const own = orders().at(-1)!
  const wanted = new DataView(own.buffer, own.byteOffset).getUint32(0, true)
  server(match.turn, other(wanted, 1, PICK, 0, id))
  const moved = new Uint8Array(20)
  new DataView(moved.buffer).setUint32(0, match.turn + 2, true)
  moved.set(own, 5)
  server(match.turn, moved)
  wait(1000)
  turn()
  const late = minute.take()!
  assert.equal(late.late, 1)
  assert.ok(late.away >= 1000)
  // And it is never too long for the server
  assert.ok(JSON.stringify(late).length < 1000)
  assert.match(
    tellMinute(hole),
    /ping .* people moved.* holes in the line, up to 1\d{3} ms\n.*worst turn/
  )
  // Nothing was on the screen since
  assert.equal(minute.take(), undefined)
})

test(
  'a picture that stands and then jumps is in it, and a line that was gone',
  { skip },
  async t => {
    const one = await table(t)
    const { match, order, server, turn, wait } = one
    const { minute } = match.log
    play(one, 30)
    minute.take()
    turn(() => order(PICK, 0, one.braves()[0]!.id))
    const { closed } = match
    for (let i = 0; i < 60; i++) turn()
    match.reconnected()
    server(closed + 70)
    for (let i = 0; i < 5; i++) turn()
    const seen = minute.take()!
    const [times, longest, step] = seen.still
    assert.ok(times === 1 && longest! > 1000 && longest! < 2500 && step! > 20, `${seen.still}`)
    assert.equal(seen.broke, 1)
    assert.match(
      tellMinute(seen),
      /1 times the picture stood, up to \d{4} ms \| it went \d+ turns at once/
    )
    // He leaves while it stands
    for (let i = 0; i < 60; i++) turn()
    const last = minute.take()!.still
    assert.ok(last[0] === 1 && last[1]! > 1000, `${last}`)
    // After a sleep the first tick comes before the news
    server(match.turn)
    play(one, 20)
    minute.take()
    wait(60_000)
    turn()
    server(match.closed + 700)
    for (let i = 0; i < 20; i++) turn()
    const { still } = minute.take()!
    assert.ok(still[2]! < 3, `${still}`)
    // One of an older page
    const { still: _, broke: __, again: ___, ...old } = seen
    assert.ok(isMinute(old) && !tellMinute(old as typeof seen).includes('stood,'))
  }
)

test('what a page does while it catches up or nobody sees it is no trouble', { skip }, async t => {
  const one = await table(t)
  const { game, match, other, server, turn, wait } = one
  const { minute } = match.log
  // After a reload everything comes again, also an order of his own that was late, and the picture jumps
  const old = other(300, 0, PICK, 0, 1)
  new DataView(old.buffer).setUint32(5, 290, true)
  server(500, old)
  for (let i = 0; i < 5; i++) turn()
  while (match.behind) match.work(1000, true)
  turn()
  const caught = minute.take()!
  assert.deepEqual([caught.late, caught.skipped, caught.still[0]], [0, 0, 0])
  assert.ok(caught.still[2]! <= 1, `${caught.still}`)

  // A better guess is there, and then the page is hidden for half a minute. The next tick can have a turn or none
  const { start_x, start_y } = game.tribe(0)
  const to = ((start_x >> 8) & 0xfe) | (start_y & 0xfe00)
  for (const hasTurn of [true, false]) {
    play(one, 20)
    minute.take()
    const first = match.turn - 1
    const { id } = one.braves(1).at(-1)!
    server(first - 1, other(first, 1, PICK, 0, id), other(first, 1, SEND, WALK, to))
    game.tick({ turn: false })
    wait(30_000)
    game.tick({ turn: hasTurn })
    turn()
    const { wrong, away, still } = minute.take()!
    assert.ok(still[1]! < 250, `${still}`)
    assert.ok(away >= 30_000 && wrong[1]! < 1000, `${away} away, ${wrong} wrong, ${hasTurn}`)
  }

  // The better guess comes in the last turn before the sleep, and the first tick after it has a turn
  play(one, 20)
  minute.take()
  const first = match.turn - 1
  const { id } = one.braves(1).at(-1)!
  server(first - 1, other(first, 1, PICK, 0, id), other(first, 1, SEND, WALK, to))
  game.tick({ turn: false })
  turn()
  wait(30_000)
  turn()
  turn()
  const { wrong, corrected } = minute.take()!
  assert.ok(corrected > 0 && wrong[1]! < 1000, `${wrong} wrong`)
})

test('not all that a page can send is a minute', () => {
  const good = { turn: 1, trip: [], quiet: [], ahead: [], wrong: [0, 0], worst: [] }
  assert.ok(isMinute(good))
  const wrongs = [
    { turn: 1 },
    { ...good, worst: [1] },
    { ...good, wrong: [] },
    { ...good, fps: 5 },
    { ...good, still: [1] },
    { ...good, moved: [1] },
    { ...good, trip: [[1]] },
  ]
  for (const wrong of wrongs) assert.ok(!isMinute(wrong))
})
