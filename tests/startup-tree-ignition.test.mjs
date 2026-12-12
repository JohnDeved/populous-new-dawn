import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { createWorld, tick } from '../app/model.ts'
import { missionNumbers } from '../app/mission-data.ts'
const expected = new Map([
  [9, [158, 164]],
  [18, [290]],
])
const burning = w => w.trees.filter(tree => tree.burn)
const fires = w => w.effects.filter(fx => fx.fire)
const view = w => ({
  turn: w.turn,
  trees: burning(w).map(t => [t.id, t.authoredSlot, t.logs, t.burn]),
  fires: fires(w).map(fx => [fx.id, fx.fire]),
})

test('only the three earlier trees beside model 9 start burning across all authored missions', () => {
  for (const n of missionNumbers) {
    const w = createWorld(n, 'scalable')
    assert.deepEqual(
      burning(w).map(t => t.authoredSlot),
      expected.get(n) ?? [],
      'mission ' + n
    )
    assert.equal(fires(w).length, 0)
  }
})

for (const [level, slots] of expected) {
  test(
    'Mission ' +
      level +
      ' starts the real burn, restores it without duplication and resets on restart',
    async () => {
      let saved
      const io = {
        write: async (_, value) => {
          saved = value
          return true
        },
        read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
      }
      const store = createGameStore(io)
      store.startMission(level)
      const w = store.getWorld()
      const first = structuredClone(view(w))
      assert.deepEqual(
        burning(w).map(t => t.authoredSlot),
        slots
      )
      let restored
      for (let i = 0; i <= 32; i++) {
        if (i) {
          tick(w, 1 / 12)
          if (restored) tick(restored, 1 / 12)
        }
        if (i === 12) {
          assert.ok(await store.saveCheckpoint())
          const reader = createGameStore(io)
          assert.ok(await reader.restoreCheckpoint())
          assert.ok(reader.loadCheckpoint())
          restored = reader.getWorld()
          assert.notEqual(restored, w)
        }
        if (restored) assert.deepEqual(view(restored), view(w))
        assert.equal(fires(w).length, i ? slots.length : 0)
        assert.deepEqual(
          burning(w).map(t => t.authoredSlot),
          slots
        )
        for (const tree of burning(w)) {
          const visits = Math.max(0, i - 1)
          assert.equal(tree.burn.started, i > 0)
          assert.equal(tree.burn.remaining, 76 - visits)
          assert.equal(tree.burn.wood, 400 - 4 * visits)
          assert.equal(tree.logs, (400 - 4 * visits) / 100)
        }
      }
      store.restart()
      assert.deepEqual(view(store.getWorld()), first)
    }
  )
}
