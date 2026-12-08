import assert from 'node:assert/strict'
import test from 'node:test'
import { command, createWorld, selectUnit, tick } from '../app/model.ts'
import { guardPostClick } from '../app/live-command.ts'

const until = (world, turn) => {
  while (world.turn < turn) tick(world, 1 / 12)
}

test('Move exhaustion prunes only a missing saved vehicle ID', () => {
  const results = []
  for (const saved of [95, 0, 65534]) {
    const world = createWorld(22)
    until(world, 60)
    const boat = world.vehicles.find(v => v.id === 95)
    assert.ok(boat.active)
    assert.equal(boat.passengerCount, 0)
    assert.equal(
      world.vehicles.some(v => v.id === 65534),
      false
    )
    const shaman = world.units.find(unit => unit.id === 89)
    selectUnit(world, shaman.id, false)
    assert.equal(command(world, { x: shaman.x + 2, z: shaman.z }), true)
    const person = shaman.native
    assert.ok(person.commands.some(Boolean))
    person.savedVehicle = saved

    until(world, 67)
    assert.equal(person.savedVehicle, saved)
    assert.ok(person.commands.some(Boolean))
    until(world, 68)
    assert.equal(person.savedVehicle, saved === 65534 ? 0 : saved)
    assert.ok(person.commands.every(id => !id))
    assert.equal(person.vehicle, 0)
    assert.ok(boat.active)
    assert.equal(boat.passengerCount, 0)
    results.push([
      shaman.x,
      shaman.z,
      person.x,
      person.y,
      world.randomState,
      [...boat.passengers],
      world.buildingOrders.active,
    ])
  }
  assert.deepEqual(results, [results[0], results[0], results[0]])
})

test('Move queues keep the reference until final exhaustion, not the next live order', () => {
  for (const queued of [false, true]) {
    const world = createWorld(2)
    until(world, 430)
    const brave = world.units.find(unit => unit.id === 278)
    selectUnit(world, brave.id, false)
    assert.equal(command(world, { x: -103, z: -98 }, queued ? { ctrlKey: true } : {}), true)
    if (queued) assert.equal(command(world, { x: -101, z: -98 }), true)
    const person = brave.native
    assert.ok(person.commands.some(Boolean))
    person.savedVehicle = 65534
    const end = queued ? 448 : 440
    if (queued) {
      until(world, 440)
      assert.equal(person.savedVehicle, 65534)
      assert.deepEqual(person.commands.filter(Boolean), [18])
    }
    until(world, end - 1)
    assert.equal(person.savedVehicle, 65534)
    until(world, end)
    assert.ok(person.commands.every(id => !id))
    assert.equal(person.savedVehicle, 0)
    until(world, 455)
    assert.equal(person.savedVehicle, 0)
    assert.equal(person.vehicle, 0)
  }
})

test('Repeating guard-post orders never prune the saved vehicle ID', () => {
  const world = createWorld(2)
  until(world, 430)
  const brave = world.units.find(unit => unit.id === 278)
  selectUnit(world, brave.id, false)
  for (const [x, z] of [
    [-107, -99],
    [-105, -99],
    [-103, -98],
  ])
    assert.equal(guardPostClick(world, { x, z }), 'placed')
  const person = brave.native
  person.savedVehicle = 65534
  for (const [turn, id] of [
    [432, 18],
    [436, 19],
    [440, 17],
    [448, 18],
  ]) {
    until(world, turn)
    assert.equal(person.commands[person.commandCursor], id)
    assert.equal(person.savedVehicle, 65534)
    assert.equal(person.vehicle, 0)
  }
})

test('A cancelled final ground Move is not an observed arrival, even when its queue empties', () => {
  const world = createWorld(22)
  until(world, 60)
  const unit = world.units.find(unit => unit.id === 89)
  selectUnit(world, unit.id, false)
  assert.equal(command(world, { x: unit.x + 2, z: unit.z }), true)
  const p = unit.native
  until(world, 67)
  const order = world.buildingOrders.records[p.commands[p.commandCursor]]
  assert.equal(order.model, 3)
  assert.equal(p.vehicle, 0)
  assert.equal(p.immediateCommand, 0)
  p.savedVehicle = 65534
  order.flags |= 1
  until(world, 68)
  assert.ok(p.commands.every(id => !id))
  assert.equal(p.savedVehicle, 65534)
})
