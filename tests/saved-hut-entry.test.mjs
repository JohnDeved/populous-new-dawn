import assert from 'node:assert/strict'
import test from 'node:test'
import { command, setSelection, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { orderEffects, stepLiveOrderQueue } from '../app/live-movement.ts'
import { allocatePersonOrder, attachPersonOrder, currentPersonOrder } from '../app/person-orders.ts'
import { createStartedWorld } from './level-start-fixture.mjs'

const advanceTo = (w, turn) => {
  for (let n = 0; w.turn < turn && n < turn; n++) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
}

test('Mission 2 guard response remembers the Hut and reissues entry across a checkpoint', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(2)
  const w = store.getWorld()
  advanceTo(w, 294)
  const target = w.buildings.find(b => b.id === 2)
  const braves = w.units.filter(u => u.team === 'blue' && u.kind === 'brave' && !u.inside)
  setSelection(
    w,
    braves.map(u => u.id)
  )
  assert.ok(command(w, { x: target.x, z: target.z, id: target.id }))
  advanceTo(w, 446)
  const defender = world => world.units.find(u => u.id === 2158)
  const p = defender(w).native
  assert.equal(p.model, 2)
  assert.equal(p.orderLocation, 33391)
  assert.equal(currentPersonOrder(w.buildingOrders, p).model, 19)
  assert.ok(p.immediateCommand)
  assert.ok(await store.saveCheckpoint())
  assert.ok(store.loadCheckpoint())
  const loaded = store.getWorld()
  assert.notEqual(w, loaded)
  for (const world of [w, loaded]) {
    const brave = defender(world)
    advanceTo(world, 669)
    const returning = brave.entry.person
    const order = currentPersonOrder(world.buildingOrders, returning)
    assert.equal(returning.orderLocation, 0)
    assert.equal(returning.flags3 & 0x2000000, 0)
    assert.equal(returning.commandCursor, 0)
    assert.equal(returning.immediateCommand, 0)
    assert.equal(returning.commands.filter(Boolean).length, 1)
    assert.deepEqual([order.model, order.flags, order.a, order.references], [8, 32, 71, 1])
    advanceTo(world, 720)
    assert.equal(brave.inside, 71)
    assert.ok(world.buildings.find(b => b.id === 71).admission.occupants.includes(brave.id))
    assert.equal(order.references, 0)
    advanceTo(world, 1900)
    assert.equal(brave.inside, 71)
    assert.equal(returning.orderLocation, 0)
  }
  assert.equal(w.randomState, loaded.randomState)
  assert.deepEqual(w.buildingOrders, loaded.buildingOrders)
})

// Supply the terminating command and saved cell to exercise the other leaves
// independently of the natural guard response above.
function control(target) {
  const w = createStartedWorld(2, 'classic')
  const u = w.units.find(u => u.id === 5)
  const p = u.native
  const pool = w.buildingOrders
  const id = allocatePersonOrder(pool)
  Object.assign(pool.records[id], { model: 14, a: 0, b: 0 })
  attachPersonOrder(pool, p, id, -1, orderEffects(w))
  p.commandStatus = 14
  p.orderLocation = target
  p.counter |= 1
  const finish = () => stepLiveOrderQueue(w, u, p, {})
  return { w, p, pool, finish }
}

test('saved friendly Hut resolves the footprint even when the actor is elsewhere', () => {
  const { p, pool, finish } = control(36953)
  finish()
  assert.equal(p.orderLocation, 0)
  const order = currentPersonOrder(pool, p)
  assert.deepEqual([order.model, order.flags, order.a, order.references], [8, 32, 2, 1])
})

test('no saved cell or an enemy Hut cannot create a return order', () => {
  for (const location of [0, 26273]) {
    const { p, pool, finish } = control(location)
    const active = pool.active
    finish()
    assert.equal(p.orderLocation, 0)
    assert.equal(currentPersonOrder(pool, p), undefined)
    assert.equal(pool.active, active - 1)
  }
})

test('a full shared pool consumes the saved Hut without overwriting an order', () => {
  const { p, pool, finish } = control(36953)
  for (const order of pool.records.slice(1)) order.references = 1
  pool.active = 799
  pool.records[p.immediateCommand].references = 2
  finish()
  assert.equal(p.orderLocation, 0)
  assert.equal(currentPersonOrder(pool, p), undefined)
  assert.equal(pool.active, 799)
  assert.ok(pool.records.slice(1).every(o => o.references === 1))
})

test('an existing follower order takes precedence over a saved Hut', () => {
  const { p, pool, w, finish } = control(36953)
  const next = allocatePersonOrder(pool)
  Object.assign(pool.records[next], { model: 3, a: p.x, b: p.y })
  attachPersonOrder(pool, p, next, 1, orderEffects(w))
  assert.equal(p.orderLocation, 0)
  p.orderLocation = 36953
  finish()
  assert.equal(p.commandCursor, 1)
  assert.equal(currentPersonOrder(pool, p), pool.records[next])
  assert.equal(p.orderLocation, 36953)
})

test('occupancy veto uses the current footprint, even with a stale building handle', () => {
  const { p, pool, finish } = control(36953)
  p.flags2 |= 0x800000
  p.x = ((36953 - 1) & 254) << 8
  p.y = (36953 - 1) & 0xfe00
  p.building = 0
  finish()
  assert.equal(p.orderLocation, 0)
  assert.equal(currentPersonOrder(pool, p), undefined)
})

test('an active dismantle converts the resumed entry to command 10', () => {
  const { w, p, pool, finish } = control(36953)
  w.buildings.find(b => b.id === 2).admission.activity |= 0x8000
  finish()
  const order = currentPersonOrder(pool, p)
  assert.deepEqual([order.model, order.flags, order.a], [10, 32, 2])
})

test('a saved vehicle keeps priority over the Hut', () => {
  const { p, pool, finish } = control(36953)
  p.savedVehicle = 150
  finish()
  assert.equal(p.orderLocation, 36953)
  assert.equal(currentPersonOrder(pool, p), undefined)
})

test('a cleared footprint consumes the location and preserves unrelated bits', () => {
  const { w, p, pool, finish } = control(36953)
  const cell = ((36952 & 254) >> 1) + ((36952 & 0xfe00) >> 2)
  w.land.flags[cell] &= ~512
  w.land.buildingIds[cell] &= ~1023
  p.flags3 |= 0x2000400
  finish()
  assert.equal(p.flags3 & 0x2000400, 0x400)
  assert.equal(p.orderLocation, 0)
  assert.equal(currentPersonOrder(pool, p), undefined)
})

test('ineligible people consume the allocation attempt but no command', () => {
  const { p, pool, finish } = control(36953)
  const cursor = pool.cursor
  p.model = 1
  p.flags4 &= ~0x800
  finish()
  assert.equal(p.orderLocation, 0)
  assert.equal(pool.cursor, cursor + 1)
  assert.equal(currentPersonOrder(pool, p), undefined)
})

test('a distant Hut with the same ten terrain bits cannot steal the order', () => {
  const { w, p, pool, finish } = control(36953)
  const distant = w.buildings.find(b => b.kind === 'hut' && b.id !== 2 && b.team === 'blue')
  assert.ok(distant)
  w.buildings.unshift({ ...distant, id: 1026 })
  finish()
  assert.equal(currentPersonOrder(pool, p).a, 2)
})
