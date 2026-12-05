import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, createWorld } from '../app/model.ts'
import { createLivePerson } from '../app/live-people.ts'
import { requestComputerPreacher } from '../app/computer-runtime.ts'
import { buildingAdmission } from '../app/live-building-entry.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

// The same public request used by the campaign script. Deliberately isolate one otherwise
// ineligible person so each leaf determines whether an actual type-11 task appears.
function setup() {
  const w = createWorld(3)
  const u = w.units.find(u => u.team === 'yellow' && u.kind === 'brave')
  u.kind = 'preacher'
  const p = (u.native = createLivePerson(w, u))
  w.ai.states |= 0x800
  Object.assign(p, { state: 10, computerAssignment: 1, workFlags: 1, flags3: 0x40000 })
  const check = (expected, context) => {
    for (const t of w.ai.tasks) t.flags = 0
    const before = p.flags3 >>> 0
    assert.equal(requestComputerPreacher(w, 2, 0x1234), expected, context)
    assert.equal(p.flags3 >>> 0, expected ? (before & ~1) >>> 0 : before, context)
    assert.deepEqual(
      w.ai.tasks.filter(t => t.flags & 1).map(t => [t.type, t.phase, t.entity, t.target]),
      expected ? [[11, 4, u.id, 0x1234]] : [],
      context
    )
  }
  return { w, u, p, check }
}

test('Preacher request reads only person flags3 bit zero as last-resort eligibility', () => {
  const { p, check } = setup()
  for (const unrelated of [0, 2, 0x40000, 0x80000000, 0xfffffffe])
    for (const bit of [0, 1]) {
      p.flags3 = (unrelated | bit) >>> 0
      check(!!bit, 'flags ' + p.flags3.toString(16))
    }
})

test('Preacher request honors immediate over cursor, action state and disabled flag for order 6', () => {
  const { w, p, check } = setup()
  for (const state of [10, 33, 17])
    for (const [immediate, queue] of [
      [6, 3],
      [3, 6],
      [0, 6],
      [0, 3],
      [0, 0],
    ])
      for (const flags of [0, 1, 2]) {
        p.state = state
        p.commandCursor = 3
        p.commands.fill(0)
        p.commands[3] = queue ? 2 : 0
        p.immediateCommand = immediate ? 1 : 0
        Object.assign(w.buildingOrders.records[1], { model: immediate, flags })
        Object.assign(w.buildingOrders.records[2], { model: queue, flags })
        check(
          (state === 10 || state === 33) && !(flags & 1) && (immediate || queue) === 6,
          'state/immediate/queued/flags ' + [state, immediate, queue, flags]
        )
      }
})

test('full vehicle-production building excludes a marked Preacher, ordinary housing does not', () => {
  const { w, u, p, check } = setup()
  const b = addBuilding(w, 'yellow', 'boatHouse', u, true)
  const hut = addBuilding(w, 'yellow', 'hut', u, true)
  const idx = (p.y >>> 9) * 128 + (p.x >>> 9)
  const capacity = rules.buildingCapacity[13]
  assert.ok(capacity > 1 && capacity < 127)
  buildingAdmission(w, b)
  buildingAdmission(w, hut).inside = rules.buildingCapacity[1]
  for (const [inside, full, id, expected] of [
    [true, capacity - 1, b.id, true],
    [true, capacity, b.id, false],
    [true, capacity + 1, b.id, false],
    [false, capacity, b.id, true],
    [true, 0xff, b.id, true],
    [true, capacity, 0, true],
    [true, capacity, b.id | 0x8000, false],
    [true, capacity, hut.id, true],
  ]) {
    p.flags3 = 0x40001
    p.flags2 = inside ? 0x800000 : 0
    w.land.buildingIds[idx] = id
    b.admission.inside = full
    check(expected, 'inside/count/id ' + [inside, full, id])
  }
})
