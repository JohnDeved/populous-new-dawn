import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, command, createWorld, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { buildingGradeVertices, buildingPose, buildingShapeCells } from '../app/building-shapes.ts'
import { cleanupDefeatedTribe } from '../app/campaign-runtime.ts'
import { stepDamagedBuilding } from '../app/building-runtime.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

const lock = 0x04000000
const indices = b => buildingGradeVertices(buildingPose(b)).map(v => v.index)
const locked = (w, i) => w.land.cliffs[i] === 127 && !!(w.land.flags[i] & lock)
function advance(w, turn) {
  while (w.turn < turn) tick(w, 1 / 12)
}

test('Mission 5 defeat locks each original foundation only on terminal damage', () => {
  const w = createWorld(5)
  advance(w, 294)
  const buildings = w.buildings.filter(b => b.team === 'blue')
  const vertices = buildings.map(indices)
  assert.deepEqual(
    buildings.map(b => b.id),
    [61, 62, 63, 96]
  )
  assert.deepEqual(
    vertices.map(row => row.length),
    [20, 16, 4, 4]
  )
  assert.deepEqual(vertices[0].slice(0, 4), [16087, 16088, 16089, 16090])
  assert.deepEqual(vertices[0].slice(-4), [215, 216, 217, 218])
  w.selected = w.units
    .filter(u => u.team === 'blue' && u.hp > 0 && u.inside === null)
    .map(u => u.id)
  assert.deepEqual(w.selected, [111, 112, 113, 114, 115])
  assert.ok(
    command(
      w,
      w.buildings.find(b => b.id === 83)
    )
  )
  while (w.turn < 1600) {
    tick(w, 1 / 12)
    for (const [k, b] of buildings.entries()) {
      if (b.hp > 0) assert.ok(vertices[k].every(i => !locked(w, i)))
      else assert.ok(vertices[k].every(i => locked(w, i)))
    }
  }
  assert.equal(w.status, 'lost')
  for (const [k, b] of buildings.entries()) {
    assert.equal(b.damageState.plan.remaining, 0)
    assert.ok(!w.buildings.includes(b))
    assert.ok(
      vertices[k].every(i => locked(w, i)),
      'collapsed building ' + b.id
    )
  }
})

test('one point keeps a Hut unlocked, terminal damage locks the grade mask across Load', async () => {
  for (const remaining of [101, 100]) {
    const store = createGameStore({ write: async () => true })
    store.startMission(1)
    const w = store.getWorld()
    advance(w, 72)
    const b = w.buildings.find(b => b.id === 36)
    const state = ensureBuildingDamage(b)
    state.plan.remaining = remaining
    state.damage = rules.buildingDamageThreshold[state.model] + 1
    const grade = indices(b)
    const cells = buildingShapeCells(buildingPose(b)).map(c => c.index)
    assert.equal(grade.length, 16)
    const cliffs = w.land.cliffs.slice()
    const flags = w.land.flags.map(value => value & lock)
    if (remaining === 100)
      for (const i of grade) {
        cliffs[i] = 127
        flags[i] |= lock
      }
    tick(w, 1 / 12)
    assert.equal(state.plan.remaining, remaining - 100)
    assert.equal(w.buildings.includes(b), remaining === 101)
    const check = world => {
      for (const i of cells) {
        assert.equal(world.land.cliffs[i], cliffs[i], 'cliff at ' + i)
        assert.equal(world.land.flags[i] & lock, flags[i], 'lock at ' + i)
      }
    }
    check(w)
    assert.ok(await store.saveCheckpoint())
    assert.ok(store.loadCheckpoint())
    check(store.getWorld())
    tick(store.getWorld(), 1 / 12)
    check(store.getWorld())
  }
})

test('an unallocated site cannot lock cliffs, an incomplete building can', () => {
  for (const plan of [true, false]) {
    const w = createWorld(1)
    advance(w, 72)
    const b = addBuilding(w, 'blue', 'hut', { x: 18, z: 28 }, false, { plan })
    assert.equal(!!b.preparation, plan)
    if (!plan) b.progress = 1 / 3
    const grade = indices(b)
    assert.equal(grade.length, 16)
    const original = grade.map(i => [w.land.cliffs[i], w.land.flags[i] & lock])
    assert.ok(original.every(([, flag]) => !flag))
    cleanupDefeatedTribe(w, 0)
    // Supply threshold damage to avoid depending on the low bits of the allocated id.
    const state = ensureBuildingDamage(b)
    state.damage = rules.buildingDamageThreshold[state.model] + 1
    stepDamagedBuilding(w, b)
    if (plan) {
      assert.deepEqual(
        grade.map(i => [w.land.cliffs[i], w.land.flags[i] & lock]),
        original
      )
    } else {
      assert.equal(state.plan.remaining, 0)
      assert.equal(b.hp, 0)
      assert.ok(grade.every(i => locked(w, i)))
    }
  }
})
