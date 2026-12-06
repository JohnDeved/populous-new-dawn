import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, tick } from '../app/model.ts'

const incoming = 123456

function outcomeBoundary(arm) {
  const world = createWorld(12, 'scalable')
  for (let turn = 0; turn < 31; turn++) tick(world, 1 / 12)
  const tribe = world.manaTribes[1]
  assert.equal(tribe.defeatTimer, 0)
  assert.equal(tribe.active, true)
  if (arm === 'defeated') world.units = world.units.filter(unit => unit.team !== 'red')
  if (arm === 'inactive') tribe.active = false
  tribe.available = incoming
  tribe.mana = 0
  tick(world, 1 / 12)
  assert.equal(world.turn, 32)
  return [tribe.active, tribe.defeatTimer, tribe.available, tribe.mana]
}

test('Mission 12 defeat starts before distribution and preserves incoming mana', () => {
  // Select an empty Red roster, but let the real outcome tick start the timer.
  assert.deepEqual(outcomeBoundary('defeated'), [true, 1, incoming, 0])
})

test('living and inactive Mission 12 tribes retain their generation and distribution rules', () => {
  // The living Red roster produces another 27 in this same turn. Even the
  // inactive control keeps generation unchanged, while distribution is skipped.
  assert.deepEqual(outcomeBoundary('living'), [true, 0, 0, incoming + 27])
  assert.deepEqual(outcomeBoundary('inactive'), [false, 0, incoming + 27, 0])
})
