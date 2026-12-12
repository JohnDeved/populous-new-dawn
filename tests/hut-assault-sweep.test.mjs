import test from 'node:test'
import assert from 'node:assert/strict'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { stepHutAssault } from '../app/building-runtime.ts'
import { command, createWorld, selectUnit, tick } from '../app/model.ts'
import { buildingFootprintCells, buildingPose } from '../app/building-shapes.ts'
import { migrateCheckpoint } from '../app/game-store.ts'

test('Mission 2 clears an abandoned Hut assault on the next local four-turn sweep', () => {
  const w = createWorld(2, 'scalable')
  tick(w, 300 / 12)
  const hut = w.buildings.find(b => b.id === 3)
  const cells = buildingFootprintCells(buildingPose(hut))
  const crew = w.units.filter(u => u.team === 'blue' && u.kind === 'brave' && u.inside === null)
  const order = point => {
    crew.filter(u => u.hp > 0).forEach((u, i) => selectUnit(w, u.id, i !== 0))
    assert.ok(command(w, point))
  }
  assert.equal(crew.length, 8)
  order(hut)
  tick(w, 357 / 12)
  assert.equal(hut.damageState.buildingFlags & 16, 16)
  order({ x: -109, z: -103 })
  tick(w, 55 / 12)
  assert.equal(hut.counter, 200)
  assert.ok(cells.some(i => w.objectCells.heads[i]))
  assert.equal(hut.damageState.buildingFlags & 16, 16)
  // The responders returning to Hut 71 change the combat timeline. At the
  // former clear turn Brave 1226 is still attacking on Hut 3's footprint.
  tick(w, 3 / 12)
  assert.ok(cells.some(i => w.objectCells.heads[i] === 1226))
  tick(w, 1 / 12)
  assert.deepEqual([hut.counter, hut.damageState.buildingFlags, hut.hp], [204, 22, 170])
  tick(w, 64 / 12)
  assert.equal(hut.counter, 12)
  assert.ok(cells.some(i => w.objectCells.heads[i] === 18))
  assert.equal(hut.damageState.buildingFlags, 20)
  tick(w, 1 / 12)
  assert.ok(cells.every(i => !w.objectCells.heads[i]))
  assert.equal(hut.damageState.buildingFlags, 20)
  tick(w, 2 / 12)
  assert.ok(cells.every(i => !w.objectCells.heads[i]))
  assert.equal(hut.damageState.buildingFlags, 20)
  for (const world of [w, migrateCheckpoint(structuredClone(w))]) {
    const b = world.buildings.find(o => o.id === hut.id)
    tick(world, 1 / 12)
    assert.deepEqual([b.counter, b.damageState.buildingFlags, b.hp], [16, 4, 170])
    tick(world, 4 / 12)
    assert.equal(b.damageState.buildingFlags, 4)
  }
})

test('a shaking Hut uses the cosmetic draw before checking its footprint', () => {
  const w = createWorld(2, 'scalable')
  const hut = w.buildings.find(o => o.id === 3)
  const state = ensureBuildingDamage(hut)
  const cells = buildingFootprintCells(buildingPose(hut))
  assert.equal(cells.length, 9)
  assert.ok(cells.every(i => !w.objectCells.heads[i]))
  const start = w.randomState
  w.cosmeticRandom.randomState = 3
  state.buildingFlags = 22
  hut.counter = 3
  stepHutAssault(w, hut)
  assert.deepEqual([state.buildingFlags, w.cosmeticRandom.randomState], [22, 3])
  hut.counter = 4
  stepHutAssault(w, hut)
  assert.deepEqual([state.buildingFlags, w.cosmeticRandom.randomState], [6, 2517630980])
  const event = w.sounds.at(-1)
  assert.deepEqual([event.cue, event.x, event.z], [52, hut.x, hut.z])
  stepHutAssault(w, hut)
  assert.equal(w.sounds.at(-1), event)
  assert.equal(w.randomState, start)
})

test('an unlinked on-foot follower prevents an empty Hut sweep', () => {
  const w = createWorld(2, 'scalable')
  const hut = w.buildings.find(o => o.id === 3)
  const state = ensureBuildingDamage(hut)
  const u = w.units.find(o => o.id === 54)
  assert.equal(w.objectCells.objects.has(u.id), false)
  const origin = { x: u.x, z: u.z }
  Object.assign(u, { x: hut.x, z: hut.z })
  hut.counter = 0
  state.buildingFlags = 16
  stepHutAssault(w, hut)
  assert.equal(state.buildingFlags, 16)
  Object.assign(u, origin)
  stepHutAssault(w, hut)
  assert.equal(state.buildingFlags, 0)
})
