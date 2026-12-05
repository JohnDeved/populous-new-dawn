import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { tick } from '../app/model.ts'
import { campaignInternal } from '../app/campaign-runtime.ts'

test('Mission 8 Dakini builds a Tower after the recurring two-Hut gate', () => {
  const store = createGameStore()
  store.startMission(8)
  const w = store.getWorld()
  const initialDefence = w.ai.defencePosition
  const initialTowers = new Set(w.buildings.filter(b => b.kind === 'tower').map(b => b.id))
  let gate, taskSeen, placed, completed
  for (let visit = 0; visit < 3200; visit++) {
    const turn = w.turn
    const huts = w.ai.flags & 0x400 ? campaignInternal(w, 1066) : 0
    const suppressed = !!(w.ai.flags & 0x400)
    tick(w, 1 / 12)
    if (suppressed && !(w.ai.flags & 0x400)) {
      gate = turn
      assert.equal((turn + 1) & 511, 0)
      assert.ok(huts > 1, 'real completed Hut count qualified')
    }
    const task = w.ai.tasks.find(t => t.flags & 1 && t.type === 0 && t.requested === 4 && t.phase >= 2)
    if (task && !taskSeen) {
      taskSeen = w.turn
      assert.equal(task.target, 0x2ee6, 'native requested anchor, not chosen site')
    }
    const tower = w.buildings.find(b => b.team === 'red' && b.kind === 'tower' && !initialTowers.has(b.id))
    if (tower) {
      placed ??= { id: tower.id, turn: w.turn }
      if (tower.progress === 1 && tower.hp > 0) {
        completed = { id: tower.id, turn: w.turn }
        break
      }
    }
  }
  assert.ok(gate, 'authored gate must clear Tower suppression')
  assert.ok(taskSeen > gate, 'ordinary construction task must adopt the gate')
  assert.ok(placed && placed.turn > taskSeen, 'ordinary site search must place a plan')
  assert.equal(completed?.id, placed.id, 'same legal plan must complete')
  assert.ok(completed.turn > placed.turn, 'do not count the plan as a completed Tower')
  assert.equal(w.ai.defencePosition, initialDefence)
  assert.equal(w.ai.variables[23], 0)
  assert.equal(w.ai.variables[40], 1)
})
