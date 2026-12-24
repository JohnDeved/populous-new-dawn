import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, addUnit, tick } from '../app/model.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { nativeCellPoint } from '../app/world-coordinates.ts'
import { missionData } from '../app/mission-data.ts'

function fixture() {
  const w = createWorld(7),
    home = w.units.find(u => u.team === 'yellow' && u.kind === 'shaman')
  // Supplied trained army, incursion and mana. Not natural training/economy proof.
  for (let i = 0; i < 8; i++) {
    addUnit(w, 'yellow', 'warrior', home)
    addUnit(w, 'yellow', 'preacher', home)
  }
  const point = nativeCellPoint(missionData(7).level.markers[4])
  const ids = []
  for (let i = 0; i < 6; i++) {
    addUnit(w, 'blue', 'brave', point)
    ids.push(w.units.at(-1).id)
  }
  w.turn = 922
  w.manaTribes[2].mana = 1000000
  return { w, ids, shaman: home.id }
}
const raids = w => w.ai.tasks.filter(t => t.flags & 1 && t.type === 20)
const lightning = w => w.projectiles.filter(p => p.spell === 'lightning')

test('M7 keeps the authored Lightning queued without a phase-6 spell marker', () => {
  const { w, ids, shaman } = fixture()
  while (w.turn < 1189) tick(w, 1 / 12)
  const [task] = raids(w)
  assert.equal(task.phase, 6)
  assert.equal(task.spellMarker, -1)
  assert.ok(task.members.includes(shaman))
  assert.deepEqual(task.spells, [3, 0, 0])
  assert.equal(w.spellCasts[2][3], 0)
  const before = task.attackVisits
  const mana = w.manaTribes[2].mana
  assert.ok(mana >= 80000)
  const restored = migrateCheckpoint(structuredClone(w))
  const unfunded = migrateCheckpoint(structuredClone(w))
  unfunded.manaTribes[2].mana = 0
  for (let i = 0; i < 24; i++) {
    tick(w, 1 / 12)
    tick(restored, 1 / 12)
    tick(unfunded, 1 / 12)
    assert.deepEqual(restored, w)
    for (const world of [w, unfunded]) {
      const [raid] = raids(world)
      assert.equal(raid.spellMarker, -1)
      assert.equal(raid.attackVisits, task.attackVisits)
      assert.equal(world.spellCasts[2][3], 0)
      assert.equal(lightning(world).length, 0)
      assert.deepEqual(raid.spells, [3, 0, 0])
      assert.ok(ids.every(id => world.units.find(u => u.id === id)?.hp === 50))
    }
    if (i === 0) {
      assert.equal(task.attackVisits, before + 1)
      assert.equal(w.manaTribes[2].mana, mana)
      assert.ok(unfunded.manaTribes[2].mana < 80000)
    }
  }
})

test('supplied spell marker 0 permits one paid Lightning, flight, impact and windup replay', () => {
  const { w, ids, shaman } = fixture()
  // The one-time M7 opening (#1111) draws once before the raid. Repeating it
  // inside the script used to alter movement and delay this cast to turn 1200.
  assert.equal(w.messages.nextSerial, 1)
  assert.equal(w.randomState, 1275068418)
  const hp = world => ids.map(id => world.units.find(unit => unit.id === id)?.hp)
  const healthy = ids.map(() => 50)
  const impact = world =>
    world.effects.some(effect => effect.kind === 'lightning' && effect.lightning?.tribe === 2)

  while (w.turn < 1189) tick(w, 1 / 12)
  assert.equal(w.messages.nextSerial, 1)
  assert.equal(w.spellCasts[2][3], 0)
  assert.equal(raids(w)[0].phase, 6)
  assert.deepEqual(raids(w)[0].spells, [3, 0, 0])
  assert.deepEqual(hp(w), healthy)
  // Counterfactual controls at the same decision. The authored task has
  // marker ff and the next visit is 107. A paid cast needs both changes.
  const [task] = raids(w)
  assert.equal(task.spellMarker, -1)
  assert.equal(task.attackVisits, 106)
  const noMarker = migrateCheckpoint(structuredClone(w))
  raids(noMarker)[0].attackVisits = 107
  task.spellMarker = 0
  const offCadence = migrateCheckpoint(structuredClone(w))
  task.attackVisits = 107
  const unfunded = migrateCheckpoint(structuredClone(w))
  unfunded.manaTribes[2].mana = 0
  const mana = w.manaTribes[2].mana
  tick(w, 1 / 12)
  tick(unfunded, 1 / 12)
  for (const control of [noMarker, offCadence]) {
    tick(control, 1 / 12)
    assert.equal(control.spellCasts[2][3], 0)
    assert.equal(control.manaTribes[2].mana, mana)
    assert.deepEqual(raids(control)[0].spells, [3, 0, 0])
    assert.deepEqual(hp(control), healthy)
  }
  assert.equal(raids(noMarker)[0].attackVisits, 108)
  assert.equal(raids(offCadence)[0].attackVisits, 107)
  assert.equal(task.attackVisits, 108)
  assert.equal(w.turn, 1190)
  assert.equal(w.spellCasts[2][3], 1)
  assert.deepEqual(raids(w)[0].spells, [0, 0, 0])
  assert.equal(lightning(w).length, 1)
  assert.equal(lightning(w)[0].caster, shaman)
  assert.equal(lightning(w)[0].phase, 'windup')
  assert.equal(mana - w.manaTribes[2].mana, 80000)
  assert.equal(unfunded.spellCasts[2][3], 0)
  assert.deepEqual(raids(unfunded)[0].spells, [3, 0, 0])
  const replay = migrateCheckpoint(structuredClone(w))
  for (let i = 0; i < 24; i++) {
    tick(w, 1 / 12)
    tick(replay, 1 / 12)
    tick(unfunded, 1 / 12)
    assert.deepEqual(replay, w)
    assert.equal(w.spellCasts[2][3], 1)
    assert.equal(unfunded.spellCasts[2][3], 0)
    assert.equal(lightning(unfunded).length, 0)
    if (w.turn < 1199) {
      assert.deepEqual(
        lightning(w).map(p => p.phase),
        [w.turn < 1195 ? 'windup' : 'flying']
      )
      assert.equal(impact(w), false)
    }
    if (w.turn === 1199) {
      assert.equal(lightning(w).length, 0)
      assert.equal(impact(w), true)
      assert.deepEqual(hp(w), healthy)
    }
    if (w.turn === 1200) {
      assert.deepEqual(
        hp(w),
        ids.map(() => 0)
      )
      assert.deepEqual(hp(unfunded), healthy)
    }
  }
  assert.equal(w.turn, 1214)
})
