import assert from 'node:assert/strict'
import test from 'node:test'
import {createWorld, tick} from '../app/model.ts'

// Bounded 0042c150 mapping: the native initializer writes identity bytes
// into the canonical tribe slots. The port uses fixed mana/ownership slots;
// native byte layout and initialization ordering are not under test.
const missions = [
  [1, [0, 1]],
  [2, [0, 3]],
  [12, [0, 1, 2, 3]],
  [15, [0, 2]],
  [21, [0, 1]],
]

function assertSlots(world, activeIds) {
  assert.deepEqual(
    world.manaTribes.map(({id, spellOwner, active}) => [id, spellOwner, active]),
    [0, 1, 2, 3].map(id => [id, id, activeIds.includes(id)]),
  )
}

for (const [mission, activeIds] of missions) {
  test(`Mission ${mission} retains canonical tribe identities and inactive slots through its first tick`, () => {
    const world = createWorld(mission)
    assert.equal(world.turn, 0)
    assertSlots(world, activeIds)
    assert.equal(world.status, 'playing')
    tick(world, 1 / 12)
    assert.equal(world.turn, 1)
    assertSlots(world, activeIds)
  })
}
