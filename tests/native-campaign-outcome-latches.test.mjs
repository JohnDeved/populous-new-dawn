import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/model.ts'
import { campaignCommand } from '../app/campaign-command-runtime.ts'

test('campaign loss and win commands set only the intended player latch and do not resolve outcome', () => {
  const w = createWorld(5)
  const before = structuredClone(w.outcome)
  for (const [opcode, bit] of [[1169, 0x20000], [1170, 0x40000]]) {
    for (let player = 0; player < 4; player++) {
      for (const seed of [0, 0x55555555, 0x80000000, bit]) {
        w.manaWorld.playerTribe = player
        const flags = [0, 1, 2, 3].map(i => (seed | i) >>> 0)
        flags.forEach((value, i) => { w.castingTribes[i].flags = value })
        for (let pass = 0; pass < 2; pass++) {
          campaignCommand(w, opcode, [])
          assert.deepEqual(w.castingTribes.map(t => t.flags >>> 0),
            flags.map((value, i) => (value | (i === player ? bit : 0)) >>> 0))
          assert.deepEqual(w.outcome, before)
        }
      }
    }
  }
})
