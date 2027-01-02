import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { MatchFile } from '../../bridge/match-file.ts'
import { ALLOWED } from '../../bridge/match-orders.ts'
import type { Room } from '../parts.ts'
import type { LineTells, Told } from './line.ts'
import { Replay } from './replay.ts'

let real = 0
performance.now = () => real
Object.assign(globalThis, { document: { hidden: false } })
mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
function pass(ms: number) {
  for (let i = 0; i < ms; i += 10) {
    real += 10
    mock.timers.tick(10)
  }
}

const packet = (command: number) => Array.from({ length: 15 }, (_, i) => (i === 12 ? command : 0))
const FILE: MatchFile = {
  version: 'x',
  plan: {
    map: 80,
    seed: 5,
    seat: -1,
    teams: [2, 3, 1, 2],
    empty: [2],
    names: ['a', 'b', undefined, 'c'],
  },
  turns: 240,
  result: undefined,
  out: [false, true, false, false],
  orders: [
    [3, 0, ...packet(0x55)],
    [3, 1, ...packet(0x2a)],
    [100, 3, ...packet(0x0e)],
    [200, 1, ...packet(0x1c)],
  ],
  sums: [
    [60, 7],
    [120, 8],
  ],
}

function begin(from?: number) {
  const replay = new Replay(FILE, from)
  const [rooms, orders]: [Told[], number[][]] = [[], []]
  let closed = 0
  const went: number[] = []
  const room = {
    state: 'loads' as Room['state'],
    winners: undefined as Room['winners'],
    match: { goTo: (turn: number) => went.push(turn) > 0 },
  }
  const tells = {
    told: news => void rooms.push(news),
    bytes(message) {
      const view = new DataView(message.buffer)
      closed = view.getUint32(0, true)
      for (let at = 4; at < message.length; at += 20)
        orders.push([view.getUint32(at, true), message[at + 4]!, message[at + 17]!])
    },
  } as Partial<LineTells> as LineTells
  const where = { code: '', name: () => '', fresh: false, have: () => 0 }
  const line = replay.line(() => room)(where, tells)
  pass(1000)
  assert.equal(closed, 0, 'it waits for the match')
  room.state = 'plays'
  return { replay, room, rooms, orders, line, went, closed: () => closed }
}

test('a match comes from its file as from the server, each order once and in its turn', () => {
  const { rooms, orders, closed } = begin()
  const [first] = rooms as [Told]
  assert.deepEqual(
    first.seats.map(one => one && [one.name, one.team]),
    [['a', 6], ['b', 7], null, ['c', 6]]
  )
  pass(10_000)
  assert.ok(closed() > 115 && closed() <= 120, `${closed()}`)
  assert.equal(orders.length, 3)
  pass(15_000)
  assert.equal(closed(), 240)
  assert.deepEqual(orders, [
    [3, 0, 0x55],
    [3, 1, 0x2a],
    [100, 3, 0x0e],
    [200, 1, 0x1c],
  ])
  // Who has left is out from then on
  assert.deepEqual(
    rooms.map(({ seats }) => seats[1]!.out),
    [false, true]
  )
})

test('it stands in a pause and a hidden page, runs faster, and goes forward at once', () => {
  const { replay, orders, closed } = begin()
  pass(2000)
  replay.pause()
  const turn = closed()
  pass(5000)
  assert.equal(closed(), turn)
  replay.pause()
  Object.assign(document, { hidden: true })
  pass(5000)
  assert.equal(closed(), turn)
  Object.assign(document, { hidden: false })
  replay.run(4)
  pass(2000)
  assert.ok(Math.abs(closed() - turn - 96) < 4, `${closed() - turn}`)
  replay.go(230)
  pass(50)
  assert.ok(closed() >= 230)
  assert.equal(orders.length, 4)
  assert.ok(begin(200).replay)
})

test('it goes back without a new page, tells no order twice, and who had left is there again', () => {
  const { replay, rooms, orders, went, closed } = begin()
  const outs = () => rooms.at(-1)!.seats[1]!.out
  replay.go(230)
  pass(50)
  assert.deepEqual(
    [went, outs()],
    [[], true],
    'nobody has seen those turns, so it plays on to them'
  )
  // What is not seen yet does not come while the hand moves
  replay.go(120)
  replay.go(239, true)
  assert.deepEqual([went, outs(), replay.closed], [[120], false, 120])
  pass(1000)
  assert.ok(closed() > 125 && closed() < 135, `${closed()}`)
  assert.equal(orders.length, 4)
  replay.go(210, true)
  assert.deepEqual([went, outs()], [[120, 210], true])
  pass(5000)
  assert.deepEqual([closed(), orders.length], [240, 4])
})

test('a page that was hidden goes on where it was, and the menus always run', () => {
  const { replay, room, closed } = begin()
  pass(1000)
  const turn = closed()
  // No timer came while it was hidden
  real += 60_000
  pass(100)
  assert.ok(closed() - turn < 5, `${closed() - turn}`)
  replay.run(4)
  assert.equal(replay.speed, 4)
  replay.pause()
  assert.equal(replay.speed, 1)
  replay.pause()
  replay.go(240)
  pass(3000)
  const over = replay.now()
  pass(1000)
  assert.deepEqual([replay.now(), replay.speed], [over, 1], 'the match stands at its end')
  // With a winner it goes on to his page
  room.winners = [0]
  pass(1000)
  assert.equal(replay.speed, 1)
  assert.ok(replay.now() > over)
  Object.assign(room, { state: 'ended', winners: undefined })
  assert.equal(replay.speed, 1)
  const ended = replay.now()
  pass(1000)
  assert.equal(replay.now(), ended + 1000)
})

test('orders that the server would not take are left out', () => {
  const orders = Array.from({ length: 256 }, (_, command) => [5, 0, ...packet(command)])
  const { file } = new Replay({
    ...FILE,
    orders: [...orders, [5, 7, ...packet(0x55)], [5, -1, ...packet(0x55)], [5, 0, 1]],
  })
  const taken = file.orders.map(order => order[14]!)
  assert.ok(taken.includes(0x1c) && taken.includes(0x55) && !taken.includes(0x04))
  assert.equal(taken.length, ALLOWED.size + 1)
})

test('it says whether it is the game that the players had', () => {
  const { replay, line } = begin()
  const sum = (...given: number[]) => line.send(new Uint8Array(Uint32Array.from(given).buffer))
  sum(60, 7)
  assert.match(replay.words(), /The same game as the players had, at 1 checks/)
  sum(120, 9)
  assert.match(replay.words(), /ANOTHER GAME than the players had, since 0:10/)
})
