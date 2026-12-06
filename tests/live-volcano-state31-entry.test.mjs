import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld } from '../app/model.ts'
import { createLivePerson, disturbLiveVolcanoPerson } from '../app/live-people.ts'

test('Volcano disruption initializes the native state-31 countdown and steering on the existing Brave', () => {
  const world = createWorld(1)
  const brave = world.units.find(u => u.team === 'blue' && u.kind === 'brave')
  assert.ok(brave)
  const person = (brave.native = createLivePerson(world, brave))
  assert.equal(person.state, 10)
  const advance = seed => {
    const n = (Math.imul(seed, 0x24a1) + 0x24df) >>> 0
    return ((n >>> 13) | (n << 19)) >>> 0
  }
  // One common state-init random draw precedes the state-specific draw.
  const want = advance(advance(world.randomState))
  disturbLiveVolcanoPerson(world, brave, 1, person)
  assert.equal(brave.native, person)
  assert.equal(person.state, 31)
  assert.equal(person.previousState, 10)
  assert.equal(person.timer, 70)
  assert.equal(person.speed, 110)
  assert.equal(person.flags4 & 0x80, 0x80)
  assert.equal(person.flags2 & 0x1088, 0x1080)
  assert.equal(person.turnAngle, want & 2047)
  assert.equal(world.randomState, want)
})
