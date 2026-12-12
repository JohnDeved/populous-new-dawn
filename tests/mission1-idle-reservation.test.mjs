import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { createWorld, tick } from '../app/model.ts'

const person = (w, id) => w.units.find(u => u.team === 'red' && u.id === id).native
const advance = (w, turn) => {
  tick(w, (turn - w.turn) / 12)
  assert.equal(w.turn, turn)
}
const sample = (w, id) => {
  const p = person(w, id)
  return [p.state, p.computerAssignment, p.stateObject]
}

for (const mode of ['classic', 'scalable']) {
  test(mode + ' Mission 1 holds the reserved Brave’s resting counter while a free follower advances', () => {
    const w = createWorld(1, mode)
    advance(w, 2)
    assert.deepEqual(sample(w, 38).slice(0, 2), [14, 99])
    advance(w, 5)
    assert.deepEqual(sample(w, 38).slice(0, 2), [10, 99])
    for (const turn of [7, 8, 9, 10, 127, 133, 189]) {
      advance(w, turn)
      assert.deepEqual(sample(w, 38), [19, 99, 0])
      assert.deepEqual(sample(w, 32), [19, 0, turn - 1])
    }
  })
}

test('releasing a reservation permits the next increment unless the independent flag blocks it', () => {
  const w = createWorld(1)
  advance(w, 7)
  const p = person(w, 38)
  p.stateObject = 65535
  advance(w, 8)
  assert.deepEqual(sample(w, 38), [19, 99, 65535])
  p.computerAssignment = 0
  p.flags4 |= 0x800
  advance(w, 9)
  assert.deepEqual(sample(w, 38), [19, 0, 65535])
  p.flags4 &= ~0x800
  advance(w, 10)
  assert.deepEqual(sample(w, 38), [19, 0, 0])
  advance(w, 11)
  assert.deepEqual(sample(w, 38), [19, 0, 1])
})

test('Mission 1 keeps the reservation across menu Load and reacquires it on restart', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(1)
  const before = store.getWorld()
  advance(before, 133)
  assert.ok(await store.saveCheckpoint())
  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  const after = store.getWorld()
  assert.notEqual(after, before)
  assert.deepEqual(sample(after, 38), [19, 99, 0])
  for (const w of [before, after]) {
    advance(w, 189)
    assert.deepEqual(sample(w, 38), [19, 99, 0])
    assert.deepEqual(sample(w, 32), [19, 0, 188])
  }
  assert.equal(after.randomState, before.randomState)
  store.restart()
  advance(store.getWorld(), 10)
  assert.deepEqual(sample(store.getWorld(), 38), [19, 99, 0])
})
