import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'

const task = w => w.ai.tasks.find(t => t.flags & 1 && t.type === 3)
const person = (w, id = 34) => w.units.find(u => u.id === id)
const advance = (w, turn) => {
  tick(w, (turn - w.turn) / 12)
  assert.equal(w.turn, turn)
}

for (const [mode, newborn] of [
  ['classic', 1186],
  ['scalable', 2171],
]) {
  test(
    mode +
      ' Mission 1 Red schedules an ordinary follower after the response, orders entry and frees selection',
    () => {
      const w = createWorld(1, mode)
      advance(w, 62)
      assert.equal(w.ai.states, 0x12066b)
      assert.equal(task(w), undefined)
      assert.equal(w.ai.producers.find(p => p.id === 5).attempts, 0)
      const warrior = person(w)
      advance(w, 63)
      assert.deepEqual(
        w.ai.tasks.filter(t => t.flags & 1).map(t => t.type),
        [9, 3]
      )
      assert.deepEqual(
        w.ai.producers.map(p => [p.id, p.attempts]),
        [
          [1, 1],
          [0, 1],
          [3, 1],
          [4, 1],
          [6, 0],
          [7, 0],
          [8, 0],
          [9, 0],
          [2, 0],
          [11, 0],
          [5, 1],
          [10, 0],
        ]
      )
      assert.deepEqual([task(w).phase, task(w).entity, task(w).target], [0, 34, 0])
      for (const [turn, phase, lock, state] of [
        [65, 4, 10, 19],
        [67, 5, 1, 19],
        [69, 6, 1, 14],
        [71, 7, 1, 14],
      ]) {
        advance(w, turn)
        assert.deepEqual(
          [task(w).phase, task(w).target, w.ai.selectionOwner, warrior.native.state],
          [phase, 1, lock, state]
        )
        if (turn === 67) assert.equal(w.randomState, 1190084180)
        if (turn === 69) assert.equal(w.randomState, 3630531979)
      }
      advance(w, 73)
      assert.equal(task(w).phase, 3)
      assert.equal(w.ai.selectionOwner, 10)
      assert.deepEqual(w.ai.trainingSelections[1], [])
      const order = currentPersonOrder(w.buildingOrders, warrior.entry.person)
      assert.deepEqual([order.model, order.a, order.references], [8, 1, 1])
      advance(w, 75)
      assert.equal(task(w), undefined)
      advance(w, 95)
      assert.equal(warrior.inside, null)
      advance(w, 96)
      assert.equal(warrior.inside, 1)
      // Warrior 35 now arrives after the newborn: #1059 moved its draws.
      advance(w, 197)
      assert.deepEqual(w.buildings.find(b => b.id === 1).admission.occupants.filter(Boolean), [
        34,
        newborn,
        35,
      ])
    }
  )
}

test('Mission 1 first pass skips reserved, assigned or excluded people and honors the housing gate', () => {
  const start = createWorld(1)
  advance(start, 62)
  for (const [edit, expected] of [
    [
      w => {
        w.ai.states &= ~8
      },
      undefined,
    ],
    [
      w => {
        w.manaWorld.gameFlags |= 16
      },
      35,
    ],
    [
      w => {
        person(w).native.computerAssignment = 1
      },
      35,
    ],
    [
      w => {
        person(w).native.flags4 |= 0x800
      },
      35,
    ],
    [
      w => {
        person(w).native.assignment |= 0x800
      },
      35,
    ],
    [
      w => {
        person(w).native.flags2 |= 0x800000
      },
      35,
    ],
    [
      w => {
        person(w).native.state = 10
      },
      35,
    ],
    [
      w => {
        for (const id of [34, 35]) person(w, id).native.computerAssignment = 9
      },
      undefined,
    ],
  ]) {
    const w = structuredClone(start)
    edit(w)
    stepComputerTasks(w, 1)
    assert.equal(task(w)?.entity, expected)
  }
})

test('Mission 1 releases the lock on reservation, cancellation and loss of the Hut', () => {
  for (const mode of ['busy', 'cancel', 'lost']) {
    const w = createWorld(1)
    advance(w, mode === 'busy' ? 67 : 69)
    assert.equal(w.ai.selectionOwner, 1)
    if (mode === 'busy') person(w).native.computerAssignment = 9
    if (mode === 'cancel') task(w).flags |= 2
    if (mode === 'lost') w.buildings.find(b => b.id === 1).hp = 0
    advance(w, 76)
    assert.equal(task(w), undefined)
    assert.equal(w.ai.selectionOwner, 10)
    assert.deepEqual(w.ai.trainingSelections[1], [])
    assert.notEqual(person(w).native?.state, 14)
    assert.equal(person(w).entry, undefined)
  }
})

test('housing needs five free slots after the response request and rejects a duplicate', () => {
  const start = createWorld(1)
  advance(start, 62)
  for (const [occupied, duplicate, expected] of [
    [4, false, [34]],
    [5, false, []],
    [1, true, [35]],
  ]) {
    const w = structuredClone(start)
    for (const t of w.ai.tasks.slice(0, occupied))
      Object.assign(t, { flags: 1, type: duplicate ? 3 : 20, entity: 35 })
    stepComputerTasks(w, 1)
    assert.equal(w.ai.tasks[occupied].type, 9)
    assert.deepEqual(
      w.ai.tasks.filter(t => t.flags & 1 && t.type === 3).map(t => t.entity),
      expected
    )
  }
})

test('the first housing request retires without selection when the Red Hut is full', () => {
  const w = createWorld(1)
  advance(w, 63)
  const home = w.buildings.find(b => b.id === 1)
  home.admission.inside = 5
  w.turn = 64
  w.ai.cursor = 1
  stepComputerTasks(w, 1)
  assert.equal(task(w).phase, 3)
  assert.equal(w.ai.selectionOwner, 10)
})
