import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { NetworkMap, RoomSeat } from '../parts.ts'
import { codeOf, missingOf, optionsOf, planOf } from './plan.ts'

const maps: NetworkMap[] = [
  { map: 80, name: 'two', players: 2 },
  { map: 133, name: 'four', players: 4 },
]
const good = { map: 133, teams: [2, 3, 3, 2], seed: 7, next: 'abcdefghjkmn' }
const sits = (name: string, ready = true): RoomSeat => ({ name, ready, out: false, here: true })
const told = (...seats: (RoomSeat | null)[]) => ({
  seats: [...seats, null, null, null, null].slice(0, 4),
  you: 0,
  host: 0,
  playing: false,
  options: good,
  choice: 1,
  watchers: [],
})

test('a code comes alone or in a link, and nothing else is one', () => {
  assert.equal(codeOf('abcdefghjkmn'), 'abcdefghjkmn')
  assert.equal(codeOf(' https://stonehead.app/?x=1&match=abcdefghjkmn#a '), 'abcdefghjkmn')
  assert.equal(codeOf('ABCDEFGHJKMN'), 'abcdefghjkmn')
  for (const no of ['', 'new', 'hello world', 'https://stonehead.app/', '../../etc/passwd'])
    assert.equal(codeOf(no), undefined)
})

test('options that another page would understand in another way are none', () => {
  assert.deepEqual(optionsOf({ ...good, more: 1 }, maps), good)
  const bad = [
    undefined,
    null,
    'x',
    {},
    { map: 1 },
    { map: '133' },
    { teams: [1, 1, 1] },
    { teams: [1, 1, 1, 5] },
    { teams: ['1', 1, 1, 1] },
    // Everybody would have won at once
    { teams: [2, 2, 2, 2] },
    // A team of two on a map for two
    { map: 80 },
    { teams: '1111' },
    { seed: -1 },
    { seed: 0.5 },
    { next: 'x' },
    { next: '<b>abcdefghij' },
  ]
  for (const one of bad)
    assert.equal(
      optionsOf(
        one && typeof one === 'object' && Object.keys(one).length ? { ...good, ...one } : one,
        maps
      ),
      undefined,
      JSON.stringify(one)
    )
})

test('a match begins with two sides, all of them ready, and each on a place of the map', () => {
  const [two, four] = maps as [NetworkMap, NetworkMap]
  const options = optionsOf(good, maps)!
  const missing = (seats: (RoomSeat | null)[], map = four, more = {}) =>
    missingOf({ ...told(...seats), ...more }, options, map)
  const [ann, bob] = [sits('ann'), sits('bob')]
  assert.equal(missing([ann, bob]), undefined)
  assert.match(missing([ann])!, /Nobody/)
  assert.match(missing([ann, sits('bob', false)])!, /ready/)
  // Both in team 3
  assert.match(missing([null, ann, bob])!, /team/)
  assert.match(missing([ann, null, null, bob])!, /team/)
  // The server starts without him
  const gone = { ...sits('cat', false), here: false }
  assert.equal(missing([ann, bob, gone]), undefined)
  assert.match(missing([ann, gone])!, /Nobody/)
  assert.match(missing([ann, null, bob], two)!, /2 places/)
  assert.match(missing([ann, bob], four, { you: 1 })!, /host/)
})

test('the plan is the same for all, but for the seat', () => {
  const room = told(sits('ann'), null, { ...sits('bob'), out: true })
  const [one, other] = [0, 2].map(you => planOf({ ...room, you }, good, 4))
  assert.deepEqual(one!.empty, [1, 3])
  assert.deepEqual(one!.names, ['ann', undefined, 'bob', undefined])
  assert.deepEqual({ ...one, seat: 0 }, { ...other, seat: 0 })
  assert.equal(other!.seat, 2)
  assert.deepEqual(planOf(room, good, 2).empty, [1])
})
