import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, ensureBuildingDamage, tick } from '../app/model.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

test('the live Hut damage boundary starts the shipped repair delay, not the PE cold default', () => {
  for (const attacker of [255]) {
    for (const hitsThreshold of [false, true]) {
      const w = createWorld(1, 'scalable')
      const hut = w.buildings.find(b => b.id === 36)
      assert.deepEqual([hut.kind, hut.team], ['hut', 'blue'])
      // Supply the damage boundary, not the repair-plan decision.
      const state = ensureBuildingDamage(hut)
      state.attacker = attacker
      state.plan.attacker = 2
      state.plan.repairDelay = 611
      state.damage = rules.buildingDamageThreshold[state.model] + (hitsThreshold ? 1 : -1)
      tick(w, 1 / 12)
      assert.equal(w.turn, 1)
      assert.equal(hut.damageState, state)
      assert.equal(state.plan.remaining, hitsThreshold ? 200 : 300)
      assert.equal(state.plan.repairDelay, hitsThreshold ? 1200 : 611)
    }
  }
})
