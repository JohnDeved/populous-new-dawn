import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, addBuilding, addUnit } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { buildingAdmission, initializeBuildingPerson } from '../app/live-building-entry.ts'

// Controlled school queue at the actual person initializer. The reservation links
// are seeded because normal command admission and path timing are separate scopes.
test('changing state clears a school reservation except during selection or when no reservation is held', () => {
  for (const [state, flags, expected] of [
    [1, 32, 1],
    [14, 32, 0],
    [1, 0, 0],
  ]) {
    const w = createWorld(1)
    const b = addBuilding(w, 'blue', 'camp', { x: 9, z: 41 }, true)
    const u = addUnit(w, 'blue', 'brave', { x: 7, z: 33 })
    const p = (u.native = createLivePerson(w, u))
    u.entry = { person: p, orders: w.buildingOrders }
    const admission = buildingAdmission(w, b)
    const trailing = 1234
    Object.assign(p, {
      state,
      previousState: 1,
      target: b.id,
      flags3: flags,
      reservationNext: trailing,
    })
    Object.assign(admission, { queueHead: u.id, queueFrom: 7, activity: 8 })
    initializeBuildingPerson(w, p)
    assert.deepEqual(
      [
        p.flags3 & 32,
        p.reservationNext,
        admission.queueHead,
        admission.queueFrom,
        admission.activity & 0x2000,
      ],
      expected ? [0, 0, trailing, 0, 0x2000] : [flags, trailing, u.id, 7, 0],
      { state, flags }
    )
  }
})
