// Needs `python engine/build.py wasm`, but not the game itself.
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
  const { globals, engine } = game
  if (improved) globals.session_flags_2 |= IMPROVED
  const make = (id: number, kind: number) => {
    const address = engine.allocate(game.sizeOf('object'))
    engine.data.setUint32(globals.object_by_id + 4 * id, address, true)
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
  const at = (place: number) => engine.call('building_queue_person', school.address, place)
  const append = () => engine.call('append_building_queue', late.address, school.address)
  return { engine, globals, school, person, formation, stranger, late, at, append }
}

// The original leaves its memory here (next_in_queue in engine/buildings/queue.h), so no judge can compare it
test('a row ends where a number belongs to no object', { skip: !isBuilt() }, () => {
  const { engine, school, person, formation, at } = row(NO_NUMBER)
  assert.deepEqual([at(0), at(1), at(2)], [person.address, formation.address, 0])
  assert.equal(at(-1), formation.address)
  assert.equal(
    engine.call('building_queue_predecessor', formation.address, school.address),
    person.address
  )
  engine.call('prune_building_queue', school.address)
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
  const { at, stranger, engine, globals } = row(NO_NUMBER, false)
  // Behind the end of the table. In a game no address stands there, and the original stops
  engine.data.setUint32(globals.object_by_id + 4 * NO_NUMBER, stranger.address, true)
  assert.equal(at(2), stranger.address)
  globals.session_flags_2 |= IMPROVED
  assert.equal(at(2), 0)
})

// The original never comes to an end here, so no judge can compare it
for (const [name, link] of [
  ['to itself', 3],
  ['to the one before it', 2],
] as const)
  test(`a row that leads back ${name} comes to an end`, { skip: !isBuilt() }, () => {
    const { engine, school, person, formation, late, at, append } = row(link)
    assert.deepEqual([at(0), at(1), at(2)], [person.address, formation.address, 0])
    assert.equal(at(-1), formation.address)
    append()
    assert.deepEqual([at(2), at(3)], [late.address, 0])
    engine.call('prune_building_queue', school.address)
    assert.equal(school.queue_head, 0)
  })

test(
  'a row that leads back past others comes to an end behind all of them',
  { skip: !isBuilt() },
  () => {
    const { school, formation, stranger, at } = row(4)
    stranger.reservation_next = formation.id
    assert.deepEqual([at(1), at(2), at(3)], [formation.address, stranger.address, 0])
    stranger.reservation_next = school.queue_head
    assert.deepEqual([at(1), at(2), at(3)], [formation.address, stranger.address, 0])
  }
)
