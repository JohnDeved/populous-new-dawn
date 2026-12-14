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
  const occupants = world => cells.flatMap(cell => {
    const ids = []
    for (let id = world.objectCells.heads[cell]; id; id = world.objectCells.objects.get(id).cellNext)
      ids.push([id, world.units.find(u => u.id === id)?.team])
    return ids
  })
  tick(w, 56 / 12)
  assert.deepEqual([hut.counter, hut.damageState.buildingFlags], [4, 20])
  assert.deepEqual(occupants(w), [[1226, 'blue'], [18, 'green']])
  tick(w, 3 / 12)
  assert.deepEqual([hut.counter, hut.damageState.buildingFlags], [7, 20])
  for (const world of [w, migrateCheckpoint(structuredClone(w))]) {
    const b = world.buildings.find(o => o.id === hut.id)
    tick(world, 1 / 12)
    assert.deepEqual(occupants(world), [[18, 'green']])
    assert.deepEqual([b.counter, b.damageState.buildingFlags, b.hp], [8, 4, 170])
    tick(world, 4 / 12)
    assert.deepEqual(occupants(world), [[18, 'green']])
    assert.deepEqual([b.counter, b.damageState.buildingFlags], [12, 4])
    tick(world, 1 / 12)
    assert.deepEqual(occupants(world), [])
    assert.equal(b.damageState.buildingFlags, 4)
    tick(world, 2 / 12)
    assert.deepEqual(occupants(world), [])
    assert.equal(b.damageState.buildingFlags, 4)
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

test('ignore only a confirmed same-owner person and traverse the entire nine-cell footprint', () => {
  const base = createWorld(2, 'scalable'), hut = base.buildings.find(o => o.id === 3)
  const cells = buildingFootprintCells(buildingPose(hut))
  const state = ensureBuildingDamage(hut)
  const linked = (id, tribe, previous, next) => ({
    id, class: 1, tribe, cellPrevious: previous, cellNext: next,
  })
  const run = (name, chain, units, heads = [[cells[0], 91]], mode = 'scalable', expected = 20) => {
    const w = { capacityPolicy: { version: 1, mode }, objectCells: {
      heads: new Float64Array(16384), objects: new Map(chain.map(o => [o.id, o])),
    }, units }
    for (const [cell, id] of heads) w.objectCells.heads[cell] = id
    hut.counter = 200
    state.buildingFlags = 20
    stepHutAssault(w, hut)
    assert.equal(state.buildingFlags, expected, name)
  }
  const friend = linked(91, 3, 0, 0)
  const blue = linked(92, 0, 91, 0)
  const unit = (p, team) => ({ id: p.id, team, hp: 50, inside: null, native: p })
  run('friendly only', [friend], [unit(friend, 'green')], undefined, 'scalable', 4)
  run('classic unchanged', [friend], [unit(friend, 'green')], undefined, 'classic')
  run('same ID is not object identity', [friend], [unit({ ...friend }, 'green')])
  run('state tribe disagrees with unit', [friend], [unit(friend, 'blue')])
  const noActor = { ...friend, class: 5 }
  run('non-person with coincident handle', [noActor], [unit(noActor, 'green')])
  const wrongTribe = { ...friend, tribe: 0 }
  run('unit tribe disagrees with motion', [wrongTribe], [unit(wrongTribe, 'green')])
  const head = { ...friend, cellNext: 92 }
  run('hostile behind friendly', [head, blue], [unit(head, 'green'), unit(blue, 'blue')])
  run('missing tail cannot be skipped', [head], [unit(head, 'green')])
  const loop = { ...friend, cellNext: 91 }
  run('cyclic chain fails closed', [loop], [unit(loop, 'green')])
  run('unknown in ninth cell', [friend], [unit(friend, 'green')], [[cells[0], 91], [cells[8], 92]])
})
