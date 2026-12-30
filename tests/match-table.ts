/**
 * One player of a match, without a page and without a server: by hand what his clock and the server say. For tests
 * that decide when an order of the others comes. match-play.ts plays whole matches.
 */
import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import type { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import type { Records } from '../bridge/names.ts'
import { booted } from './match-play.ts'

export const TURN = 1000 / 12
/** Classes of objects, a model of the first, and one of the last. */
export const [PERSON, BUILDING, VEHICLE, PLAN, HELPER, BRAVE, POST] = [1, 2, 4, 9, 10, 2, 16]
/** Things of nobody, and models of them and of vehicles. */
export const [SCENERY, TREE, STONE_HEAD, BOAT, BALLOON] = [5, 1, 9, 1, 3]
/** Bit of `load_level_flags`: what is under the pointer decides the order. */
export const HAS_CHOSEN = 0x20000
type Order = readonly [seat: number, command: number, first: number, second: number]

/** An order as the server sends it, with its turn and seat. */
export function record(turn: number, seat: number, packet: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(20)
  new DataView(bytes.buffer).setUint32(0, turn, true)
  bytes[4] = seat
  bytes.set(packet, 5)
  return bytes
}

let booting: Promise<Game> | undefined
/** The player of tribe 0 in a match of two. One game does for all of these tests, one after the other. */
export async function table(t: Pick<TestContext, 'after'>) {
  const game = await (booting ??= booted(80))
  // As on a new page. Whoever has chosen somebody once has it for good, also in the next match
  game.globals.load_level_flags &= ~HAS_CHOSEN
  let now = 1000
  const sent: Uint8Array[] = []
  const told: string[] = []
  const match = new Match(
    game,
    { map: 80, seat: 0 },
    {
      now: () => now,
      send: bytes => sent.push(bytes),
      ended: result => told.push(result),
      out: seat => told.push(`out ${seat}`),
      died: ({ seat }) => told.push(`died ${seat}`),
    }
  )
  t.after(() => match.end())
  match.measured(100)
  // However busy this computer is, a better guess is there in one tick
  match.slice = Infinity
  return {
    game,
    match,
    sent,
    told,
    /** Orders that have gone to the server, without the sums. */
    orders: () => sent.filter(({ length }) => length === 15),
    wait: (time: number) => (now += time),
    /** The server says how many turns are closed, and tells orders. */
    server(closed: number, ...records: Uint8Array[]) {
      match.hear(
        Uint8Array.from([
          ...new Uint8Array(Uint32Array.of(closed).buffer),
          ...records.flatMap(one => [...one]),
        ])
      )
    },
    /** The order of another player. */
    other(turn: number, ...[seat, command, first, second]: Order) {
      const packet = new Uint8Array(15)
      const view = new DataView(packet.buffer)
      view.setUint32(0, turn, true)
      view.setUint32(4, first, true)
      view.setUint32(8, second, true)
      packet[12] = command
      return record(turn, seat, packet)
    },
    /** A turn of the page, 83 ms after the last one. `reads` is where the engine reads its input. */
    turn(reads = () => {}) {
      now += TURN
      game.tick({ turn: true, controls: reads })
    },
    order(...[command, first, second]: [number, number, number]) {
      game.order(command, first, second)
      match.give()
    },
    /** Play once more what is not certain, though nothing was wrong. */
    goBack() {
      match['shown'].wrong = true
      match.work(1000, true)
      assert.ok(!match['shown'].wrong)
    },
    plans(seat = 0) {
      let count = 0
      game.each(({ tribe }) => void (tribe === seat && count++), PLAN)
      return count
    },
    braves(seat = 0) {
      const all: Records['object'][] = []
      game.each(one => void (one.tribe === seat && one.model === BRAVE && all.push(one)), PERSON)
      return all
    },
    /** Something new of a tribe, so far from its start. */
    create(kind: number, model: number, seat: number, right: number, down = 0) {
      const { engine } = game
      const { start_x, start_y } = game.tribe(seat)
      const [x, y] = [(start_x + right) & 0xffff, (start_y + down) & 0xffff]
      return engine.borrow(8, at => {
        for (const [i, part] of [x, y, engine.call('calc_point_height', x, y)].entries())
          engine.data.setUint16(at + 2 * i, part, true)
        return game.view('object', engine.call('create_object', kind, model, seat, at))
      })
    },
    posts() {
      const all: Records['object'][] = []
      game.each(one => void (one.model === POST && all.push(one)), HELPER)
      return all
    },
    /** A cell where the tribe can build a hut. */
    place(seat = 0) {
      const { start_x, start_y } = game.tribe(seat)
      for (let i = 0; i < 1600; i++) {
        const x = (start_x + ((i % 40) - 20) * 512) & 0xffff
        const y = (start_y + (Math.floor(i / 40) - 20) * 512) & 0xffff
        const cell = ((x >> 8) & 0xfe) | (y & 0xfe00)
        if (game.engine.call('can_place_building', cell, 1, 0, seat)) return cell
      }
      throw new Error('no place')
    },
  }
}
export type Table = Awaited<ReturnType<typeof table>>
/** So many turns with a server that closes each two turns after the player has seen it. */
export function play({ server, turn, match }: Table, turns: number): void {
  for (let i = 0; i < turns; i++) {
    turn()
    server(Math.max(0, match.turn - 2))
  }
}
