import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, ensureBuildingDamage, tick } from '../app/model.ts'

// Caller, not the footprint math in 004f6cc0: 00406f40 enters 00403860
// on terminal collapse, and 0040389e forwards this owner's radius with remove=1.
test('terminal Hut collapse clears AI-configured or human-default territory on the admitted turn', () => {
  for (const [id, aiRadius, sink, cleared] of [
    [1, 7, false, 0],
    [1, 7, true, 102],
    [1, 5, true, 71],
    [36, 7, false, 0],
    [36, 7, true, 227],
    [36, 5, true, 227],
  ]) {
    const w = createWorld(1)
    while (w.turn < 200) tick(w, 1 / 12)
    const b = w.buildings.find(o => o.id === id)
    assert.equal(b.kind, 'hut')
    assert.equal(b.team, id === 1 ? 'red' : 'blue')
    w.campaignAIs[1].defenceRadius = aiRadius
    const ownerBit = id === 1 ? 32 : 16
    const before = w.land.regions.slice()
    // Start the authored, still-healthy Hut at the ordinary two-turn sinking
    // countdown. No direct writes to HP, territory bytes or the retirement list.
    if (sink) {
      ensureBuildingDamage(b).state = 3
      b.terrainState = { dirty: false, reason: 2, flooded: 0, delay: 2 }
    }
    tick(w, 1 / 12)
    assert.equal(b.hp, 170)
    assert.equal(w.buildings.includes(b), true)
    assert.deepEqual(w.land.regions, before)
    tick(w, 1 / 12)
    assert.equal(w.turn, 202)
    assert.equal(w.buildings.includes(b), !sink)
    assert.equal(w.effects.filter(f => f.sinking).length, +sink)
    const changed = []
    for (let i = 0; i < before.length; i++) {
      if (before[i] === w.land.regions[i]) continue
      assert.equal(before[i] & ownerBit, ownerBit)
      assert.equal(w.land.regions[i], before[i] & ~ownerBit)
      changed.push(i)
    }
    assert.equal(changed.length, cleared)
    if (sink && id === 1) {
      assert.equal(changed.includes(770), aiRadius === 7)
      assert.equal(changed.includes(1024), true)
    }
    if (sink && id === 36) assert.equal(changed.includes(12800), true)
  }
})
