// Lines and who is muted stay with a player when he changes his seat or his name.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { RoomSeat, Talk, Watcher } from '../../parts.ts'
import { createPeople } from './people.ts'

/** `number`: a server of before gives none. */
const seat = (name: string, number?: number): RoomSeat => ({
  name,
  number,
  ready: false,
  out: false,
  here: true,
  team: 0,
})

function room() {
  let tell: () => void
  const made = {
    link: 'one',
    seats: [null, null, null, null] as (RoomSeat | null)[],
    watchers: [] as Watcher[],
    talk: [] as Talk[],
    on(change: () => void) {
      tell = change
      return () => {}
    },
  }
  const people = createPeople(made)
  const change = (what: Partial<Pick<typeof made, 'link' | 'seats' | 'watchers' | 'talk'>>) => {
    Object.assign(made, what)
    tell()
  }
  const say = (from: number, text: string) =>
    change({ talk: [...made.talk, { from, text, at: 0 }] })
  const shown = () => people.lines.map(({ who, text }) => `${who?.name}: ${text}`)
  return { people, change, say, shown }
}

test('a line stays with its player when others take his seat', () => {
  const { change, say, shown } = room()
  change({ seats: [seat('Ann'), seat('Bob'), null, null] })
  say(1, 'hi')
  change({ seats: [seat('Ann'), null, seat('Bob'), null] })
  change({ seats: [null, seat('Ann'), seat('Bob'), null] })
  say(1, 'hello')
  assert.deepEqual(shown(), ['Bob: hi', 'Ann: hello'])
})

test('who is muted stays so with another seat, another name, and when he comes back', () => {
  const { people, change, say, shown } = room()
  change({ seats: [seat('Ann'), seat('Bob'), null, null] })
  say(1, 'one')
  people.mute(people.at(1)!, true)
  assert.deepEqual(shown(), [])
  change({ seats: [seat('Ann'), null, null, seat('Bob')] })
  say(3, 'two')
  change({ seats: [seat('Ann'), null, null, seat('Rob')] })
  say(3, 'three')
  change({ seats: [seat('Ann'), null, null, null] })
  change({ seats: [seat('Ann'), seat('Rob'), null, null] })
  say(1, 'four')
  assert.deepEqual(shown(), [])
  // Nobody else is, not even with his seat
  change({ seats: [seat('Ann'), null, null, null] })
  change({ seats: [seat('Ann'), seat('Cat'), null, null] })
  say(1, 'five')
  change({ seats: [seat('Ann'), seat('Cat'), seat('Rob'), null] })
  say(2, 'six')
  assert.deepEqual(shown(), ['Cat: five'])
  people.mute(people.at(2)!, false)
  assert.equal(shown().at(-1), 'Rob: six')
})

test('two who change their seats at once stay themselves, and one who watches has his own lines', () => {
  const { people, change, say, shown } = room()
  change({ seats: [seat('Ann'), seat('Bob'), null, null], watchers: [{ who: 4, name: 'Cat' }] })
  people.mute(people.at(1)!, true)
  say(4, 'hi')
  change({ seats: [seat('Bob'), seat('Ann'), null, null] })
  say(0, 'one')
  say(1, 'two')
  change({ seats: [seat('Bob'), null, seat('Cat'), null], watchers: [{ who: 4, name: 'Ann' }] })
  say(2, 'three')
  say(4, 'four')
  assert.deepEqual(shown(), ['Cat: hi', 'Ann: two', 'Cat: three', 'Ann: four'])
})

test('two of the same name are two, from the first look on', () => {
  const { people, change, say, shown } = room()
  change({ seats: [seat('Guest'), seat('Guest'), null, null] })
  change({ seats: [seat('Ann'), seat('Guest'), null, null] })
  change({ seats: [seat('Ann'), seat('Bob'), null, null] })
  say(0, 'hi')
  say(1, 'hello')
  assert.deepEqual(shown(), ['Ann: hi', 'Bob: hello'])
  people.mute(people.at(0)!, true)
  assert.deepEqual(shown(), ['Bob: hello'])
})

test('a mute goes with the number: not to the colour, and not to another one with the same name', () => {
  const { people, change, say, shown } = room()
  change({ seats: [seat('Ann', 4), seat('Guest', 5), seat('Guest', 6), null] })
  people.mute(people.at(1)!, true)
  // They swap their colours, and the loud one goes on to those who watch
  change({ seats: [seat('Ann', 4), seat('Guest', 6), seat('Guest', 5), null] })
  say(1, 'friend')
  say(2, 'loud')
  change({
    seats: [seat('Ann', 4), seat('Guest', 6), null, null],
    watchers: [{ who: 5, name: 'Guest' }],
  })
  say(5, 'loud')
  // Another name does not help him
  change({ watchers: [{ who: 5, name: 'Ann' }] })
  say(5, 'loud')
  say(0, 'hi')
  assert.deepEqual(shown(), ['Guest: friend', 'Ann: hi'])
})

test('a new one is never muted, and who comes back with another number is known by his name', () => {
  const { people, change } = room()
  const isMuted = (who: number) => people.at(who)!.muted
  const [ann, bob] = [seat('Ann', 4), seat('Bob', 5)]
  for (const name of ['Guest', 'Guest 6']) {
    change({ seats: [ann, bob, seat(name, 6), null] })
    people.mute(people.at(2)!, true)
    change({ seats: [ann, bob, null, null] })
    change({ seats: [ann, bob, seat(name, 7), null] })
    assert.ok(!isMuted(2), name)
    change({ seats: [ann, bob, null, null] })
  }
  people.mute(people.at(1)!, true)
  change({ seats: [ann, null, null, null] })
  // Another one gets his number
  change({ seats: [ann, seat('Cat', 5), null, null] })
  assert.ok(!isMuted(1))
  change({ seats: [ann, seat('Cat', 5), null, seat('Bob', 8)] })
  assert.ok(isMuted(3))
  // A second Bob is not the first one, also when that one loads the page again
  change({ seats: [ann, seat('Bob', 9), null, seat('Bob', 8)] })
  assert.deepEqual([isMuted(1), isMuted(3)], [false, true])
})

test('who is beaten and watches is still the same person, also in the next room', () => {
  const { people, change, say, shown } = room()
  const [ann, bob] = [seat('Ann', 4), seat('Bob', 5)]
  change({ seats: [ann, bob, null, null] })
  people.mute(people.at(1)!, true)
  const out = { ...bob, out: true, here: false }
  change({ seats: [ann, out, null, null], watchers: [{ who: 5, name: 'Bob' }] })
  assert.equal(people.at(5), people.at(1))
  say(5, 'loud')
  assert.deepEqual(shown(), [])
  change({ link: 'two', seats: [null, null, null, null], watchers: [] })
  change({ seats: [ann, seat('Bob', 6), null, null] })
  assert.ok(people.at(1)!.muted)
})

test('in the next room the numbers begin anew, and a mute stays with the name', () => {
  const { people, change } = room()
  change({ seats: [seat('Ann', 4), seat('Bob', 5), seat('Cat', 6), null] })
  people.mute(people.at(1)!, true)
  change({ link: 'two', seats: [null, null, null, null] })
  change({ seats: [seat('Ann', 4), seat('Bob', 6), seat('Cat', 5), null] })
  assert.deepEqual(
    [1, 2].map(who => people.at(who)!.muted),
    [true, false]
  )
})
