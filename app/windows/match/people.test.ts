// Lines and who is muted stay with a player when he changes his seat or his name.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { RoomSeat, Talk, Watcher } from '../../parts.ts'
import { createPeople } from './people.ts'

const seat = (name: string): RoomSeat => ({
  name,
  ready: false,
  out: false,
  here: true,
  team: 0,
})

function room() {
  let tell: () => void
  const made = {
    seats: [null, null, null, null] as (RoomSeat | null)[],
    watchers: [] as Watcher[],
    talk: [] as Talk[],
    on(change: () => void) {
      tell = change
      return () => {}
    },
  }
  const people = createPeople(made)
  const change = (what: Partial<Pick<typeof made, 'seats' | 'watchers' | 'talk'>>) => {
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
