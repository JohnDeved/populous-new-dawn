import assert from 'node:assert/strict'
import test from 'node:test'
import { createIndexedSearch } from '../app/indexed-search.ts'
import {
  canRestBalloon,
  findBoatLanding,
  findVehicleLanding,
  vehicleCanDisembark,
} from '../app/vehicle-routing.ts'

const point = { x: 16364, y: 32061 }
const cell = p => (p.y >> 9) * 128 + (p.x >> 9)

function terrain(category) {
  return {
    flags: new Uint32Array(16384),
    categories: new Uint8Array(16384).fill(category),
    cellObjects: () => [],
  }
}

test('Mission 22 occupied Balloon keeps the off-center point and reports no alternative', () => {
  // Geometry read from the stock flight at turn 2493. Supply the local predicate inputs.
  const land = terrain(0)
  land.flags[cell(point)] = 16
  const balloon = { id: 1, model: 3, passengerCount: 1 }
  const slots = createIndexedSearch()
  assert.equal(canRestBalloon(land, balloon, point), true)
  assert.deepEqual(findVehicleLanding(land, slots, balloon, point), { found: false, point })
  assert.deepEqual(slots, createIndexedSearch())
})

test('the approach search and the stopping controller use different initial results', () => {
  const land = terrain(1)
  for (const model of [1, 2, 3, 4]) {
    const v = { id: 1, model, passengerCount: 1 }
    const slots = createIndexedSearch()
    assert.deepEqual(findBoatLanding(land, slots, v, point), { found: true, point })
    assert.deepEqual(findVehicleLanding(land, slots, v, point), { found: model <= 2, point })
    assert.deepEqual(slots, createIndexedSearch())
  }
})

test('empty Balloons skip open water in both the initial test and the indexed search', () => {
  for (const model of [3, 4]) {
    const land = terrain(1)
    const v = { id: 1, model, passengerCount: 0 }
    const slots = createIndexedSearch()
    assert.equal(vehicleCanDisembark(land, v, point), true)
    assert.equal(canRestBalloon(land, v, point), false)
    assert.deepEqual(findVehicleLanding(land, slots, v, point), { found: false, point })
    assert.deepEqual([...slots.slice(12, 24)], [0, 2, 17, 16, 0, 0, 97, 0, 242, 6, 50, 6])
    const alternate = { x: 16128, y: 32512 }
    land.categories[cell(alternate)] = 0
    assert.deepEqual(findVehicleLanding(land, slots, v, point), { found: true, point: alternate })
    assert.deepEqual([...slots.slice(12, 24)], [0, 2, 1, 16, 0, 0, 1, 0, 18, 0, 4, 0])
    land.flags[cell(alternate)] = 2
    assert.deepEqual(findVehicleLanding(land, slots, v, point), { found: false, point })
  }
})

test('a blocked initial cell and exhausted search do not fabricate a new landing', () => {
  const land = terrain(0)
  land.flags[cell(point)] = 2
  const v = { id: 1, model: 3, passengerCount: 1 }
  const slots = createIndexedSearch().fill(1)
  assert.deepEqual(findVehicleLanding(land, slots, v, point), { found: false, point })
  assert.deepEqual(slots, createIndexedSearch().fill(1))
})
