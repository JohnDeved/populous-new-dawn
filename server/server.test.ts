/** The match server alone, see place.ts. */
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { answers, ask, Page, pass, Place, playing } from './place.ts'

const CODE = 'abcdefghij'
/** Bytes of a message that says where a player looks. */
const CAMERA = 76
const range = (many: number) => Array.from({ length: many }, (_, i) => i)
/** So long these pages answer the turns, as each page does once a second. */
function answer(seconds: number, ...pages: Page[]) {
  for (let i = 0; i < seconds; i++) {
    pass(1000)
    for (const page of pages) page.say('here')
  }
}

test('12 turns in a second, whatever the timer does', () => {
  const { a } = playing()
  answer(50, a)
  assert.equal(a.turn(), 600)
})

test('silence for five minutes and he is out, the other plays on', () => {
  const { a, b } = playing()
  answer(295, a)
  assert.deepEqual([a.orders(), a.room().seats[1]!.out], [[], false])
  answer(15, a)
  assert.deepEqual(
    a.orders().map(order => order.slice(1)),
    [[1, 0x1c]]
  )
  assert.equal(a.room().seats[1]!.out, true)
  b.order(0x55)
  pass(1000)
  assert.equal(a.orders().length, 1)
  assert.ok(Math.abs(a.turn() - 311 * 12) < 3)
})

test('who says nothing for five seconds is not here for the others, until he is heard again', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  const here = () => [a, cat].map(page => page.room().seats[1]!.here)
  answer(5, a)
  assert.deepEqual(here(), [true, true])
  const { writes } = place
  answer(1, a)
  assert.deepEqual(here(), [false, false])
  assert.equal(a.room().seats[0]!.here, true)
  const news = a.said.length
  answer(10, a)
  assert.equal(a.said.length, news)
  b.say('here')
  assert.deepEqual([here(), place.writes], [[true, true], writes + 1])
})

test('when no player is heard the clock stands, and nobody is out', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  answer(5, a, b)
  const { writes } = place
  answer(600, cat)
  assert.deepEqual([a.turn(), place.writes], [20 * 12, writes + 3])
  assert.ok(cat.room().seats.every(one => !one?.out && !one?.here))
  // One of them is back, also after the server has slept
  b.say('here')
  answer(2, b)
  assert.equal(b.turn(), 22 * 12)
  answer(20, cat)
  place.wake()
  a.say('here')
  answer(1, a)
  const turn = a.turn()
  answer(290, a)
  assert.equal(a.turn(), turn + 290 * 12)
  assert.equal(a.room().seats[1]!.out, false)
  answer(12, a)
  assert.equal(a.room().seats[1]!.out, true)
})

test('after a sleep with the clock standing all read who is back, and nobody else is', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  answer(25, cat)
  place.wake()
  const here = () => [a, cat].map(page => page.room().seats.flatMap(one => one?.here ?? []))
  a.say('here')
  assert.deepEqual(here(), [
    [true, false],
    [true, false],
  ])
  pass(500)
  b.say('here')
  answer(30, a, b)
  assert.deepEqual(here(), [
    [true, true],
    [true, true],
  ])
})

test('after a match and a sleep all who still read the result are here', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  for (const page of [a, b]) page.say({ leave: true })
  pass(5000)
  place.wake()
  cat.gone()
  for (const page of [a, b])
    assert.deepEqual(
      page.room().seats.flatMap(one => one?.here ?? []),
      [true, true]
    )
})

test('who is out does not keep the clock running, but once one team is left the match comes to its end', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  for (const page of [a, b, c]) page.ready()
  a.say({ start: true })
  a.say({ leave: true })
  answer(100, a)
  assert.deepEqual([a.turn(), a.room().seats[1]!.out], [15 * 12, false])
  // He is back, wins, and closes his tab without a word
  b.say('here')
  c.say({ leave: true })
  b.gone()
  answer(50, a, c)
  assert.equal(a.room().seats[1]!.out, false)
  answer(20, a, c)
  assert.equal(a.room().seats[1]!.out, true)
  assert.deepEqual(place.join('dan').socket.got, [{ refused: 'over' }])
})

test('who is away when the others give up has a minute to come back as the winner', () => {
  const { place, a, b } = playing()
  b.gone()
  answer(200, a)
  a.say({ leave: true })
  answer(50, a)
  assert.equal(a.room().seats[1]!.out, false)
  const bob = place.join('bob', { have: '1' })
  bob.say('here')
  answer(300, bob)
  assert.deepEqual(
    bob.room().seats.flatMap(one => one?.out ?? []),
    [true, false]
  )
})

test('after four hours all read once that the match is over, and nobody comes in again', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  const clock = place.match as unknown as { turn: number; began: number }
  // Three hours and 59 minutes are gone
  clock.turn = 239 * 60 * 12
  clock.began -= 239 * 60_000
  for (const page of [a, b]) page.say('here')
  answer(59, a, b)
  for (const page of [a, b, cat]) assert.equal(page.socket.readyState, WebSocket.OPEN)
  pass(2000)
  const { writes } = place
  for (const page of [a, b, cat]) {
    assert.deepEqual(
      page.said.filter(news => news.refused),
      [{ refused: 'over' }]
    )
    assert.equal(page.socket.readyState, WebSocket.CLOSED)
    place.match.webSocketClose(page.socket)
  }
  for (const name of ['ann', 'cat', 'dan'])
    assert.deepEqual(place.join(name, { played: '1' }).socket.got, [{ refused: 'over' }])
  pass(60_000)
  assert.equal(place.writes, writes)
  place.restart()
  assert.deepEqual(place.join('ann').socket.got, [{ refused: 'over' }])
})

test('a hidden page plays nothing, and is not out while it answers', () => {
  const { a, b } = playing()
  for (let i = 0; i < 300; i++) {
    pass(1000)
    a.sum(1, 1)
    b.say('here')
  }
  assert.deepEqual(a.orders(), [])
})

test('everybody hears of an order at once, with its turn, and a player can have several in one', () => {
  const { a, b } = playing()
  pass(1000)
  const now = b.turn()
  a.order(0x55)
  a.order(0x56)
  b.order(0x57)
  assert.deepEqual(b.orders(), [
    [now + 1, 0, 0x55],
    [now + 1, 0, 0x56],
    [now + 1, 1, 0x57],
  ])
  assert.equal(b.turn(), now)
})

test('nobody fills the turns far ahead, or one of them', () => {
  const { a, b } = playing()
  pass(1000)
  const now = b.turn()
  for (let i = 0; i < 400; i++) a.order(0x58)
  const turns = b.orders().map(([turn]) => turn)
  assert.equal(Math.max(...turns), now + 24)
  assert.equal(turns.length, 24 * 8)
})

test('an order gets the turn it asks for, but not a wild one, and never overtakes his last one', () => {
  const { a, b } = playing()
  pass(1000)
  const now = b.turn()
  a.order(0x55, now + 4)
  a.order(0x56, now + 2)
  b.order(0x57, now - 3)
  b.order(0x58, now + 1000)
  a.order(0x59)
  b.order(0x5a, 0xffffffff)
  assert.deepEqual(b.orders(), [
    [now + 4, 0, 0x55],
    [now + 4, 0, 0x56],
    [now + 1, 1, 0x57],
    [now + 24, 1, 0x58],
    [now + 4, 0, 0x59],
    [now + 24, 1, 0x5a],
  ])
})

test('orders of a player stay in their order over lost lines and restarts', () => {
  const { place, b } = playing()
  let a = place.join('ann')
  let given = 0
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < 1 + (round % 5); i++) {
      a.order(0x57 + (given++ % 7), round % 3 ? a.turn() + ((round * 7) % 20) : 0)
    }
    pass(15 + ((round * 37) % 200))
    if (round % 10 === 4) a = place.join('ann', { have: `${a.turn()}` })
    if (round % 10 === 9) {
      place.restart()
      a = place.join('ann')
    }
  }
  const late = place.join('bob').orders()
  assert.ok(b.orders().length > 0)
  // The packets are counted around 7, so a lost one or a changed order would show
  assert.deepEqual(
    late.map(order => order[2]),
    range(given).map(i => 0x57 + (i % 7))
  )
  assert.ok(late.every(([turn], i) => !i || turn >= late[i - 1]![0]))
})

test('a slow write holds back no order, only the end of its turn', () => {
  const { place, a, b } = playing()
  pass(9_970)
  place.slow = 30
  const now = b.turn()
  const heard = () => b.orders().map(order => order[2])
  a.order(0x55)
  a.order(0x56)
  assert.deepEqual(heard(), [0x55, 0x56])
  // The turn ends here, and with it comes the mark of the clock
  pass(35)
  a.order(0x57)
  assert.deepEqual(heard(), [0x55, 0x56, 0x57])
  assert.equal(b.turn(), now)
  pass(40)
  assert.equal(b.turn(), now + 1)
})

/** What a page has when its line is lost: it forgets the orders of open turns. */
const counted = (page: Page, turn = page.turn()) => page.orders().filter(order => order[0] <= turn)
/** Turn after turn, and in a turn as they came. */
const played = (orders: ReturnType<Page['orders']>) => orders.toSorted((x, y) => x[0] - y[0])

test('an order that was announced and then lost by a crash splits nobody', () => {
  let lost = 0
  for (const crash of range(80)) {
    const { place, a, b } = playing()
    place.slow = 30
    pass(500)
    for (let i = 0; i <= crash; i++) {
      if (i % 2) a.order(0x53 + (i % 14))
      else b.order(0x53 + (i % 14), b.turn() + 3)
      pass(5)
    }
    const announced = a.orders().length
    // Bob's line was gone a little earlier, so he knows less
    const [had, knew] = [counted(a), counted(b, b.turn() - 2)]
    const [haveA, haveB] = [`${a.turn()}`, `${b.turn() - 2}`]
    place.restart()
    place.slow = 0
    const [again, back] = [place.join('ann', { have: haveA }), place.join('bob', { have: haveB })]
    again.order(0x71)
    pass(3000)
    back.order(0x72)
    pass(3000)
    const all = place.join('ann', { have: '0' }).orders()
    assert.deepEqual(played([...had, ...again.orders()]), played(all), `crash ${crash}`)
    assert.deepEqual(played([...knew, ...back.orders()]), played(all), `crash ${crash}`)
    lost += announced - (all.length - 2)
  }
  assert.ok(lost > 0, 'no crash has lost anything, so this shows nothing')
})

test('a restart: no turn that was closed gets orders, and the match is where it would be', () => {
  for (const away of [0, 5, 60]) {
    const { place, a } = playing()
    a.order(0x57)
    pass(11_700)
    a.order(0x58)
    pass(300)
    const [at, before] = [a.turn(), a.orders()]
    place.restart()
    pass(away * 1000)
    const again = place.join('ann', { have: `${at}` })
    assert.deepEqual(again.orders(), [])
    const leap = again.turn() - at
    assert.ok(leap > 0 && leap <= Math.min(away, 10) * 12 + 37, `${leap} turns after ${away} s`)
    again.order(0x59)
    pass(200)
    assert.equal(again.orders()[0]![2], 0x59)
    assert.ok(again.orders()[0]![0] > again.turn() - 3)
    assert.deepEqual(place.join('bob').orders(), [...before, ...again.orders()])
  }
})

test('after a restart no turn comes again, whenever it was and however late the clock', () => {
  for (const late of [0, 900, 4900]) {
    for (const since of [0, 100, 5000, 9950]) {
      const { place, a } = playing()
      // The mark of the clock comes late, and then the turns catch up
      pass(9_990)
      mock.timers.setTime(Date.now() + late)
      pass(since)
      a.order(0x55, 0xffffffff)
      const last = a.orders()[0]![0]
      place.restart()
      const again = place.join('ann')
      again.order(0x56)
      const next = again.orders().at(-1)!
      assert.equal(next[2], 0x56)
      assert.ok(next[0] > last, `${next[0]} after ${last}, ${since} ms after the mark`)
    }
  }
})

/** The server does nothing for so long, and what comes meanwhile waits. */
function stands(ms: number, meanwhile: () => void) {
  mock.timers.setTime(Date.now() + ms)
  meanwhile()
}

test('after the server has stood still the turns catch up, and the orders count when they were given', () => {
  for (const ms of [300, 2400, 4900]) {
    const { a, b } = playing()
    pass(5000)
    const [from, missed] = [a.turn(), Math.floor((ms / 1000) * 12)]
    // Both have played on, and ordered for the turns that they have seen
    const wanted = [2, missed, missed + 5].map(turn => from + turn)
    stands(ms, () => wanted.forEach((turn, i) => (i % 2 ? a : b).order(0x55 + i, turn)))
    const takes = 60
    pass(takes)
    const since = Math.floor(((ms + takes) / 1000) * 12)
    assert.ok(Math.abs(a.turn() - from - since) < 2, `${a.turn() - from} after ${ms} ms`)
    assert.deepEqual(
      a.orders().map(([turn]) => turn),
      wanted
    )
    assert.ok(
      [a, b].every(one =>
        one.said.every(({ seats }) => seats?.every(who => !who || who.here) ?? true)
      )
    )
    // And then they come as always
    const before = a.turn()
    pass(1000)
    assert.ok(Math.abs(a.turn() - before - 12) < 2)
  }
})

test('after a long stop the clock goes on from where it was', () => {
  const { a } = playing()
  pass(5000)
  const from = a.turn()
  stands(8000, () => a.order(0x55, from + 41))
  pass(1000)
  assert.ok(a.turn() - from < 15, `${a.turn() - from}`)
  // As far ahead as always
  assert.equal(a.orders()[0]![0], from + 24)
  // His next ones count too, and nobody can order for the next minute
  for (let i = 0; i < 6; i++) a.order(0x57)
  assert.equal(a.orders().length, 7)
  pass(4000)
  a.order(0x56, 0xffffffff)
  assert.ok(a.orders().at(-1)![0] <= a.turn() + 24)
})

test('who opens a new line while the server stands still was never away', () => {
  const { place, a, b } = playing()
  pass(4000)
  for (const one of [a, b]) one.say('here')
  stands(4900, () => (a.say('here'), place.join('bob')))
  pass(400)
  const rooms = a.said.flatMap(({ seats }) => (seats ? [seats.map(one => one?.here)] : []))
  assert.ok(rooms.length > 1)
  assert.ok(rooms.every(all => !all.includes(false)))
})

test('after a restart no order is overtaken that was given in a stop before it', () => {
  for (const all of [false, true]) {
    const { place, a, b } = playing()
    pass(5000)
    stands(4700, () => a.order(0x55, a.turn() + 75))
    const [far] = a.orders()[0]!
    assert.ok(far > a.turn() + 41)
    pass(60)
    // The lines go before the object does, or with it
    if (all) for (const one of [a, b]) one.gone()
    pass(200)
    place.restart()
    const again = place.join('ann')
    again.order(0x56)
    assert.ok(again.orders().at(-1)![0] > far)
  }
})

test('a try that the page has given up does not throw out the next one', () => {
  for (const plays of [false, true]) {
    const { place, a } = plays ? playing() : { place: new Place(), a: undefined }
    if (!a) place.join('ann', { new: '1' })
    const [first, good] = [
      { page: 'one', try: '2' },
      { page: 'one', try: '3' },
    ]
    const line = place.join('bob', good)
    const late = place.join('bob', first)
    assert.equal(late.said.at(-1)!.refused, 'again')
    assert.ok(line.said.every(({ refused }) => !refused))
    line.say('here')
    assert.ok(line.room().seats[1]!.here)
    // The next one of this page does, and so does another tab
    const next = place.join('bob', { page: 'one', try: '4' })
    assert.equal(line.said.at(-1)!.refused, 'again')
    place.join('bob', { page: 'two', try: '1' })
    assert.equal(next.said.at(-1)!.refused, 'again')
    // A page of before says nothing of it
    const old = place.join('bob')
    assert.ok(old.said.every(({ refused }) => !refused))
  }
})

test('a restart late in a match: everybody has five minutes to come back', () => {
  const { place, a, b } = playing()
  for (let i = 0; i < 90; i++) {
    pass(1000)
    a.sum(1, 1)
    b.sum(1, 1)
  }
  const have = `${b.turn()}`
  place.restart()
  const ann = place.join('ann')
  pass(700)
  assert.equal(place.join('bob', { have }).room().seats[1]!.out, false)
  for (let i = 0; i < 310; i++) {
    pass(1000)
    ann.say('here')
  }
  assert.equal(ann.room().seats[1]!.out, true)
})

test('who comes late gets everything exactly once, also what is not closed yet', () => {
  const { place, a, b } = playing()
  for (let i = 0; i < 40; i++) {
    a.order(0x53 + (i % 14), i % 4 ? a.turn() + (i % 20) : 0)
    b.order(0x53 + (i % 14))
    pass(130)
  }
  const [middle, all] = [a.turn() - 20, a.orders()]
  const late = place.join('bob', { have: '0' })
  assert.deepEqual(late.orders(), all)
  assert.equal(late.turn(), a.turn())
  const some = place.join('bob', { have: `${middle}` })
  assert.deepEqual(
    some.orders(),
    all.filter(([turn]) => turn > middle)
  )
  a.order(0x55)
  pass(500)
  assert.equal(some.orders().length, all.filter(([turn]) => turn > middle).length + 1)
  assert.equal(late.orders().length, all.length, 'the old line is dead')
})

test('nobody gets the seat of another without his id, and nobody hears it', () => {
  const { place, a, b } = playing()
  for (const id of ['', 'bob', 'bob------------', 'null', 'undefined'])
    assert.ok(place.join('bob', { id }).said[0]!.refused, id)
  pass(1000)
  assert.equal(b.socket.readyState, 1)
  const id = 'bob'.padEnd(20, '-')
  assert.ok(!JSON.stringify([a.said, b.said]).includes(id))
  // With it he is back, and what his old line still brings does not count
  const again = place.join('bob', { id })
  assert.equal(again.room().you, 1)
  assert.equal(b.said.at(-1)!.refused, 'again')
  b.order(0x55)
  again.order(0x56)
  assert.deepEqual(
    a.orders().map(order => order.slice(1)),
    [[1, 0x56]]
  )
})

test('orders of the interface go through, and no others', () => {
  const { a } = playing()
  const refused = [
    0x0c, 0x14, 0x1c, 0x20, 0x31, 0x3f, 0x43, 0x4f, 0x50, 0x76, 0x83, 0x84, 0x85, 0x86, 0xff,
  ]
  for (const command of [0x57, ...refused, 0x51]) a.order(command)
  pass(1000)
  assert.deepEqual(
    a.orders().map(order => order[2]),
    [0x57, 0x51]
  )
})

test('the fastest player is never cut, also after a hole in his line', () => {
  const { a, b } = playing()
  for (let second = 0; second < 180; second++) {
    // For the last minute nothing gets through, and then all at once
    if (second < 120) pass(1000)
    if (second === 120) pass(58_000)
    for (let i = 0; i < 12; i++) a.order(0x55)
    a.say('here')
    a.sum(1, 1)
    b.say('here')
  }
  assert.equal(a.socket.readyState, 1)
  assert.equal(a.room().seats[0]!.out, false)
})

test('who floods the server is cut, and not the others', () => {
  const { a, b } = playing()
  for (let i = 0; i < 200 && a.socket.readyState === 1; i++) {
    for (let k = 0; k < 40; k++) a.order(0x55)
    pass(1000)
    b.say('here')
  }
  assert.equal(a.said.at(-1)!.refused, 'flood')
  assert.equal(b.room().seats[0]!.here, false)
  assert.equal(b.socket.readyState, 1)
  b.bytes(new ArrayBuffer(3000))
  assert.equal(b.said.at(-1)!.refused, 'flood')
})

test('nobody fills the screens of the others with chat', () => {
  const { a, b } = playing()
  for (let i = 0; i < 1000 && a.socket.readyState === 1; i++) a.say({ chat: 'x'.repeat(200) })
  const lines = b.said.filter(news => news.chat).length
  assert.ok(lines > 50 && lines < 100, `${lines}`)
})

test('only his own team reads and sees what a player shows it', () => {
  const { a, b, place } = playing()
  a.say({ ally: 'attack now' })
  assert.deepEqual(
    a.said.at(-1),
    { chat: 'attack now', from: 0, team: true },
    'he reads it himself'
  )
  a.say({ beacon: [5, 65535] })
  assert.deepEqual(a.said.at(-1), { beacon: [5, 65535], from: 0 })
  assert.ok(!b.said.some(news => news.team || news.beacon), 'and not the other one')
  const many = () => a.said.filter(news => news.beacon).length
  for (const beacon of [[1], [1, 2, 3], [-1, 0], [0, 0x10000], [0.5, 0], ['1', 2], 5, null, {}])
    a.say({ beacon })
  assert.equal(many(), 1)
  // More than that would only be noise, and nobody is cut for it
  for (let i = 0; i < 20; i++) a.say({ beacon: [i, 0] })
  assert.equal(many(), 2)
  pass(2000)
  a.say({ beacon: [7, 7] })
  assert.equal(many(), 3)
  assert.equal(a.socket.readyState, 1)
  const cat = place.join('cat', { watch: '1' })
  a.say({ ally: 'secret' })
  cat.say({ ally: 'I am not in a team' })
  assert.ok(!cat.said.some(news => news.chat))
})

/** How much of its team a page has heard and seen. */
const ofTeam = (one: Pick<ReturnType<Place['join']>, 'said'>) =>
  one.said.filter(news => news.team || news.beacon).length
test('two against two: the ally reads it, also after a break, and the others do not', () => {
  const place = new Place()
  const all = ['ann', 'bob', 'cat', 'dan'].map((name, i) => place.join(name, i ? {} : { new: '1' }))
  const [a, b, c, d] = all
  const teamOf = (seat: number) => a!.room().seats[seat]!.team
  b!.say({ team: teamOf(0) })
  d!.say({ team: teamOf(2) })
  for (const one of all) one.ready()
  a!.say({ start: true })
  assert.ok(a!.room().playing)
  a!.say({ ally: 'left side' })
  b!.say({ beacon: [100, 200] })
  for (const one of [a!, b!]) {
    assert.ok(one.said.some(news => news.chat === 'left side' && news.team))
    assert.ok(one.said.some(news => news.beacon && news.from === b!.room().you))
  }
  for (const one of [c!, d!]) assert.ok(!one.said.some(news => news.chat || news.beacon))
  b!.gone()
  const back = place.join('bob')
  a!.say({ ally: 'are you there?' })
  assert.equal(back.said.at(-1)!.chat, 'are you there?')
  // Who is out may look at all others, so he says nothing to his team, and hears nothing of it
  back.say({ leave: true })
  back.gone()
  const watches = place.join('bob', { watch: '1' })
  const before = ofTeam(a!)
  watches.say({ ally: 'they come from the left' })
  watches.say({ beacon: [1, 1] })
  assert.equal(ofTeam(a!), before)
  a!.say({ ally: 'alone now' })
  a!.say({ beacon: [2, 2] })
  assert.deepEqual([ofTeam(a!), ofTeam(watches)], [before + 2, 0])
})

test('dead lines take no place from people, and a player with a seat always comes back', () => {
  const { place, a } = playing()
  // Refused lines whose pages do not hang up
  const Socket = a.socket.constructor as new () => typeof a.socket
  const push = (many: number) => place.sockets.push(...range(many).map(() => new Socket()))
  const come = (id: string) =>
    place.match.fetch(new Request(`http://x/?${new URLSearchParams({ id, version: '1' })}`)).status
  push(50)
  assert.notEqual(come('0123456789012345'), 503)
  push(11)
  assert.equal(come('0123456789012346'), 503)
  assert.equal(come(''), 503)
  a.gone()
  push(1)
  assert.notEqual(come('ann'.padEnd(20, '-')), 503)
  assert.equal(new Page(place, place.sockets.at(-1)!).room().you, 0)
})

test('what is not ours in a line does no harm', () => {
  const { a } = playing()
  for (const text of ['', '5', 'null', '[]', '{', '"ready"', '{"chat":5,"seat":-1,"options":{}}'])
    a.say(text)
  for (const size of [0, 1, 7, 9, 16]) a.bytes(new ArrayBuffer(size))
  assert.deepEqual(a.orders(), [])
})

test('the waiting room: names, seats, options, and the start', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('b\u0007ob')]
  assert.deepEqual(
    a.room().seats.map(one => one?.name),
    ['ann', 'bob', undefined, undefined]
  )
  b.say({ seat: 3 })
  b.say({ options: { map: 5 }, start: true, kick: 0 })
  assert.deepEqual([b.room().you, b.room().host, b.room().playing], [3, 0, false])
  const { choice } = b.room()
  a.say({ ready: choice, options: { map: 5 } })
  assert.deepEqual(a.room().options, { map: 5 })
  assert.equal(a.room().seats[0]!.ready, false)
  a.ready()
  a.say({ start: true })
  assert.equal(a.room().playing, false)
  // He has said it before he heard of the other map
  b.say({ ready: choice })
  a.say({ start: true })
  assert.equal(b.room().playing, false)
  assert.equal(b.room().choice, choice + 1)
  b.ready()
  // His seat is where he begins, so it is another match
  a.say({ seat: 1 })
  a.ready()
  a.say({ start: true })
  assert.equal(b.room().playing, false)
  b.ready()
  a.say({ start: true })
  assert.equal(b.room().playing, true)
})

test('the host frees the seat of a guest who does not get ready', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  a.ready()
  a.say({ start: true, kick: 0 })
  a.say({ kick: 'length' })
  assert.equal(a.room().playing, false)
  const cat = place.join('cat', { watch: '1' })
  b.say({ kick: cat.room().you })
  for (const page of [b, cat]) {
    a.say({ kick: page.room().you })
    assert.equal(page.said.at(-1)!.refused, 'kicked')
    assert.equal(page.socket.readyState, WebSocket.CLOSED)
  }
  assert.deepEqual([a.room().seats[1], a.room().watching], [null, []])
  // Alone nobody can play
  a.ready()
  a.say({ start: true })
  assert.equal(a.room().playing, false)
})

test('who is taken out by the host stays out of this room, also after it has slept', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  const cat = place.join('cat', { watch: '1' })
  a.say({ kick: b.room().seats[1]!.number })
  a.say({ kick: cat.room().you })
  place.wake()
  const { choice } = a.room()
  for (const name of ['bob', 'cat'])
    assert.deepEqual(place.join(name, { name: 'x' }).socket.got, [{ refused: 'kicked' }])
  assert.equal(a.room().choice, choice)
  const dan = place.join('dan')
  assert.deepEqual(boxes(a), ['ann', 'dan', ''])
  for (const page of [a, dan]) page.ready()
  a.say({ start: true })
  // The restart loses the lines, but not the word of the host
  place.restart()
  assert.ok(place.join('ann').room().playing)
  assert.deepEqual(place.join('bob').socket.got, [{ refused: 'kicked' }])
})

test('a guest moves only a few times in a row, and the host as often as he likes', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  const team = teamOf(a)
  // What leads nowhere does not count
  for (const wish of [{ seat: 1 }, { seat: 9 }, { team: teamOf(b) }, { team: -1 }])
    for (let i = 0; i < 9; i++) b.say(wish)
  for (const wish of [{ watch: true }, { team: -1 }, { team }, { seat: 3 }]) {
    const { choice } = b.room()
    b.say(wish)
    assert.equal(b.room().choice, choice + 1)
  }
  for (const page of [a, b, c]) page.ready()
  const [before, { writes }] = [a.said.length, place]
  // However often he tries
  for (let i = 0; i < 29; i++) {
    for (const wish of [{ watch: true }, { team: -1 }, { seat: 1 }, { seat: 2 }]) b.say(wish)
    pass(100)
  }
  assert.deepEqual([a.said.length, place.writes], [before, writes])
  assert.ok(a.room().seats.every(one => !one || one.ready))
  pass(100)
  b.say({ watch: true })
  b.say({ seat: 1 })
  assert.deepEqual(boxes(a), ['ann', 'cat', 'bob'])
  pass(3000)
  b.say({ seat: 1 })
  assert.equal(b.room().you, 1)
  // The other one asks him, and he says yes
  c.say({ seat: 1 })
  b.say({ seat: 2 })
  assert.deepEqual([b.room().you, c.room().you], [2, 1])
  const { number } = a.room().seats[2]!
  for (let i = 0; i < 20; i++) {
    a.say({ who: number, watch: true })
    a.say({ who: number, team })
    a.say({ team: -1, seat: i % 2 ? 0 : 3 })
    assert.equal(teamOf(b), team)
    assert.equal(a.room().you, i % 2 ? 0 : 3)
  }
})

test('people without a name can be told apart, until they type one', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map((id, i) =>
    place.join(id, { new: '1', name: i ? ' ' : '', ...(i > 1 && { watch: '1' }) })
  ) as [Page, Page, Page]
  assert.deepEqual(boxes(a), ['Guest 4', 'Guest 5', 'Guest 6'])
  b.say({ name: '' })
  c.say({ team: -1 })
  assert.deepEqual(boxes(a), ['Guest 4', 'Guest 5', 'Guest 6', ''])
  b.say({ name: 'Bob' })
  // A break changes no name, however long it is
  for (const wait of [1000, 20_000]) {
    b.gone()
    c.gone()
    pass(wait)
    place.join('bob', { name: 'Bob', seat: '1', team: '5' })
    place.join('cat', { name: '', seat: '2', team: '6' })
    assert.deepEqual(boxes(a), ['Guest 4', 'Bob', 'Guest 6', ''])
  }
  const kim = place.join('kim', { name: '', watch: '1' })
  assert.deepEqual(boxes(a).at(-1), 'Guest 7')
  kim.say({ name: 'Kim' })
  assert.deepEqual(boxes(a).at(-1), 'Kim')
})

test('after a sleep nobody gets the number of somebody who is away', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  let cat = place.join('cat', { watch: '1' })
  place.wake()
  cat.gone()
  pass(1000)
  cat = place.join('cat', { watch: '1' })
  cat.gone()
  pass(11_000)
  const dan = place.join('dan', { watch: '1' })
  cat = place.join('cat', { watch: '1' })
  assert.deepEqual([dan.room().you, cat.room().you], [7, 6])
  a.say({ kick: 6 })
  assert.deepEqual(boxes(b), ['ann', 'bob', 'dan'])
})

test('a line that breaks frees the seat in the waiting room after a moment', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  a.socket.close()
  place.match.webSocketError(a.socket)
  pass(9000)
  assert.deepEqual([b.room().seats[0]!.name, b.room().host], ['ann', 0])
  pass(1000)
  assert.deepEqual([b.room().seats[0], b.room().host], [null, 1])
})

test('a short break in the waiting room takes Ready from nobody else, and the match waits for him', () => {
  const place = new Place()
  const [a, b, c, d] = ['ann', 'bob', 'cat', 'dan'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
    Page,
  ]
  d.say({ watch: true })
  for (const page of [a, b, c]) page.ready()
  const ready = () => d.room().seats.map(one => one?.ready)
  const before = d.room()
  // Two at once, and the server sleeps meanwhile
  c.gone()
  a.gone()
  place.wake()
  assert.deepEqual(ready(), [false, true, false, undefined])
  assert.deepEqual([d.room().host, d.room().choice], [before.host, before.choice])
  pass(4000)
  const ann = place.join('ann', { seat: '0', team: '4' })
  ann.ready()
  ann.say({ start: true })
  assert.equal(d.room().playing, false)
  const cat = place.join('cat', { name: 'Cathy' })
  assert.deepEqual([cat.room().you, cat.room().seats[2]!.name], [2, 'Cathy'])
  // Who watches keeps his place too, but the match can begin without him
  d.gone()
  assert.deepEqual(boxes(ann), ['ann', 'bob', 'Cathy', 'dan'])
  cat.ready()
  assert.equal(cat.room().choice, before.choice)
  ann.say({ start: true })
  assert.equal(b.room().playing, true)
  pass(11_000)
  assert.deepEqual([boxes(ann).at(-1), ann.room().seats[2]!.out], ['', false])
  assert.equal(place.join('dan', { watch: '1' }).room().you, 7)
})

test('who does not come back from a break has left, and then the others have to look again', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  const dan = place.join('dan', { watch: '1' })
  for (const page of [a, b]) page.ready()
  dan.gone()
  pass(3000)
  c.gone()
  pass(7000)
  assert.deepEqual([boxes(a), a.room().seats[1]!.ready], [['ann', 'bob', 'cat', ''], true])
  pass(3000)
  assert.deepEqual([boxes(a), a.room().seats[1]!.ready], [['ann', 'bob', ''], false])
  // Who says that he leaves is gone at once
  for (const page of [place.join('eve', { watch: '1' }), b]) {
    page.say({ leave: true })
    page.gone()
  }
  assert.deepEqual(boxes(a), ['ann', ''])
})

test('after a restart who is not back in the waiting room does not hold up the others', () => {
  const place = new Place()
  for (const name of ['ann', 'bob', 'cat']) place.join(name, { new: '1' })
  place.restart()
  const [b, c] = [place.join('bob'), place.join('cat')]
  for (const page of [b, c]) page.ready()
  b.say({ start: true })
  assert.equal(c.room().playing, false)
  pass(10_000)
  // Ann was the host
  assert.equal(c.room().host, 1)
  for (const page of [b, c]) page.ready()
  b.say({ start: true })
  assert.equal(c.room().playing, true)
  assert.equal(c.room().seats[0], null)
})

test('a line without a ping for more than a minute holds up nobody in the waiting room', async () => {
  const place = new Place()
  const [a, b, c, d] = ['ann', 'bob', 'cat', 'dan'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
    Page,
  ]
  c.say({ watch: true })
  for (const page of [a, b, d]) page.ready()
  // The host and one who watches sleep, and Dan has never said a word
  a.socket.pinged = c.socket.pinged = new Date()
  d.socket.pinged = null
  pass(85_000)
  b.say({ chat: 'hello?' })
  assert.deepEqual(boxes(b), ['ann', 'bob', 'dan', 'cat'])
  pass(6000)
  b.say({ chat: 'hello?' })
  assert.deepEqual(boxes(b), ['bob', ''])
  assert.deepEqual([b.room().host, b.room().seats[1]!.ready], [1, false])
  for (const page of [a, c, d]) {
    // Nothing tells the page to stay away, so it comes again when it wakes up
    assert.equal(page.socket.readyState, WebSocket.CLOSED)
    assert.ok(!page.said.some(news => news.refused))
    page.gone()
  }
  assert.equal(place.join('ann', { host: '1' }).room().host, 0)

  // Somebody who is ready and sleeps does not get into a match
  const eve = place.join('eve')
  for (const page of [b, eve]) page.ready()
  eve.socket.pinged = new Date()
  pass(91_000)
  const back = place.join('ann')
  back.ready()
  back.say({ start: true })
  assert.deepEqual([back.room().playing, boxes(back)], [false, ['bob', 'ann', '']])
  // Whoever comes makes room for himself, and finds his own place
  b.socket.pinged = new Date()
  pass(91_000)
  const { choice } = back.room()
  const bob = place.join('bob')
  assert.equal(bob.room().you, 1)
  assert.equal(back.room().choice, choice)
  // Both sleep, and who opens the link then has the room without a word
  back.socket.pinged = bob.socket.pinged = new Date()
  pass(91_000)
  const kim = place.join('kim')
  assert.deepEqual([kim.room().host, boxes(kim)], [kim.room().you, ['kim', '']])
  // The room is looked at each hour in any case. One who only sleeps still has it for another hour
  kim.socket.pinged = new Date()
  mock.timers.setTime(place.alarm)
  await place.match.alarm()
  assert.equal(kim.socket.readyState, WebSocket.CLOSED)
  assert.equal(place.alarm, Date.now() + 3_600_000)
})

/** The number of his team. */
const teamOf = (page: Page) => page.room().seats[page.room().you]!.team
/** The names in each team and of who watches, as this page reads it. */
function boxes(page: Page) {
  const { seats, watching } = page.room()
  const teams: string[][] = []
  for (const one of seats) if (one) (teams[one.team] ??= []).push(one.name)
  return [...teams.filter(Boolean), watching.map(({ name }) => name)].map(names => names.join())
}

test('two play and one watches, from the room on', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  assert.deepEqual(boxes(a), ['ann', 'bob', 'cat', ''])
  a.ready()
  b.ready()
  c.say({ watch: true })
  // They were ready for a match of three
  assert.deepEqual(
    a.room().seats.map(one => one?.ready),
    [false, false, undefined, undefined]
  )
  assert.deepEqual([boxes(b), c.room().you], [['ann', 'bob', 'cat'], 6])
  c.say({ chat: 'have fun' })
  assert.deepEqual(a.said.at(-1), { chat: 'have fun', from: 6 })
  c.say({ name: 'Cathy' })
  c.say({ trip: 41 })
  pass(1000)
  assert.deepEqual(a.room().watching, [{ who: 6, name: 'Cathy', trip: 40 }])
  // Nobody waits for her, and she cannot say that she is ready
  c.say({ ready: c.room().choice, start: true })
  a.ready()
  b.ready()
  a.say({ start: true })
  assert.equal(c.room().playing, true)
  a.order(0x55)
  pass(1000)
  assert.equal(c.turn(), a.turn())
  assert.deepEqual(c.orders(), [[1, 0, 0x55]])
  const { writes } = place
  c.say({ chat: 'behind you!' })
  c.say({ seat: 2 })
  c.gone()
  // The same id has the same number
  assert.equal(place.join('cat', { watch: '1' }).room().you, 6)
  assert.deepEqual(
    [place.writes, a.said.some(news => news.chat === 'behind you!')],
    [writes, false]
  )
})

test('everybody goes into a team himself, and the host moves all', () => {
  const place = new Place()
  const pages = ['ann', 'bob', 'cat', 'dan'].map(name => place.join(name, { new: '1' }))
  const [a, b, c, d] = pages as [Page, Page, Page, Page]
  const [first, second] = [teamOf(a), teamOf(b)]
  c.say({ team: second })
  d.say({ team: second })
  assert.deepEqual(boxes(a), ['ann', 'bob,cat,dan', ''])
  // Nobody but the host moves another one
  b.say({ who: 2, team: first })
  assert.deepEqual(boxes(a), ['ann', 'bob,cat,dan', ''])
  a.say({ who: 2, team: first })
  assert.deepEqual(boxes(a), ['ann,cat', 'bob,dan', ''])
  // Two want a new team in the same moment, and get two
  c.say({ team: -1 })
  d.say({ team: -1 })
  assert.deepEqual(boxes(a), ['ann', 'bob', 'cat', 'dan', ''])
  const { choice } = a.room()
  d.say({ team: -1 })
  assert.equal(a.room().choice, choice)
  for (const page of pages) page.say({ team: first })
  for (const page of pages) page.ready()
  a.say({ start: true })
  assert.equal(a.room().playing, false)
  b.say({ team: 99 })
  for (const page of pages) page.ready()
  a.say({ start: true })
  assert.equal(a.room().playing, true)
  assert.deepEqual(boxes(a), ['ann,cat,dan', 'bob', ''])
})

test('a seat that is free, one that two change with each other, and what the host does', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  const teams = [teamOf(b), teamOf(c)]
  const names = () => a.room().seats.map(one => one?.name)
  b.say({ seat: 3 })
  assert.deepEqual(names(), ['ann', undefined, 'cat', 'bob'])
  const { choice } = a.room()
  b.say({ seat: 2 })
  assert.deepEqual([a.room().seats[3]!.wants, a.room().choice], [2, choice])
  // He does not want it any more
  b.say({ seat: 3 })
  assert.equal(a.room().seats[3]!.wants, undefined)
  c.say({ seat: 3 })
  assert.deepEqual(names(), ['ann', undefined, 'cat', 'bob'])
  b.say({ seat: 2 })
  assert.deepEqual(names(), ['ann', undefined, 'bob', 'cat'])
  assert.ok(a.room().seats.every(one => one?.wants === undefined))
  // Everybody keeps his team
  assert.deepEqual([teamOf(b), teamOf(c)], teams)
  a.say({ who: 2, seat: 0 })
  assert.deepEqual(names(), ['bob', undefined, 'ann', 'cat'])
  assert.equal(a.room().host, 2)
  a.say({ seat: 9 })
  assert.deepEqual(names(), ['bob', undefined, 'ann', 'cat'])
})

test('nobody is refused: who has no place watches, and goes to a free one himself', () => {
  const place = new Place()
  const a = place.join('ann', { new: '1' })
  a.say({ options: { map: 100 }, places: 3 })
  const [, , d, e] = ['bob', 'cat', 'dan', 'eve'].map(name => place.join(name)) as Page[]
  assert.deepEqual([d!.room().you, e!.room().you], [7, 8])
  d!.say({ seat: 0 })
  assert.equal(d!.room().you, 7)
  a.say({ who: 2, watch: true })
  assert.deepEqual(boxes(a), ['ann', 'bob', 'cat,dan,eve'])
  e!.say({ team: teamOf(a) })
  assert.deepEqual(boxes(a), ['ann,eve', 'bob', 'cat,dan'])
  // A map for two: who sits further back gets a free seat before anybody has to watch
  a.say({ who: 1, seat: 2 })
  a.say({ who: 2, watch: true })
  a.say({ options: { map: 80 }, places: 2 })
  assert.deepEqual([e!.room().you, a.room().you], [1, 0])
  a.say({ options: { map: 100 }, places: 3 })
  d!.say({ team: -1 })
  a.say({ options: { map: 80 }, places: 2 })
  assert.deepEqual(boxes(a), ['ann,eve', 'bob,cat,dan'])
  // A larger map takes nobody by itself
  a.say({ options: { map: 133 }, places: 4 })
  assert.deepEqual(boxes(a), ['ann,eve', 'bob,cat,dan'])
  for (const i of range(7)) place.join(`f${i}`)
  assert.deepEqual([a.room().seats.filter(Boolean).length, a.room().watching.length], [4, 8])
  assert.deepEqual(place.join('gus').socket.got, [{ refused: 'full' }])
  for (const page of [a, e!]) page.say({ watch: true })
  assert.equal(place.join('ann', { watch: '1' }).room().watching.length, 10)
})

test('the host can watch, and when he goes the next player is the host', async () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  a.say({ watch: true })
  assert.deepEqual([a.room().host, a.room().you], [4, 4])
  a.say({ options: { map: 80 }, places: 2 })
  assert.deepEqual([b.room().you, c.room().you], [0, 1].toReversed())
  a.say({ start: true })
  assert.equal(b.room().playing, false)
  b.say({ watch: true })
  c.say({ watch: true })
  // Without any player the room still stays
  await place.match.alarm()
  assert.ok(place.kept.size > 0)
  b.say({ team: -1 })
  assert.equal(b.room().host, 4)
  a.gone()
  pass(10_000)
  assert.deepEqual([b.room().host, b.room().you], [0, 0])
  // Who only watches does not get it by himself
  b.gone()
  pass(10_000)
  assert.deepEqual([c.room().host, c.room().watching.length], [-1, 1])
  c.say({ start: true, options: { map: 5 } })
  assert.deepEqual(c.room().options, { map: 80 })
  c.say({ team: -1 })
  assert.deepEqual([c.room().host, c.room().you], [0, 0])
})

test('all come back into their places, whoever is the first', () => {
  const place = new Place()
  const cat = place.join('cat', { new: '1', watch: '1' })
  assert.deepEqual([cat.room().you, cat.room().host], [4, -1])
  const bob = place.join('bob', { new: '1', seat: '3', team: '2' })
  assert.deepEqual([bob.room().you, bob.room().host], [3, 3])
  const ann = place.join('ann', { new: '1', seat: '0', team: '2' })
  place.join('dan', { seat: '0', team: '1' })
  assert.deepEqual(boxes(ann), ['dan', 'ann,bob', 'cat'])
  // One whose line was cut is where he was, also if the old one is not closed yet
  assert.equal(place.join('cat', { watch: '1' }).room().watching.length, 1)
  bob.gone()
  pass(10_000)
  assert.deepEqual(boxes(ann), ['dan', 'ann', 'cat'])
  assert.equal(place.join('bob', { seat: '3', team: '2' }).room().you, 3)
  place.join('eve', { seat: 'x', team: '-7' })
  assert.deepEqual(boxes(ann), ['dan', 'ann,bob', 'eve', 'cat'])
})

test('no number of a team is given twice, so who comes back is with nobody else', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  const team = String(teamOf(b))
  b.gone()
  pass(10_000)
  place.restart()
  place.join('ann')
  const eve = place.join('eve')
  place.join('bob', { seat: '1', team })
  assert.equal(new Set(eve.room().seats.flatMap(one => one?.team ?? [])).size, 3)
  // A new team stands after the others
  eve.say({ watch: true })
  eve.say({ team: -1 })
  assert.equal(boxes(eve).at(-2), 'eve')
  assert.ok(teamOf(a) >= 4)
  // Those of the last match have the first four numbers, also if somebody else is faster
  const next = new Place()
  const cat = next.join('cat', { new: '1', watch: '1' })
  cat.say({ team: -1 })
  next.join('ann', { new: '1', seat: '0', team: '0' })
  next.join('bob', { new: '1', seat: '1', team: '1' })
  assert.deepEqual(boxes(cat), ['ann', 'bob', 'cat', ''])
})

test('what changes nothing costs no write and no message', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  a.say({ options: { map: 80 }, places: 2 })
  const cat = place.join('cat', { watch: '1' })
  b.ready()
  const { writes } = place
  const count = () => [a, b, cat].map(page => page.said.length)
  const before = count()
  // An older page says the first one after each news of the room
  for (const page of [b, cat]) for (const seat of [4, 9, -1]) page.say({ seat })
  b.say({ seat: b.room().you, name: 'bob' })
  b.say({ team: teamOf(b) })
  b.ready()
  cat.say({ watch: true, ready: 1, name: 'cat' })
  a.say({ kick: 9, who: 7, team: -1 })
  a.say({ start: true })
  assert.deepEqual([place.writes, count()], [writes, before])
  // A line of chat is no news of the room
  for (const page of [b, cat]) page.say({ chat: 'hi' })
  assert.deepEqual([place.writes, count()], [writes, before.map(all => all + 2)])
})

test('the host never hits another one than he has seen', () => {
  const place = new Place()
  const [a, b, c] = ['ann', 'bob', 'cat'].map(name => place.join(name, { new: '1' })) as [
    Page,
    Page,
    Page,
  ]
  const [, bob] = a.room().seats
  b.say({ seat: 2 })
  c.say({ seat: 1 })
  assert.deepEqual([b.room().you, c.room().you], [2, 1])
  a.say({ who: bob!.number, watch: true })
  assert.deepEqual(boxes(a), ['ann', 'cat', 'bob'])
  // It stays his number, wherever he goes
  assert.equal(b.room().you, bob!.number)
  b.say({ team: -1 })
  a.say({ kick: bob!.number })
  assert.deepEqual(b.said.at(-1), { refused: 'kicked' })
  assert.equal(c.socket.readyState, WebSocket.OPEN)
  const dan = place.join('dan', { watch: '1' })
  const who = dan.room().you
  dan.gone()
  const eve = place.join('eve', { watch: '1' })
  assert.notEqual(eve.room().you, who)
  // Also after a sleep
  place.wake()
  const { number } = c.room().seats[1]!
  assert.ok(
    place
      .join('fay')
      .room()
      .seats.every(one => !one || one.name !== 'fay' || one.number > number)
  )
  a.say({ kick: who })
  assert.equal(eve.socket.readyState, WebSocket.OPEN)
})

test('who has made the room is its host whenever he is here, and nobody else can say so', () => {
  const place = new Place()
  const a = place.join('ann', { new: '1', host: '1' })
  const b = place.join('bob', { host: '1' })
  assert.equal(b.room().host, a.room().you)
  a.say({ watch: true })
  a.gone()
  assert.equal(b.room().host, a.room().you)
  pass(10_000)
  assert.equal(b.room().host, b.room().you)
  const back = place.join('ann', { watch: '1' })
  assert.equal(b.room().host, back.room().you)
  // The host of the last match watches, and comes after a player
  const next = new Place()
  const first = next.join('bob', { new: '1', seat: '1', team: '1' })
  assert.equal(first.room().host, 1)
  const host = next.join('ann', { new: '1', host: '1', watch: '1' })
  assert.deepEqual([first.room().host, host.room().you], [5, 5])
})

test('a match and a room that an older server has stored go on', () => {
  const [ann, bob] = ['ann', 'bob'].map(name => ({
    id: name.padEnd(20, '-'),
    name,
    ready: false,
    out: false,
    heard: 0,
  }))
  const seats = [ann, null, bob, null]
  const room = { version: '1', host: ann!.id, options: { map: 5 }, choice: 3, seats }
  for (const runs of [true, false]) {
    const place = new Place()
    place.kept.set('room', { ...structuredClone(room), playing: runs })
    if (runs) place.kept.set('clock', { turn: 120, at: Date.now() })
    place.restart()
    const [a, b] = [place.join('ann'), place.join('bob')]
    assert.deepEqual([a.room().you, b.room().you, a.room().playing], [0, 2, runs])
    assert.notEqual(a.room().seats[0]!.team, a.room().seats[2]!.team)
    pass(1000)
    assert.equal(a.turn() > 120, runs)
    assert.equal(place.join('cat').room().you, runs ? 6 : 1)
  }
})

test('an empty match stands still, and goes after an hour', async () => {
  const { place, a, b } = playing()
  pass(1000)
  a.gone()
  b.gone()
  const size = a.socket.got.length
  pass(5000)
  assert.equal(a.socket.got.length, size)
  assert.equal(place.alarm, Date.now() - 5000 + 3_600_000)
  // Too early, as after a restart whose players are on their way back
  await place.match.alarm()
  assert.ok(place.kept.size > 0)
  // The last turn has ended a moment after the last line
  const hour = place.alarm
  assert.ok(hour < Date.now() - 4900 + 3_600_000)
  mock.timers.setTime(hour)
  await place.match.alarm()
  assert.equal(place.kept.size, 0)
  assert.deepEqual(place.join('ann', { new: '1' }).socket.got, [{ refused: 'gone' }])
  place.restart()
  assert.equal(place.join('ann', { new: '1' }).room().you, 0)
})

test('a call for a room that does not exist writes nothing', () => {
  const place = new Place()
  const page = place.join('ann')
  assert.equal(page.said[0]!.refused, 'gone')
  page.gone()
  assert.equal(place.alarm, 0)
})

test('one difference is told once, until all have begun anew', () => {
  const { a, b } = playing()
  pass(1000)
  a.sum(5, 1)
  b.sum(5, 2)
  a.sum(6, 1)
  b.sum(6, 2)
  assert.equal(a.said.filter(news => news.differs !== undefined).length, 1)
  answer(20, a, b)
  a.sum(200, 1)
  b.sum(200, 2)
  assert.equal(a.said.filter(news => news.differs !== undefined).length, 2)
})

test('the sum of a turn that is more than a minute ago is not compared', () => {
  const { a, b } = playing()
  pass(1000)
  a.sum(5, 1)
  answer(70, a, b)
  b.sum(5, 2)
  assert.ok(!a.said.some(news => news.differs !== undefined))
})

test('a page with wrong sums does not keep the others busy', () => {
  const { a, b } = playing()
  for (let i = 1; i <= 3600; i++) {
    pass(1000)
    a.sum(12 * i - 2, 1)
    b.sum(12 * i - 2, 2)
  }
  const told = a.said.filter(news => news.differs !== undefined).length
  assert.ok(told > 3 && told < 10, `${told} times in an hour`)
})

test('the sums of somebody who is out do not count', () => {
  const { a, b } = playing()
  pass(1000)
  b.say({ leave: true })
  pass(500)
  a.sum(12, 1)
  b.sum(12, 2)
  assert.ok(!a.said.some(news => news.differs !== undefined))
})

test('an empty room takes the version of who comes next, a full one does not', () => {
  const place = new Place()
  place.join('ann', { new: '1' }).gone()
  assert.ok(place.join('ann', { version: '2' }).room())
  assert.deepEqual(place.join('bob').socket.got, [{ refused: 'version' }])
})

/** Pages of two releases. */
const [OLD, NEW] = [
  { version: 'a', time: '100' },
  { version: 'b', time: '200' },
]
/** What stands at each name in the room: old, updates, gone. */
const marks = (page: Page) => {
  const { seats, watching } = page.room()
  return [...seats, ...watching].flatMap(one =>
    one ? `${one.name}${one.old ? ' old' : ''}${one.updates ? ' updates' : ''}` : []
  )
}

test('a waiting room takes several versions, and starts once all have the same', () => {
  const place = new Place()
  const a = place.join('ann', { new: '1', ...OLD })
  const b = place.join('bob', OLD)
  b.ready()
  assert.deepEqual(marks(a), ['ann', 'bob'])
  const c = place.join('cat', { watch: '1', ...NEW })
  assert.deepEqual(marks(c), ['ann old', 'bob old', 'cat'])
  for (const one of [a, b]) one.ready()
  a.say({ start: true })
  assert.ok(!a.room().playing)
  // An older page that comes last is told, and nobody else
  c.say({ team: -1 })
  c.gone()
  pass(10_000)
  assert.deepEqual(marks(a), ['ann', 'bob'])
  const d = place.join('dan', { version: '0', time: '50' })
  assert.deepEqual(marks(d), ['ann', 'bob', 'dan old'])
  d.say({ leave: true })
  d.gone()
  // The page is another one, but not the game in it
  const e = place.join('eve', { ...OLD, time: '300', watch: '1' })
  assert.deepEqual(marks(e), ['ann', 'bob', 'eve'])
  for (const one of [a, b]) one.ready()
  a.say({ start: true })
  assert.ok(a.room().playing)
  // The match keeps its version
  assert.deepEqual(place.join('fay', NEW).socket.got, [{ refused: 'version' }])
  assert.deepEqual(place.join('bob', NEW).socket.got, [{ refused: 'version' }])
  assert.ok(place.join('bob', OLD).room().playing)
})

test('who updates keeps his place, and the host the room', () => {
  const place = new Place()
  const a = place.join('ann', { new: '1', ...OLD })
  const b = place.join('bob', OLD)
  const c = place.join('cat', { watch: '1', ...NEW })
  a.say({ options: { map: 5 }, places: 4 })
  b.say({ team: a.room().seats[0]!.team })
  b.ready()
  const { choice } = b.room()
  const team = a.room().seats[0]!.team
  a.say({ updates: true })
  assert.deepEqual(marks(b), ['ann old updates', 'bob old', 'cat'])
  a.gone()
  assert.deepEqual(marks(b), ['ann old updates', 'bob old', 'cat'])
  assert.deepEqual([b.room().host, b.room().seats[0]!.here], [0, false])
  // The object sleeps meanwhile, and his time goes on
  place.wake()
  pass(30_000)
  const again = place.join('ann', NEW)
  assert.deepEqual(marks(again), ['ann', 'bob old', 'cat'])
  const { you, host, options, seats } = again.room()
  assert.deepEqual([you, host, options, seats[0]!.team], [0, 0, { map: 5 }, team])
  // Who was ready still is, because nobody has another place
  assert.deepEqual([b.room().choice, b.room().seats[1]!.ready], [choice, true])
  pass(60_000)
  assert.deepEqual(marks(again), ['ann', 'bob old', 'cat'])

  // Nobody starts without somebody who watches
  c.say({ updates: true })
  c.gone()
  assert.deepEqual(marks(again), ['ann', 'bob old', 'cat updates'])
  b.say({ updates: true })
  const [bob, cat] = [place.join('bob', NEW), place.join('cat', { watch: '1', ...NEW })]
  assert.equal(b.said.at(-1)!.refused, 'again')
  assert.equal(cat.room().you, c.room().you)
  bob.say({ team: -1 })
  assert.deepEqual(marks(bob), ['ann', 'bob', 'cat'])
  for (const one of [again, bob]) one.ready()
  cat.say({ updates: true })
  again.say({ start: true })
  assert.ok(!bob.room().playing)
  cat.say({ updates: false })
  again.say({ start: true })
  assert.ok(bob.room().playing)
})

test('who does not come back from an update has left after a minute', () => {
  const place = new Place()
  const a = place.join('ann', { new: '1', ...OLD })
  const b = place.join('bob', OLD)
  const c = place.join('cat', { watch: '1', ...OLD })
  for (const one of [a, c]) {
    one.say({ updates: true })
    one.gone()
    pass(10_000)
  }
  assert.deepEqual([marks(b), b.room().host], [['ann updates', 'bob', 'cat updates'], 0])
  // The object is built anew, and still counts
  place.wake()
  place.match.webSocketMessage(b.socket, 'here')
  pass(41_000)
  assert.deepEqual([marks(b), b.room().host], [['bob', 'cat updates'], 1])
  pass(10_000)
  assert.deepEqual(marks(b), ['bob'])
  // His line is still there: only the word goes
  b.say({ updates: true })
  pass(61_000)
  assert.deepEqual(marks(b), ['bob'])
  // The host can take his place away before, or move him
  const d = place.join('dan', OLD)
  const { number } = b.room().seats.find(one => one?.name === 'dan')!
  d.say({ updates: true })
  d.gone()
  b.say({ who: number, watch: true })
  assert.equal(b.room().watching[0]!.name, 'dan')
  b.say({ who: number, team: -1 })
  assert.equal(b.room().watching[0]!.name, 'dan')
  b.say({ kick: number })
  assert.deepEqual(marks(b), ['bob'])
  // Whom the host has taken out during an update, his new page does not bring back
  assert.deepEqual(place.join('dan', NEW).socket.got, [{ refused: 'kicked' }])
  pass(61_000)
  assert.deepEqual(place.join('dan', OLD).socket.got, [{ refused: 'kicked' }])
  // Who leaves does not come back
  const e = place.join('eve', { watch: '1', ...OLD })
  e.say({ updates: true })
  e.say({ leave: true })
  e.gone()
  assert.deepEqual(marks(b), ['bob'])
})

test('who gets a place among the watchers during an update keeps that one', () => {
  for (const isByMap of [false, true]) {
    const place = new Place()
    const a = place.join('ann', { new: '1', ...OLD })
    const b = place.join('bob', OLD)
    const c = place.join('cat', OLD)
    const { number, team } = a.room().seats[2]!
    c.say({ updates: true })
    c.gone()
    if (isByMap) for (const places of [2, 4]) a.say({ options: { map: 80 + places }, places })
    else a.say({ who: number, watch: true })
    b.ready()
    // His tab still knows the place that he had
    const back = place.join('cat', { ...NEW, seat: '2', team: `${team}` })
    assert.deepEqual(marks(a), ['ann old', 'bob old', 'cat'])
    assert.equal(back.room().you, number)
    assert.ok(a.room().seats[1]!.ready)
  }
})

test('a page that says no time, or a wrong one, only meets its own version', () => {
  const [far, mad] = [`${Date.now() / 1000 + 100_000}`, 'soon']
  for (const time of [undefined, far, mad, '-5', '1.5']) {
    const more = { version: 'a', ...(time && { time }) }
    const place = new Place()
    const a = place.join('ann', { new: '1', ...more })
    assert.deepEqual(place.join('bob', NEW).socket.got, [{ refused: 'version' }])
    // Nobody who can update waits with it, because after his update he would not get in
    assert.deepEqual(place.join('cat', OLD).socket.got, [{ refused: 'version' }])
    const dan = place.join('dan', more)
    assert.deepEqual(marks(dan), ['ann', 'dan'])
    for (const one of [a, dan]) one.gone()
    pass(10_000)
    assert.ok(place.join('bob', NEW).room())
    assert.deepEqual(place.join('ann', more).socket.got, [{ refused: 'version' }])
  }
})

test('after a match its room is over', () => {
  const { place, a, b } = playing()
  pass(5000)
  a.say({ leave: true })
  pass(200)
  assert.equal(place.join('cat').room().you, 6)
  b.say({ leave: true })
  pass(200)
  assert.deepEqual(place.join('cat').socket.got, [{ refused: 'over' }])
  // Its players still talk there
  assert.equal(place.join('ann').room().you, 0)
})

test('who comes after the match hears of the next room, also with another version', () => {
  for (const [next, said] of [
    ['abcdefghjkmn', 'abcdefghjkmn'],
    ['', undefined],
    ['../x', undefined],
    [5, undefined],
  ]) {
    const place = new Place()
    const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
    a.say({ options: { map: 80, seed: 1, next } })
    a.say({ kick: place.join('dan').room().seats[2]!.number })
    // Nobody hears of it who is refused for something else
    assert.deepEqual(place.join('dan').socket.got, [{ refused: 'kicked' }])
    for (const page of [a, b]) page.ready()
    a.say({ start: true })
    pass(1000)
    for (const page of [a, b]) page.say({ leave: true })
    pass(200)
    const over = { refused: 'over', ...(said && { next: said }) }
    for (const version of ['1', '2'])
      assert.deepEqual(place.join('cat', { version }).socket.got, [over])
  }
})

/** What a page has heard, but not of the room. */
const heard = (page: Page) =>
  page.socket.got.filter(news => news instanceof Uint8Array || !news.seats)
const differs = (page: Page) => page.said.filter(news => news.differs !== undefined).length

test('who comes while the match runs watches: all orders, and all that comes later', () => {
  const { place, a, b } = playing()
  a.order(0x55)
  pass(3000)
  a.order(0x56, 0xffffffff)
  const cat = place.join('c\u0007at')
  assert.equal(cat.room().you, 6)
  assert.deepEqual(cat.orders(), a.orders())
  assert.deepEqual(a.room().watchers, ['cat'])
  assert.deepEqual(a.room().seats, cat.room().seats)
  assert.deepEqual([a.room().you, a.room().seats[2]], [0, null])
  b.order(0x57)
  b.say({ chat: 'hi' })
  pass(2100)
  assert.deepEqual(cat.orders(), a.orders())
  assert.equal(cat.turn(), a.turn())
  assert.equal(cat.said.at(-1)!.chat, 'hi')
  const have = `${cat.turn()}`
  cat.gone()
  assert.deepEqual(a.room().watchers, [])
  assert.deepEqual(place.join('', { id: 'cat'.padEnd(20, '-'), have }).orders(), [])
  assert.deepEqual(a.room().watchers, ['Guest 7'])
  // Another version of the game would show another match
  assert.deepEqual(place.join('dan', { version: '2' }).socket.got, [{ refused: 'version' }])
})

test('a player who is out and opens the link again watches, and never plays again', () => {
  const { place, a, b } = playing()
  pass(1000)
  b.say({ leave: true })
  pass(500)
  // His page is still there, and its line was only cut
  const same = place.join('bob', { played: '1' })
  assert.deepEqual([same.room().you, same.room().watchers], [1, []])
  same.say({ chat: 'well played' })
  assert.equal(a.said.at(-1)!.chat, 'well played')
  const again = place.join('bob')
  assert.equal(same.said.at(-1)!.refused, 'again')
  assert.deepEqual([again.room().you, again.room().watchers], [1, ['bob']])
  assert.deepEqual([again.room().seats[1]!.out, again.room().seats[1]!.here], [true, false])
  again.order(0x55)
  again.say({ chat: 'x' })
  pass(500)
  assert.equal(a.orders().at(-1)![2], 0x1c)
  assert.equal(a.said.findLast(news => news.chat)!.chat, 'well played')
  // With a seat that is not out nobody watches
  assert.deepEqual(place.join('ann').room().watchers, ['bob'])
})

test('nothing that spectators do or say changes the match of the players', () => {
  const run = (isWatched: boolean) => {
    mock.timers.setTime(1e12)
    const { place, a, b } = playing()
    pass(1000)
    const cat = isWatched && place.join('cat')
    for (let i = 1; i < 330; i++) {
      if (cat) {
        // First of all, so that a wrong sum would be the one that counts
        cat.sum(12 * i, 5)
        cat.order(0x55)
        for (const said of [{ chat: 'x' }, { leave: true }, { start: true }, { kick: 0 }])
          cat.say(said)
        for (const said of [{ seat: 2 }, { team: 1 }, { watch: true, who: 0 }]) cat.say(said)
        cat.say({ options: { map: 5 }, name: 'ann', seat: 2, ready: 1 })
        cat.say({ trip: 5 * i })
        cat.say('here')
        cat.bytes(new ArrayBuffer(8))
        cat.bytes(new ArrayBuffer(CAMERA))
        const other = place.join(`dan${i}`)
        if (i % 2) other.gone()
        else other.say('x'.repeat(3000))
      }
      a.order(0x56)
      a.sum(12 * i, i)
      // Bob is silent after a while, and then out
      if (i < 20) b.sum(12 * i, i)
      pass(1000)
    }
    const { watchers, watching: _, cameras, ...room } = a.room()
    assert.equal(cameras, cat ? true : undefined)
    assert.deepEqual(watchers, cat ? ['cat'] : [])
    assert.equal(room.seats[1]!.out, true)
    return [heard(a), heard(b), room, place.kept, place.writes, place.alarm]
  }
  assert.deepEqual(run(true), run(false))
})

test('a spectator whose game is another one hears it alone, and not too often', () => {
  const { place, a, b } = playing()
  const [cat, dan] = [place.join('cat'), place.join('dan')]
  for (let i = 1; i <= 600; i++) {
    pass(1000)
    const turn = 12 * i - 2
    cat.sum(turn, 2)
    a.sum(turn, 1)
    b.sum(turn, 1)
    cat.sum(turn, 2)
    dan.sum(turn, 1)
    if (i === 1) assert.equal(differs(cat), 1)
  }
  assert.ok(differs(cat) > 3 && differs(cat) < 8, `${differs(cat)}`)
  assert.deepEqual([a, b, dan].map(differs), [0, 0, 0])
  // Another one hears at once of his own, and all hear of two players
  dan.sum(7198, 3)
  assert.equal(differs(dan), 1)
  pass(1000)
  a.sum(7200, 1)
  b.sum(7200, 2)
  assert.deepEqual([a, b, dan].map(differs), [1, 1, 2])
})

test('a spectator who floods the server is cut, and nobody else', () => {
  const { place, a, b } = playing()
  const [cat, dan] = [place.join('cat'), place.join('dan')]
  for (let i = 0; i < 1100 && cat.socket.readyState === 1; i++) cat.order(0x55)
  assert.equal(cat.said.at(-1)!.refused, 'flood')
  assert.deepEqual(a.room().watchers, ['dan'])
  assert.deepEqual(a.orders(), [])
  for (const page of [a, b, dan]) assert.equal(page.socket.readyState, 1)
})

/** Where somebody looks, as his page says it, and what a page has heard of that. */
const cameraOf = (byte: number) => new Uint8Array(CAMERA).fill(byte).buffer
const camerasAt = (page: Page) =>
  page.said.flatMap(({ camera, from }) => (camera ? [[from, atob(camera).charCodeAt(0)]] : []))

test('where a player looks goes to those who watch, and to nobody else', () => {
  const room = new Place()
  const [ann, bob] = [room.join('ann', { new: '1' }), room.join('bob')]
  const early = room.join('cat')
  early.say({ watch: true })
  // Not before the match
  assert.equal(ann.room().cameras, undefined)
  ann.bytes(cameraOf(1))
  for (const page of [ann, bob, early]) assert.deepEqual(camerasAt(page), [])

  const { place, a, b } = playing()
  pass(1000)
  assert.equal(a.room().cameras, undefined)
  a.bytes(cameraOf(1))
  const [cat, dan] = [place.join('cat'), place.join('dan')]
  assert.deepEqual([a.room().cameras, b.room().cameras], [true, true])
  const { writes } = place
  a.bytes(cameraOf(2))
  b.bytes(cameraOf(3))
  // Who watches has none that count, and a message of another size is none
  cat.bytes(cameraOf(4))
  a.bytes(new ArrayBuffer(CAMERA + 1))
  for (const page of [cat, dan])
    assert.deepEqual(camerasAt(page), [
      [0, 2],
      [1, 3],
    ])
  assert.deepEqual([a, b].map(camerasAt), [[], []])
  assert.equal(place.writes, writes)
  // All of the message, as it was
  const all = Uint8Array.from({ length: CAMERA }, (_, i) => 255 - i)
  a.bytes(all.buffer)
  const said = atob(cat.said.at(-1)!.camera!)
  assert.deepEqual(
    Uint8Array.from(said, letter => letter.charCodeAt(0)),
    all
  )
  // Bob is out, with his line still open: he says no more where he looks, and hears of nobody
  b.say({ leave: true })
  b.bytes(cameraOf(5))
  a.bytes(cameraOf(6))
  assert.deepEqual(camerasAt(b), [])
  assert.deepEqual(camerasAt(cat).at(-1), [0, 6])
  assert.ok(!camerasAt(cat).some(([seat, byte]) => seat === 1 && byte === 5))
  for (const page of [cat, dan]) page.gone()
  assert.equal(a.room().cameras, undefined)
})

test('where a player looks costs him no order, and he cannot flood who watches', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  // As fast as his page ever says it, with as many orders as a hand can give
  for (let second = 0; second < 120; second++) {
    for (let i = 0; i < 4; i++) a.bytes(cameraOf(1))
    for (let i = 0; i < 28; i++) a.order(0x55)
    b.say('here')
    pass(1000)
  }
  assert.equal(a.socket.readyState, 1)
  assert.equal(camerasAt(cat).length, 480)
  // Ten times as many: some of them get through, and in the end he is cut
  const before = camerasAt(cat).length
  let seconds = 0
  for (; a.socket.readyState === 1 && seconds < 600; seconds++) {
    for (let i = 0; i < 60; i++) a.bytes(cameraOf(2))
    b.say('here')
    pass(1000)
  }
  assert.equal(a.said.at(-1)!.refused, 'flood')
  assert.ok(camerasAt(cat).length - before < 300 + 7 * seconds, `${seconds}`)
  assert.equal(cat.socket.readyState, 1)
})

test('twelve can be in a match, and players come back whatever the spectators do', () => {
  const { place, a, b } = playing()
  const some = range(10).map(i => place.join(`cat${i}`))
  assert.equal(a.room().watchers.length, 10)
  assert.deepEqual(place.join('dan').socket.got, [{ refused: 'full' }])
  // One of them loads his page again, and does not stand in his own way
  assert.equal(place.join('cat3').room().watchers.length, 10)
  assert.equal(some[3]!.said.at(-1)!.refused, 'again')
  // Lines whose pages do not hang up
  const Socket = a.socket.constructor as new () => typeof a.socket
  place.sockets.push(...range(60).map(() => new Socket()))
  a.gone()
  b.gone()
  const [ann, bob] = [place.join('ann'), place.join('bob')]
  assert.deepEqual([ann.room().you, bob.room().you], [0, 1])
  bob.order(0x55)
  assert.equal(ann.orders().length, 1)
  // One is out: he is a spectator like others
  bob.say({ leave: true })
  assert.deepEqual(place.join('bob').said.at(-1), { refused: 'full' })
  assert.equal(ann.room().watchers.length, 10)
})

test('with spectators only the clock stands, and a player who is back moves it', () => {
  const { place, a, b } = playing()
  pass(1000)
  const cat = place.join('cat')
  a.gone()
  b.gone()
  pass(200)
  const [turn, writes] = [cat.turn(), place.writes]
  cat.say('here')
  const dan = place.join('dan')
  pass(20_000)
  assert.deepEqual([cat.turn(), dan.turn()], [turn, turn])
  dan.gone()
  place.join('cat').gone()
  const again = place.join('cat', { have: `${turn}` })
  pass(5000)
  assert.equal(again.turn(), turn)
  assert.equal(place.writes, writes)
  const ann = place.join('ann', { have: `${turn}` })
  pass(1000)
  assert.equal(ann.turn(), turn + 12)
  assert.equal(again.turn(), turn + 12)
})

test('spectators do not keep a room', async () => {
  const { place, a, b } = playing()
  pass(1000)
  const cat = place.join('cat')
  a.gone()
  b.gone()
  const { alarm } = place
  assert.equal(alarm, Date.now() + 3_600_000)
  pass(200)
  const { writes } = place
  // He comes back, and his old line closes only now. Then he is too much for the server
  const loud = place.join('cat')
  place.match.webSocketClose(cat.socket)
  for (let i = 0; i < 1001; i++) loud.say('here')
  assert.equal(loud.said.at(-1)!.refused, 'flood')
  place.match.webSocketClose(loud.socket)
  assert.deepEqual([place.alarm, place.writes], [alarm, writes])
  const last = place.join('cat')
  mock.timers.setTime(place.alarm)
  // The last turn has ended a moment after the last line
  await place.match.alarm()
  assert.ok(place.kept.size > 0)
  mock.timers.setTime(place.alarm)
  await place.match.alarm()
  assert.equal(place.kept.size, 0)
  assert.equal(last.said.at(-1)!.refused, 'gone')
  assert.deepEqual(place.join('cat').socket.got, [{ refused: 'gone' }])
})

test('an object that is built anew still knows who plays and who watches', () => {
  const { place, a, b } = playing()
  const cat = place.join('cat')
  a.order(0x55)
  pass(3000)
  const turn = cat.turn()
  // No player is there any more, so it sleeps
  a.gone()
  b.gone()
  pass(60_000)
  place.wake()
  const { writes } = place
  cat.order(0x56)
  cat.say({ chat: 'x' })
  cat.sum(12, 1)
  const dan = place.join('dan')
  pass(5000)
  assert.ok(dan.turn() > turn)
  assert.deepEqual(dan.room().watchers, ['cat', 'dan'])
  assert.deepEqual([dan.orders().length, place.writes], [1, writes])
  const [had, bob] = [dan.turn(), place.join('bob')]
  assert.deepEqual([bob.room().you, bob.room().watchers], [1, ['cat', 'dan']])
  bob.order(0x57)
  pass(1000)
  assert.equal(cat.turn(), had + 12)
  assert.deepEqual(
    cat.orders().map(order => order[2]),
    [0x55, 0x57]
  )
  // With lines of players, too: what they say counts, and what a spectator says does not
  place.wake()
  cat.order(0x58)
  cat.say({ leave: true })
  bob.order(0x59)
  assert.equal(bob.orders().at(-1)![2], 0x59)
  cat.gone()
  assert.deepEqual(bob.room().watchers, ['dan'])
  assert.equal(bob.room().seats[1]!.here, true)
})

test('the match ends while somebody watches', () => {
  const { place, a, b } = playing()
  pass(1000)
  const cat = place.join('cat')
  a.say({ leave: true })
  b.say({ leave: true })
  a.gone()
  b.gone()
  pass(5000)
  assert.deepEqual(
    cat.orders().map(order => order.slice(1)),
    [
      [0, 0x1c],
      [1, 0x1c],
    ]
  )
  assert.ok(cat.room().seats.every(one => !one || one.out))
  assert.equal(cat.socket.readyState, 1)
  cat.gone()
  assert.deepEqual(place.join('cat').socket.got, [{ refused: 'over' }])
})

test('only our pages get in, with a long code, and nobody too often', async () => {
  const status = async (Origin: string, success = true) =>
    (await ask(CODE, Origin ? { Origin } : {}, success)).status
  for (const ours of [
    '',
    'https://stonehead.app',
    'https://stonehead.webtorrent.workers.dev',
    'https://pr-1-stonehead.webtorrent.workers.dev',
    'http://localhost:5173',
  ])
    assert.equal(await status(ours), 200, ours)
  for (const other of [
    'https://stonehead.app.example.com',
    'https://notstonehead.app',
    'http://stonehead.app',
    'null',
  ])
    assert.equal(await status(other), 403, other)
  assert.equal(await status('https://stonehead.app', false), 429)
  for (const code of ['abcdef', 'ABCDEFGHIJ', `${CODE}/x`, 'a'.repeat(21)])
    assert.equal((await ask(code)).status, 404, code)
  assert.equal((await ask(CODE, { Upgrade: 'h2c' })).status, 426)
})

test('a page hears that the free day is used up, but not of other errors', async () => {
  const why = (error: string) => ask(CODE, {}, true, error)
  for (const error of [
    'Exceeded allowed rows written in Durable Objects free tier.',
    'Your account has exceeded its daily row write limit.',
  ])
    assert.deepEqual((await why(error)).said, [{ refused: 'limit' }])
  // Then another try helps
  await assert.rejects(why('Durable Object reset because its code was updated.'), /its code/)
})

test('a page may say where the object should be, from the list only', async () => {
  const near = async (query: string) => (await ask(CODE + query)).near
  assert.equal(await near('?near=weur'), 'weur')
  assert.equal(await near('?near=apac-ne&new=1'), 'apac-ne')
  for (const query of ['', '?near=', '?near=mars', '?near=WEUR', '?near=weur%20enam'])
    assert.equal(await near(query), undefined, query)
})

test('everybody sees how long the way of each player is, in one message and without a write', () => {
  const place = new Place()
  const [a, b] = [place.join('ann', { new: '1' }), place.join('bob')]
  const kept = structuredClone(place.kept)
  const before = a.said.length
  a.say({ trip: 41.7 })
  b.say('{"trip":1e999}')
  b.say({ trip: 118 })
  a.say({ trip: 39 })
  pass(1000)
  const trips = () => b.room().seats.map(one => one?.trip)
  assert.deepEqual(trips(), [40, 120, undefined, undefined])
  assert.equal(a.said.length, before + 1)
  assert.deepEqual(place.kept, kept)
  // About the same
  a.say({ trip: 41 })
  pass(1000)
  assert.equal(a.said.length, before + 1)
  // A new line has none
  a.gone()
  place.join('ann')
  assert.deepEqual(trips(), [undefined, 120, undefined, undefined])
})

test('pings are answered by the platform, and do not keep a player in the match', () => {
  const { a, b } = playing()
  assert.deepEqual([...answers], [['ping', 'pong']])
  // The platform keeps them from us. If one gets here, it is a text that is not ours
  answer(310, a)
  assert.equal(b.room().seats[1]!.out, true)
})
