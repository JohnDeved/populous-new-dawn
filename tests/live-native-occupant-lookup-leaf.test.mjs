import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, addBuilding, addUnit } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { buildingAdmission, leaveBuildingEntry } from '../app/live-building-entry.ts'

// Controlled school post-admission state. Eject an ordinary Brave using the game's own
// live adapter: only registered, non-retired residents of the same tribe acquire bit 4.
test('training-school exit validates every remaining person handle before assigning work', () => {
  const w = createWorld(1)
  const school = addBuilding(w, 'blue', 'camp', { x: 9, z: 41 }, true)
  const residents = Array.from({ length: 5 }, () => {
    const u = addUnit(w, 'blue', 'brave', { x: 7, z: 33 })
    u.native = createLivePerson(w, u)
    u.inside = school.id
    u.native.building = school.id
    u.native.assignment = 32
    return u
  })
  const [leaving, valid, retired, classZero, foreign] = residents
  valid.native.flags2 |= 2
  retired.native.flags2 |= 1
  classZero.native.class = 0
  foreign.native.tribe = 1
  const b = buildingAdmission(w, school)
  Object.assign(b, { inside: 5, occupants: [...residents.map(u => u.id), 0] })
  assert.equal(leaveBuildingEntry(w, leaving), leaving.native)
  assert.equal(b.inside, 4)
  assert.equal(b.occupants[0], 0)
  assert.ok(b.activity & 128, 'conversion weight is present')
  assert.deepEqual(
    [valid, retired, classZero, foreign].map(u => u.native.assignment),
    [36, 32, 32, 32]
  )
})
