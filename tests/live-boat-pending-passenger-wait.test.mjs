import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld } from '../app/world-initialization.ts'
import { createLivePerson } from '../app/live-people.ts'
import { boardLiveVehicle, stepLiveVehicle } from '../app/live-vehicles.ts'
import { attachPersonRoute } from '../app/person-routes.ts'

test('a live Boat holds only for a matching pending passenger in this route fixture', () => {
  for (const arm of ['matching', 'wrong-cell', 'land-only', 'other-tribe']) {
    const world = createWorld(5)
    const boat = world.vehicles[0]
    const [driverUnit, riderUnit] = world.units.filter(unit => unit.team === 'blue' && unit.kind === 'warrior')
    const driver = createLivePerson(world, driverUnit)
    const rider = createLivePerson(world, riderUnit)
    const cell = ((boat.y & 65535) >> 9) * 128 + ((boat.x & 65535) >> 9)
    boat.active = true
    world.land.flags[cell] = 0
    world.land.categories[cell] = 2
    rider.x = boat.x
    rider.y = boat.y
    world.pathfinding.people.set(driver.id, driver)
    world.pathfinding.people.set(rider.id, rider)
    assert.ok(boardLiveVehicle(world, driver, boat))
    attachPersonRoute(world.motionRoutes, rider, 3)
    const route = world.motionRoutes.records
    const record = 327
    route[record + 2] = arm === 'land-only' ? 0 : 1
    route[record + 4] = ((boat.x >> 8) & 254) + (arm === 'wrong-cell' ? 2 : 0)
    route[record + 5] = (boat.y >> 8) & 254
    route[record + 6] = 1
    if (arm === 'other-tribe') rider.tribe = 1
    driver.destinationX = (boat.x + 1024) & 65535
    driver.destinationY = boat.y
    const oldX = boat.x
    assert.ok(stepLiveVehicle(world, driver), arm)
    assert.equal(boat.passengerCount, 1, arm)
    assert.equal((boat.x - oldX) & 65535, arm === 'matching' ? 0 : 110, arm)
    assert.equal(boat.speed, arm === 'matching' ? -1 : 110, arm)
    if (arm === 'matching') {
      assert.ok(stepLiveVehicle(world, driver))
      assert.equal(boat.x, oldX)
      route[record + 4] += 2
      assert.ok(stepLiveVehicle(world, driver))
      assert.equal((boat.x - oldX) & 65535, 110)
      assert.equal(boat.speed, 110)
    }
  }
})
