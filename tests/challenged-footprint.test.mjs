import assert from 'node:assert/strict'
import test from 'node:test'
import { buildingFootprintCells, buildingPose } from '../app/building-shapes.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { liveBuildingAttackTarget } from '../app/live-building-combat.ts'
import { liveCommandContext } from '../app/live-command.ts'
import {
  addUnit,
  browserPosition,
  command,
  createWorld,
  placeBuilding,
  selectUnit,
  tick,
} from '../app/model.ts'
import { createLivePerson, syncLivePersonCells } from '../app/live-people.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

test('Mission 10 Brave responds to the Preacher on the second Guard Tower plan', () => {
  const w = createWorld(10, 'scalable')
  tick(w, 100 / 12)
  const point = { x: -5, z: 17 }
  assert.ok(placeBuilding(w, 'tower', { x: 9, z: 15 }))
  assert.ok(placeBuilding(w, 'tower', point))
  tick(w, 2 / 12)
  const plan = w.buildings.find(b => b.id === 1022)
  assert.equal(w.objectCells.heads[14721], 5)
  const preacher = w.objectCells.objects.get(5)
  assert.deepEqual([preacher.tribe, preacher.model, preacher.vehicle], [3, 4, 0])
  selectUnit(w, 121, false)
  assert.deepEqual(w.selected, [121])
  assert.equal(liveCommandContext(w, plan).model, 19)
  const ground = liveCommandContext(w, point)
  assert.equal(ground.building, plan)
  assert.equal(ground.model, 19)
  assert.ok(command(w, point))
  for (const world of [w, migrateCheckpoint(structuredClone(w))]) {
    tick(world, 20 / 12)
    const brave = world.units.find(u => u.id === 121)
    const order = currentPersonOrder(world.buildingOrders, brave.native)
    assert.deepEqual([order.model, order.a, order.b], [19, 0xe703, 0])
    assert.equal(liveBuildingAttackTarget(world, brave.native), undefined)
    const tower = world.buildings.find(b => b.id === 1022)
    assert.equal(tower.hp, 260)
    assert.ok(!tower.builders.includes(brave.id))
  }
})

test('Mission 5 checks hostile occupants on other tiles of a Hut plan', () => {
  const w = createWorld(5, 'scalable')
  tick(w, 100 / 12)
  for (const [x, z] of [
    [-92, 16],
    [-78, 20],
    [-84, 32],
  ])
    assert.ok(placeBuilding(w, 'tower', { x, z }))
  const point = { x: -91, z: 35 }
  assert.ok(placeBuilding(w, 'hut', point))
  tick(w, 2 / 12)
  selectUnit(w, 112, false)
  const plan = w.buildings.find(b => b.id === 1020)
  assert.ok(buildingFootprintCells(buildingPose(plan)).includes(13527))
  assert.equal(w.objectCells.heads[13527], 64)
  assert.equal(liveCommandContext(w, point).building, plan)
  assert.equal(liveCommandContext(w, point).model, 19)
  w.outcome.alliances[0] |= 1 << 1
  assert.equal(liveCommandContext(w, point).model, 3)
})

test('completed friendly Hut allows entry unless a visible on-foot enemy challenges it', () => {
  const w = createWorld(1, 'scalable')
  tick(w, 100 / 12)
  const hut = w.buildings.find(b => b.id === 36)
  const brave = w.units.find(u => u.kind === 'brave' && u.team === 'blue' && u.inside === null)
  selectUnit(w, brave.id, false)
  const context = () => liveCommandContext(w, hut).model
  assert.equal(context(), 8)
  const cell = buildingFootprintCells(buildingPose(hut)).at(-1)
  const spy = addUnit(
    w,
    'red',
    'spy',
    browserPosition({ x: (cell & 127) * 512 + 256, y: (cell >> 7) * 512 + 256 })
  )
  spy.native = createLivePerson(w, spy)
  syncLivePersonCells(w)
  const p = spy.native
  p.disguise = 0
  assert.equal(context(), 8)
  p.disguise = 1
  assert.equal(context(), 19)
  for (const [field, mask] of [
    ['vehicle', 1],
    ['flags2', 0x10000],
    ['flags4', 0x1000],
  ]) {
    const saved = p[field]
    p[field] |= mask
    assert.equal(context(), 8)
    p[field] = saved
  }
  assert.ok(command(w, hut))
  assert.equal(currentPersonOrder(w.buildingOrders, brave.native).model, 19)
  assert.equal(liveBuildingAttackTarget(w, brave.native), undefined)
})
