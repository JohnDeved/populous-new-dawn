// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from './built.ts'
import { Game } from './game.ts'
import { IMPROVED } from './situation.ts'

/** `object.class` */
const [PERSON, BUILDING, HELPER] = [1, 2, 10]
/** No object has such a number. A marching formation had it where people keep the next one. */
const NO_NUMBER = 2574

/** A person waits before a school, and behind him something that has the record of a dead person. */
function row(link: number, improved = true) {
  const game = new Game(readProgram())
  const { globals, rules } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  const make = (id: number, kind: number) => {
    const address = rules.allocate(game.sizeOf('object'))
    rules.data.setUint32(globals.object_by_id + 4 * id, address, true)
    const one = game.view('person', address)
    one.id = id
    one.class = kind
    return one
  }
  const school = game.view('building', make(1, BUILDING).address)
  const [person, formation, stranger, late] = [
    make(2, PERSON),
    make(3, HELPER),
    make(4, HELPER),
    make(5, PERSON),
  ]
  school.queue_head = person.id
  person.reservation_next = formation.id
  formation.reservation_next = link
  const at = (place: number) => rules.call('building_queue_person', school.address, place)
  const append = () => rules.call('append_building_queue', late.address, school.address)
  return { rules, globals, school, person, formation, stranger, late, at, append }
}

// The original leaves its memory here (next_in_queue in original/buildings/queue.h), so no judge can compare it
test('a row ends where a number belongs to no object', { skip: !isBuilt() }, () => {
  const { rules, school, person, formation, at } = row(NO_NUMBER)
  assert.deepEqual([at(0), at(1), at(2)], [person.address, formation.address, 0])
  assert.equal(at(-1), formation.address)
  assert.equal(
    rules.call('building_queue_predecessor', formation.address, school.address),
    person.address
  )
  rules.call('prune_building_queue', school.address)
  assert.equal(school.queue_head, 0)
})

test('who comes behind such a number still gets a place in the row', { skip: !isBuilt() }, () => {
  const { late, at, append } = row(NO_NUMBER)
  append()
  assert.equal(at(-1), late.address)
})

test('all other numbers are followed as in the original', { skip: !isBuilt() }, () => {
  const other = row(4)
  assert.equal(other.at(2), other.stranger.address)
  const none = row(0)
  none.append()
  assert.equal(none.formation.reservation_next, none.late.id)
  assert.equal(none.at(2), none.late.address)
})

test('without improved gameplay such a number is looked up too', { skip: !isBuilt() }, () => {
  const { at, stranger, rules, globals } = row(NO_NUMBER, false)
  // Behind the end of the table. In a game no address stands there, and the original stops
  rules.data.setUint32(globals.object_by_id + 4 * NO_NUMBER, stranger.address, true)
  assert.equal(at(2), stranger.address)
  globals.session_flags_2 |= IMPROVED
  assert.equal(at(2), 0)
})
