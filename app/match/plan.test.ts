import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { NetworkMap, RoomSeat, Watcher } from '../parts.ts'
import { codeOf, missingOf, optionsOf, planOf, teamsOf, updatesOf } from './plan.ts'

const maps: NetworkMap[] = [
  { map: 80, name: 'two', players: 2 },
  { map: 133, name: 'four', players: 4 },
]
const good = { map: 133, seed: 7, next: 'abcdefghjkmn' }
const sits = (name: string, team = 0, ready = true): RoomSeat => ({
  name,
  ready,
  team,
  out: false,
  here: true,
})
const told = (...seats: (RoomSeat | null)[]) => ({
  seats: [...seats, null, null, null, null].slice(0, 4),
  you: 0,
  host: 0,
  playing: false,
  options: good,
  choice: 1,
  watching: [],
})

test('a code comes alone or in a link, and nothing else is one', () => {
  assert.equal(codeOf('abcdefghjkmn'), 'abcdefghjkmn')
  assert.equal(codeOf(' https://stonehead.app/?x=1&match=abcdefghjkmn#a '), 'abcdefghjkmn')
  assert.equal(codeOf('ABCDEFGHJKMN'), 'abcdefghjkmn')
  const link = 'https://stonehead.app/?match=abcdefghjkmn'
  for (const one of [link, 'abcdefghjkmn'])
    for (const [before, after] of ['<>', '""', '()', ' .', ' ,', '“”'])
      assert.equal(codeOf(`${before}${one}${after}`), 'abcdefghjkmn')
  assert.equal(codeOf(`${link}abcdefghjkmn`), undefined)
  for (const no of [
    '',
    'new',
    '?match=abc',
    '?match=',
    'hello world',
    'https://stonehead.app/',
    '../../etc/passwd',
  ])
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

test('a match begins with two teams, all of them ready, and each on a place of the map', () => {
  const [two, four] = maps as [NetworkMap, NetworkMap]
  const missing = (seats: (RoomSeat | null)[], map = four, more = {}, lacks?: string) =>
    missingOf({ ...told(...seats), ...more }, map, lacks)
  const [ann, bob, dan] = [sits('ann'), sits('bob', 1), sits('dan')]
  assert.equal(missing([ann, bob]), undefined)
  assert.match(missing([])!, /two players/)
  assert.match(missing([ann])!, /two players/)
  // The host says with Start that he is ready
  assert.equal(missing([sits('ann', 0, false), bob]), undefined)
  const [late, later] = [sits('bob', 1, false), sits('cat', 1, false)]
  assert.equal(missing([ann, late]), 'Waiting for bob')
  assert.equal(missing([ann, late, later]), 'Waiting for bob and cat')
  assert.equal(missing([ann, late, later, late]), 'Three players are not ready')
  assert.equal(missing([ann, late, later], four, { you: 2 }), 'Waiting for you')
  assert.equal(missing([ann, bob], four, {}, 'Loading'), 'Loading')
  assert.match(missing([ann, null, null, dan])!, /two teams/)
  assert.equal(missing([ann, bob, null, dan]), undefined)
  // The server starts without him
  const gone = { ...sits('cat', 2, false), here: false }
  assert.equal(missing([ann, bob, gone]), undefined)
  assert.match(missing([ann, gone])!, /two players/)
  assert.match(missing([ann, null, bob], two)!, /2 places/)
  assert.equal(missing([ann, bob], four, { you: 1 }), 'Waiting for ann to start')
  const watches = { you: 1, host: 4, watching: [{ who: 4, name: 'eve' }] }
  assert.equal(missing([ann, bob], four, watches), 'Waiting for eve to start')
  assert.equal(missing([ann, bob], four, { ...watches, you: 4 }, 'Loading'), undefined)
})

test('those with the same number are a team, and for the engine too', () => {
  const seats = [sits('ann', 3), sits('bob', 1e8), sits('cat', 3), sits('dan', 3)]
  assert.deepEqual(teamsOf(seats), [[0, 2, 3], [1]])
  assert.deepEqual(planOf({ seats, you: 0 }, good, 4).teams, [2, 3, 2, 2])
  assert.deepEqual(planOf(told(sits('ann', 1), null, sits('bob')), good, 4).teams, [3, 1, 2, 1])
})

test('the plan is the same for all, but for the seat', () => {
  const room = told(sits('ann'), null, { ...sits('bob', 1), out: true })
  const [one, other] = [0, 2].map(you => planOf({ ...room, you }, good, 4))
  assert.deepEqual(one!.empty, [1, 3])
  assert.deepEqual(one!.names, ['ann', undefined, 'bob', undefined])
  assert.deepEqual({ ...one, seat: 0 }, { ...other, seat: 0 })
  assert.equal(other!.seat, 2)
  assert.deepEqual(planOf(room, good, 2).empty, [1])
})

test('those who have to update are named, also who watches', () => {
  const [ann, bob, cat] = [
    sits('Ann'),
    { ...sits('Bob'), old: true as const },
    { ...sits('Cat'), here: false, updates: true as const },
  ]
  const [dan, eve] = ['Dan', 'Eve'].map(name => ({ who: 5, name, old: true as const }))
  const words = (watching: Watcher[], ...seats: RoomSeat[]) =>
    updatesOf({ ...told(...seats), watching })
  assert.equal(words([{ who: 4, name: 'Fay' }], ann), undefined)
  assert.equal(words([], ann, bob), 'Waiting for Bob to update')
  assert.equal(words([], ann, bob, cat), 'Waiting for Bob and Cat to update')
  assert.equal(words([dan!], ann, bob, cat), 'Waiting for Bob, Cat and Dan to update')
  assert.equal(words([dan!, eve!], ann, bob, cat), 'Waiting for Bob, Cat and others to update')
})
