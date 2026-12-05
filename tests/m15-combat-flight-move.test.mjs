import assert from 'node:assert/strict'
import test from 'node:test'
import {
  browserPosition,
  cancelInteraction,
  command,
  createWorld,
  selectUnit,
  tick,
} from '../app/model.ts'
import { liveCommandContext } from '../app/live-command.ts'

test('Mission 15 dry Move attaches to a recovering Firewarrior without replacing its flight body', () => {
  const w = createWorld(15, 'scalable')
  const u = id => w.units.find(unit => unit.id === id)
  const b = id => w.buildings.find(building => building.id === id)
  const select = (...ids) => {
    cancelInteraction(w)
    ids.forEach((id, index) => selectUnit(w, id, index > 0))
  }
  const click = ({ x, z, id }) =>
    assert.equal(command(w, { x, z, ...(id === undefined ? {} : { id }) }), true)
  const step = turn => {
    while (w.turn < turn) tick(w, 1 / 12)
  }

  // Authored M15: two Braves train as Firewarriors while a third launches a boat.
  select(61, 62)
  click(b(115))
  select(71)
  click(b(120))
  step(638)
  const boat = w.vehicles.find(vehicle => vehicle.id === u(71).native.vehicle)
  assert.ok(boat)
  click({ x: -59, z: -23 })
  step(760)
  select(1094, 1095)
  click({ x: -57, z: -25 })
  select(71)
  click({ x: -57, z: -25 })
  step(940)
  // Reboard from the dry shore, cross the eastern channel, and disembark.
  select(1095)
  click({ ...browserPosition(boat), id: boat.id })
  step(956)
  select(1094)
  click({ ...browserPosition(boat), id: boat.id })
  step(962)
  assert.deepEqual(boat.passengers.filter(Boolean), [1095, 1094])
  select(1095)
  click({ x: -125, z: -27 })
  step(1536)
  select(1095, 1094)
  click({ x: 125, z: -27 })
  step(1588)
  select(1095, 1094)
  const fire = u(1095),
    grounded = u(1094),
    flight = fire.flight
  assert.ok(flight)
  assert.equal(fire.native, null)
  assert.equal(flight.state, 29)
  assert.equal(flight.flags2 & 0x80000, 0x80000)
  assert.equal(flight.vehicle, 0)
  assert.equal(w.objectCells.objects.get(fire.id), flight)
  assert.equal(grounded.flight, undefined)
  assert.deepEqual(w.selected, [1094, 1095])
  const physicalState = () => [
    flight.workFlags,
    flight.flags2,
    flight.substate,
    flight.speed,
    flight.velocity,
    flight.x,
    flight.y,
  ]
  const before = physicalState()
  const opponent = fire.fight?.opponent
  assert.equal(opponent, 135)
  const destination = { x: 115, z: -25 }
  const context = liveCommandContext(w, destination)
  assert.deepEqual([context.model, context.enabled], [3, true])
  const move = () => click(destination)
  move()
  const slot = flight.commands[0]
  assert.ok(slot, 'the physical flight owner must retain the Move')
  assert.equal(w.buildingOrders.records[slot].model, 3)
  assert.equal(w.buildingOrders.records[slot].references, 2)
  assert.equal(grounded.native.commands[0], slot)
  assert.equal(fire.flight, flight)
  assert.equal(fire.native, null)
  assert.equal(flight.state, 29)
  assert.deepEqual(physicalState(), before)
  assert.deepEqual(w.selected, [1094, 1095])
  assert.equal(fire.fight?.opponent, opponent)
  // Consecutive replacement must release both old references before adding two new ones.
  move()
  const next = flight.commands[0]
  assert.ok(next && next !== slot)
  assert.equal(grounded.native.commands[0], next)
  assert.equal(w.buildingOrders.records[slot].references, 0)
  assert.equal(w.buildingOrders.records[next].references, 2)
  assert.equal(fire.flight, flight)
  assert.equal(fire.native, null)
  step(1589)
  assert.equal(fire.flight ?? fire.native, flight)
  assert.equal(flight.commands[0], next)
  assert.equal(w.buildingOrders.records[next].references, 2)
  step(1670)
  assert.equal(u(1094), undefined)
  assert.equal(u(1095), undefined)
  assert.equal(flight.commands[0], 0)
  assert.equal(w.buildingOrders.records[next].references, 0)
})
