// Allies in a match, as they are chosen in the room: who counts as whose ally, who wins, and what each hears of it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { RoomSeat } from '../app/parts.ts'
import { planOf } from '../app/match/plan.ts'
import type { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import { booted, skip } from './match-play.ts'

const TURN = 1000 / 12
/** Turns from the end of one tribe to that of the next. The engine looks every 16 who is beaten. */
const LATER = 60
/** Class of people. */
const PERSON = 1

const seatOf = (team: number, seat: number): RoomSeat | null =>
  team < 0 ? null : { name: `player ${seat}`, ready: true, out: false, here: true, team }

function kill(game: Game, seat: number) {
  game.each(({ address, tribe }) => {
    if (tribe !== seat) return
    game.engine.call('damage_person', address, -1, game.view('person', address).life, 1)
  }, PERSON)
}

interface Played {
  name: string
  map: number
  /** Of each seat. -1: nobody. */
  teams: number[]
  beaten: number[]
  /** Those that the engine lets win. */
  winners: number[]
  /** For each seat its own and those of its allies, as bits. */
  allies: number[]
}
const PLAYED: Played[] = [
  {
    name: '1 against 3, who win',
    map: 133,
    teams: [0, 1, 1, 1],
    beaten: [0],
    winners: [1, 2, 3],
    allies: [1, 14, 14, 14],
  },
  {
    name: '1 against 3, and he wins',
    map: 133,
    teams: [1, 1, 0, 1],
    beaten: [0, 3, 1],
    winners: [2],
    allies: [11, 11, 4, 11],
  },
  {
    name: '2 against 1, and one of the two is out before',
    map: 100,
    teams: [2, 0, 2],
    beaten: [2, 1],
    winners: [0],
    allies: [5, 2, 5],
  },
  {
    name: '2 against 2',
    map: 133,
    teams: [3, 1, 1, 3],
    beaten: [1, 2],
    winners: [0, 3],
    allies: [9, 6, 6, 9],
  },
  {
    name: '2 against 1 on a map for four',
    map: 128,
    teams: [-1, 0, 5, 0],
    beaten: [2],
    winners: [1, 3],
    allies: [1, 10, 4, 10],
  },
  {
    name: '1 against 1 on a map for four',
    map: 128,
    teams: [0, -1, -1, 1],
    beaten: [0],
    winners: [3],
    allies: [1, 2, 4, 8],
  },
]

for (const { name, map, teams, beaten, winners, allies } of PLAYED)
  test(name, { skip }, async () => {
    const game = await booted(map)
    const seats = teams.map(seatOf)
    const players = seats.flatMap((one, seat) => (one ? [seat] : []))
    for (const you of [...players, -1]) {
      let now = 0
      const heard: string[] = []
      const plan = planOf({ seats, you }, { map, seed: 5, next: '' }, teams.length)
      const match = new Match(game, plan, {
        now: () => now,
        send() {},
        ended: result => heard.push(result),
        over: all => heard.push(`${all} won`),
        out: seat => heard.push(`${seat} out`),
      })
      const at = game.state.alliances
      assert.deepEqual([...game.engine.bytes.subarray(at, at + allies.length)], allies)
      // Who has no player does not begin
      assert.equal(game.state.tribes_in_level, players.length)
      const certain = match['playCertain'].bind(match)
      match['playCertain'] = () => {
        certain()
        const next = beaten[match.certainTurn / LATER - 1]
        if (next !== undefined) kill(game, next)
      }
      match.hear(new Uint8Array(Uint32Array.of(LATER * (beaten.length + 1)).buffer))
      now += 10 * TURN
      match.work(60_000)
      assert.equal(match.certainTurn, match.closed)
      const outs = heard.filter(one => /out/.test(one))
      assert.deepEqual(
        outs.slice(-beaten.length),
        beaten.map(seat => `${seat} out`)
      )
      const last = heard.filter(one => !/out/.test(one))
      // Who is beaten has lost, also if his allies win later. That is how the original has it
      if (you >= 0) assert.deepEqual(last, [winners.includes(you) ? 'won' : 'lost'], `seat ${you}`)
      else assert.deepEqual(last, [`${winners} won`])
      match.end()
    }
  })
