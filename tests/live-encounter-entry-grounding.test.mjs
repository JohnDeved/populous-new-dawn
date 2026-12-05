import assert from 'node:assert/strict'
import test from 'node:test'
import { addUnit, createWorld, joinBattle } from '../app/model.ts'
import { terrainPointHeight } from '../app/native-terrain.ts'
import { createLivePerson, enterLiveCombat } from '../app/live-people.ts'

function prepare(world, team, kind, x, z) {
  const unit = addUnit(world, team, kind, { x, z })
  const person = (unit.native = createLivePerson(world, unit))
  person.h = 3276
  person.flags4 |= 0x400
  person.flags2 &= ~0x40200200
  person.substate = 7
  return { unit, person }
}

test('ordinary model-9 encounter grounds the two participants and unmasks the participating spy', () => {
  const world = createWorld(1)
  const blue = prepare(world, 'blue', 'brave', 0, 0)
  const red = prepare(world, 'red', 'spy', 2, 0)
  const control = prepare(world, 'red', 'spy', 0, 2)
  red.person.disguise = 2 << 6
  control.person.disguise = 2 << 6
  joinBattle(world, blue.unit, red.unit)
  assert.deepEqual(world.fights.at(-1).encounter, [blue.unit.id, red.unit.id])
  for (const { unit } of [blue, red]) {
    const motion = unit.fight.motion
    assert.equal(motion.h, terrainPointHeight(world.land, motion))
    assert.notEqual(motion.h, 3276)
    assert.equal(motion.flags4 & 0x400, 0)
    assert.equal(motion.flags2 & 0x200200, 0x200200)
  }
  assert.equal(red.unit.fight.motion.disguise, red.person.tribe << 6)
  assert.equal(control.unit.fight, null)
  assert.equal(control.person.h, 3276)
  assert.equal(control.person.flags4 & 0x400, 0x400)
  assert.equal(control.person.disguise, 2 << 6)
})

test('state-29 entry resets the initial substate before encounter progression', () => {
  const world = createWorld(1)
  const { unit, person } = prepare(world, 'blue', 'brave', 0, 0)
  assert.equal(enterLiveCombat(world, unit, 29, person), person)
  assert.equal(person.state, 29)
  assert.equal(person.substate, 0)
  assert.equal(person.flags2 & 0x40200200, 0x40200200)
})
