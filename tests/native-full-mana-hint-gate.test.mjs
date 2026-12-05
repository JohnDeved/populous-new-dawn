import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorldState } from '../app/world-state.ts'
import { tick } from '../app/world-turn.ts'

test('unused-mana tutorial admission uses levels 6–10 and only the suppression flag', () => {
  for (const mission of [5, 6, 7, 8, 9, 10, 11]) {
    for (const flags of [0, 0x00800000, 0x01000000, 0x02000000]) {
      const w = createWorldState(mission)
      w.manaWorld.spells[0].available = 1 << 2
      w.charging = false
      w.shots.blast = 0
      w.manaTribes[0].available = 100
      w.manaWorld.levelFlags = flags
      const hasHint = () => w.messages.slots.some(m => m?.stringId === 1187)
      assert.equal(hasHint(), false, 'fresh fixture must not already show this notice')
      tick(w, 1 / 12)
      assert.equal(
        hasHint(),
        mission > 5 && mission < 11 && !(flags & 0x01000000),
        `level ${mission}, flags ${flags.toString(16)}`
      )
    }
  }
})
