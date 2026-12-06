import assert from 'node:assert/strict'
import test from 'node:test'
import { createStartedWorld } from './level-start-fixture.mjs'
import { changeLivePersonState } from '../app/live-people.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

test('a live Brave clears both work words only when the destination state lacks flag 0x10', () => {
  for (const [next, expected] of [[41, [0, 0]], [14, [0x42a5, 0xab23]]]) {
    const world = createStartedWorld(1)
    const brave = world.units.find(unit =>
      unit.team === 'blue' && unit.kind === 'brave' && unit.native && unit.native.state !== 24
    )
    assert.ok(brave)
    const person = brave.native
    person.workFlags = 0x42a5
    person.workTarget = 0xab23
    assert.equal(Boolean(rules.personStateFlags[next] & 16), next === 14)
    changeLivePersonState(world, brave, next, person)
    assert.equal(person.state, next)
    assert.deepEqual([person.workFlags, person.workTarget], expected)
  }
})
