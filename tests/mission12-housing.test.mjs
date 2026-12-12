import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, tick } from '../app/model.ts'
import { stepMission12Housing } from '../app/computer-runtime.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

function advance(w, turn) {
  tick(w, (turn - w.turn) / 12)
  assert.equal(w.turn, turn)
}

const building = (w, id) => w.buildings.find(b => b.id === id)
const unit = (w, id) => w.units.find(u => u.id === id)
const residents = (w, id) => building(w, id).admission.occupants.filter(Boolean)

for (const [mode, first, second, target, job] of [
  ['classic', 243, 276, 250, 286],
  ['scalable', 1030, 1060, 1019, 1017],
]) {
  test(
    mode + ' Mission 12 Green releases one resident per visit and the second arrives after load',
    () => {
      const w = createWorld(12, mode)
      advance(w, 955)
      assert.ok(building(w, target).progress < 1)
      assert.deepEqual(residents(w, 131), [first, second])
      advance(w, 1018)
      assert.equal(building(w, target).progress, 1)
      assert.deepEqual(residents(w, target), [])
      const original = unit(w, first).resident.person
      advance(w, 1019)
      assert.deepEqual(residents(w, 131), [second])
      assert.equal(unit(w, first).entry.person, original)
      advance(w, 1082)
      assert.deepEqual(residents(w, 131), [second])
      advance(w, 1083)
      assert.deepEqual(residents(w, 131), [])
      for (const id of [first, second]) {
        const u = unit(w, id)
        assert.equal(u.inside, null)
        assert.equal(u.resident, undefined)
        assert.equal(u.work, target)
        const p = u.entry.person,
          order = currentPersonOrder(w.buildingOrders, p)
        assert.deepEqual([order.model, order.a, order.references, p.flags3 & 1], [8, target, 1, 1])
      }
      // A lost destination cancels both references without reclaiming old slots.
      const lost = structuredClone(w)
      const orders = [first, second].map(id => {
        const p = unit(lost, id).entry.person
        return lost.buildingOrders.records[p.commands[p.commandCursor]]
      })
      building(lost, target).hp = 0
      advance(lost, 1084)
      assert.deepEqual(residents(lost, 131), [])
      assert.deepEqual(
        orders.map(o => o.references),
        [0, 0]
      )
      for (const id of [first, second]) {
        const u = unit(lost, id)
        assert.deepEqual([u.inside, u.work, u.entry], [null, null, undefined])
      }
      const restored = migrateCheckpoint(structuredClone(w))
      assert.deepEqual(restored, w)
      for (const world of [w, restored]) {
        advance(world, 1110)
        assert.equal(unit(world, first).work, job, 'construction can reassign the first traveller')
        advance(world, 1195)
        assert.equal(unit(world, second).inside, null)
        assert.equal(residents(world, target).length, 2)
        advance(world, 1196)
        const u = unit(world, second)
        assert.equal(u.inside, target)
        assert.equal(u.resident.person.flags3 & 1, 0)
        assert.equal(currentPersonOrder(world.buildingOrders, u.resident.person), undefined)
        assert.deepEqual(residents(world, target), [181, mode === 'classic' ? 287 : 1070, second])
      }
      assert.deepEqual(restored, w)
    }
  )
}

test('Green publishes order 8 before person preparation releases the original slot', () => {
  const opening = createWorld(12)
  advance(opening, 1018)
  // Borrow the first real resident from a later visit to exercise an
  // occupied recipient without running construction or training twice.
  const occupied = structuredClone(opening)
  advance(occupied, 1114)
  assert.deepEqual(residents(occupied, 250), [181])
  const brave = unit(occupied, 181)
  assert.equal(brave.kind, 'brave')
  for (const [control, chosen] of [
    ['mature-brave', 243],
    ['mature-warrior', null],
    ['ordinary', 243],
    ['selected', 276],
    ['removed', 276],
    ['ambiguous', null],
    ['dismantling', null],
    ['incomplete', null],
    ['off-turn', null],
    ['other-tribe', null],
    ['full', null],
    ['pool-full', null],
  ]) {
    const w = structuredClone(opening)
    const b = building(w, 250)
    if (control.startsWith('mature-')) {
      const guest = structuredClone(brave)
      if (control === 'mature-warrior') {
        guest.kind = 'warrior'
        guest.resident.person.model = 3
      }
      w.units[w.units.findIndex(u => u.id === guest.id)] = guest
      b.admission.occupants[0] = guest.id
      b.admission.inside = 1
      b.upgrade = 2400
    }
    if (control === 'selected') unit(w, 243).resident.person.state = 14
    if (control === 'removed') unit(w, 243).resident.person.flags2 |= 1
    if (control === 'ambiguous') building(w, 249).progress = 1
    if (control === 'dismantling') b.admission.activity |= 0x8000
    if (control === 'incomplete') b.progress = 2 / 3
    if (control === 'off-turn') w.turn++
    if (control === 'full') b.admission.inside = 3
    if (control === 'pool-full')
      for (const record of w.buildingOrders.records) record.references = 1
    stepMission12Housing(w, control === 'other-tribe' ? 2 : 3)
    assert.deepEqual(residents(w, 131), [243, 276], control)
    for (const id of [243, 276]) {
      const u = unit(w, id)
      assert.equal(u.inside, 131)
      const p = u.entry?.person ?? u.resident.person
      if (id === chosen) {
        const order = currentPersonOrder(w.buildingOrders, p)
        assert.deepEqual(
          [order.model, order.a, order.references, p.flags2, p.flags3],
          [8, 250, 1, 0x42804210, 0x40001]
        )
      } else {
        assert.equal(currentPersonOrder(w.buildingOrders, p), undefined)
        assert.equal(p.flags3 & 1, Number(id === 243 && control === 'pool-full'))
      }
    }
  }
})
