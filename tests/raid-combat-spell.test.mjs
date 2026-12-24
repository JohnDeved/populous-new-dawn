import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore, migrateCheckpoint } from '../app/game-store.ts'
import { missionData } from '../app/mission-data.ts'
import { addUnit, tick } from '../app/model.ts'
import { nativeCellPoint } from '../app/world-coordinates.ts'

const raid = w => w.campaignAIs[2].tasks.find(t => t.flags & 1 && t.type === 20)
const bolts = w => w.projectiles.filter(p => p.spell === 'lightning')

function advance(w, turn) {
  for (let t = w.turn; t < turn; t++) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
}

test('Mission 7 keeps Lightning until combat and spends it once on a new crowd after Load', async () => {
  let saved
  const io = {
    write: async (_, value) => {
      saved = structuredClone(value)
      return true
    },
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
  }
  const store = createGameStore(io)
  store.startMission(7)
  const w = store.getWorld()
  const shaman = w.units.find(u => u.team === 'yellow' && u.kind === 'shaman')
  const point = nativeCellPoint(missionData(7).level.markers[4])
  // Supply trained followers, a marker incursion, mana and the opening clock.
  // The actual script recruits, stages and sends the raid into combat.
  for (let i = 0; i < 8; i++) {
    addUnit(w, 'yellow', 'warrior', shaman)
    addUnit(w, 'yellow', 'preacher', shaman)
  }
  for (let i = 0; i < 6; i++) addUnit(w, 'blue', 'brave', point)
  w.turn = 922
  w.manaTribes[2].mana = 1000000
  advance(w, 1189)
  assert.equal(raid(w).phase, 6)
  assert.equal(raid(w).spellMarker, -1)
  advance(w, 1298)
  const task = raid(w)
  assert.equal(task.phase, 16)
  assert.equal(task.attackVisits, 127)
  assert.ok(task.members.includes(shaman.id))
  assert.equal(w.objectCells.objects.get(shaman.id).computerAssignment, 1)
  assert.deepEqual(task.spells, [3, 0, 0])
  assert.equal(w.spellCasts[2][3], 0)

  // The first group dispersed. Supply a fresh target before the fourth visit.
  const dispersed = migrateCheckpoint(structuredClone(w))
  for (let i = 0; i < 6; i++) addUnit(w, 'blue', 'brave', point)
  assert.ok(await store.saveCheckpoint(false))
  const restored = createGameStore(io)
  assert.ok(await restored.restoreCheckpoint())
  assert.ok(restored.loadCheckpoint())

  advance(dispersed, 1299)
  assert.equal(raid(dispersed).attackVisits, 128)
  assert.equal(dispersed.spellCasts[2][3], 0)
  assert.deepEqual(raid(dispersed).spells, [3, 0, 0])
  const mana = w.manaTribes[2].mana
  for (const world of [w, restored.getWorld()]) {
    assert.equal(world.turn, 1298)
    advance(world, 1299)
    assert.equal(raid(world).attackVisits, 128)
    assert.equal(world.spellCasts[2][3], 1)
    assert.deepEqual(raid(world).spells, [0, 0, 0])
    assert.equal(mana - world.manaTribes[2].mana, 80000)
    assert.deepEqual(
      bolts(world).map(p => [p.caster, p.phase]),
      [[shaman.id, 'windup']]
    )
    advance(world, 1325)
    assert.equal(world.spellCasts[2][3], 1)
  }
})
