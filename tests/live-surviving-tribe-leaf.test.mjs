import assert from 'node:assert/strict'
import test from 'node:test'
import { createStartedWorld } from './level-start-fixture.mjs'
import { stepLiveOrderQueue } from '../app/live-movement.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

test('live queue end celebration counts only active tribe records with a zero defeat timer', () => {
  for (const [extra, expected] of [
    [[false, 0], 41],
    [[true, 0], rules.personModels[2].idleState],
    [[true, 1], 41],
    [[true, 97], 41],
  ]) {
    for (const slot of [1, 2, 3]) {
      const w = createStartedWorld(1)
      const u = w.units.find(unit => unit.team === 'blue' && unit.kind === 'brave' && unit.native)
      assert.ok(u)
      const p = u.native
      assert.equal(p.model, 2)
      assert.notEqual(rules.personModels[p.model].idleState, 41)
      assert.equal(w.manaTribes.length, 4)
      w.land.landFlags = (w.land.landFlags & ~0x6000008) | 0x4000000
      w.manaTribes.forEach((tribe, index) => {
        tribe.active = index === 0 || (index === slot && extra[0])
        tribe.defeatTimer = index === slot ? extra[1] : 0
      })
      p.commands.fill(0)
      p.commandCursor = 0
      p.immediateCommand = 0
      p.flags3 &= ~0x10000000
      assert.equal(stepLiveOrderQueue(w, u, p, {}), expected, `slot=${slot} extra=${extra}`)
    }
  }
})
