// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from './built.ts'
import { Game } from './game.ts'

/** `object.class` */
const [PERSON, BUILDING, SHOT] = [1, 2, 10]
/** Bit of `flags3`: waits in the row before a building. */
const WAITS = 0x20

// The original leaves its memory here (raw/buildings/waiting.h), so no judge can compare it
test('nobody waits behind what has taken the record of a dead person', { skip: !isBuilt() }, () => {
  const game = new Game(readProgram())
  const { globals, rules } = game
  const make = (id: number, kind: number) => {
    const address = rules.allocate(game.sizeOf('object'))
    rules.data.setUint32(globals.object_by_id + 4 * id, address, true)
    const one = game.view('person', address)
    one.id = id
    one.class = kind
    return one
  }
  const [school, person, shot, stranger] = [
    make(1, BUILDING),
    make(2, PERSON),
    make(3, SHOT),
    make(4, SHOT),
  ]
  const building = game.view('building', school.address)
  building.queue_head = person.id
  person.reservation_next = shot.id
  // Something of its own that lies where people have the number of the next one
  shot.reservation_next = stranger.id
  stranger.flags3 = WAITS

  const at = (place: number) => rules.call('building_queue_person', school.address, place)
  assert.equal(at(0), person.address)
  assert.equal(at(1), shot.address)
  assert.equal(at(2), 0)
  assert.equal(at(-1), shot.address)

  rules.call('prune_building_queue', school.address)
  assert.equal(building.queue_head, 0)
  assert.equal(shot.reservation_next, stranger.id, 'the shot keeps what is its own')
  assert.equal(stranger.flags3, WAITS)
})
