import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { MatchFile } from '../../bridge/match-file.ts'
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
  let [closed, plays] = [0, false]
  const tells = {
    told: room => void rooms.push(room),
    bytes(message) {
      const view = new DataView(message.buffer)
      closed = view.getUint32(0, true)
      for (let at = 4; at < message.length; at += 20)
        orders.push([view.getUint32(at, true), message[at + 4]!, message[at + 17]!])
    },
  } as Partial<LineTells> as LineTells
  const where = { code: '', name: () => '', fresh: false, have: () => 0 }
  const line = replay.line(() => plays)(where, tells)
  pass(1000)
  assert.equal(closed, 0, 'it waits for the match')
  plays = true
  return { replay, rooms, orders, line, closed: () => closed }
}

test('a match comes from its file as from the server, each order once and in its turn', () => {
  const { rooms, orders, closed } = begin()
  const [room] = rooms as [Told]
  assert.deepEqual(
    room.seats.map(one => one && [one.name, one.team]),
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

test('it says whether it is the game that the players had', () => {
  const { replay, line } = begin()
  const sum = (...given: number[]) => line.send(new Uint8Array(Uint32Array.from(given).buffer))
  sum(60, 7)
  assert.match(replay.words(), /The same game as the players had, at 1 checks/)
  sum(120, 9)
  assert.match(replay.words(), /ANOTHER GAME than the players had, since 0:10/)
})
