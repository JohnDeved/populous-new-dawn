import assert from 'node:assert/strict'
import test from 'node:test'
import { joinMarchingFormation } from '../app/marching-formations.ts'
import { configurePersonOrder } from '../app/person-order-start.ts'
import { stepPersonOrders } from '../app/person-order-update.ts'

test('active immediate or queued orders arm eight formation visits; absent and cancelled orders do not', () => {
  const effects = new Proxy({}, { get: () => () => {} })
  for (const immediateCommand of [0, 1]) {
    for (const flags of [0, 1]) {
      for (const previous of [0, 8, 24, 255]) {
        const person = {
          model: 2, flags2: 0, flags4: 0, assignment: 0, commands: [1],
          commandCursor: 0, immediateCommand, vehicle: 0, formationDelay: previous,
        }
        const world = { orders: { records: [null, { model: 3, flags, a: 256, b: 256 }] } }
        configurePersonOrder(world, person, effects)
        assert.equal(person.formationDelay, flags ? previous : 8)
        if (!flags) {
          for (let delay = 7; delay >= 0; delay--) {
            joinMarchingFormation({}, person, [], () => assert.fail('allocated during delay'))
            assert.equal(person.formationDelay, delay)
          }
        }
      }
    }
  }
  const person = { flags2: 0, flags4: 0, assignment: 0, commands: [], vehicle: 0, formationDelay: 24 }
  configurePersonOrder({ orders: { records: [] } }, person, effects)
  assert.equal(person.formationDelay, 24)
})

test('command 29 stops only inside both ordinary radius bounds and on an even visit', () => {
  function stopCount(x, y, goalX, goalY, counter) {
    let count = 0
    const person = {
      x, y, goalX, goalY, counter, commands: [1], commandCursor: 0, commandStatus: 29, substate: 1,
    }
    const world = { orders: { records: [null, { model: 29, a: 7, flags: 0 }] },
      objects: new Map([[7, { signal: 0 }]]) }
    stepPersonOrders(world, person, { stop: () => count++ })
    return count
  }
  assert.equal(stopCount(1000, 2000, 1111, 2111, 2), 1)
  assert.equal(stopCount(1000, 2000, 1112, 2000, 2), 0)
  assert.equal(stopCount(1000, 2000, 1000, 2112, 2), 0)
  assert.equal(stopCount(1000, 2000, 1000, 2000, 1), 0)
  assert.equal(stopCount(65535, 500, 0, 500, 2), 1)
})
