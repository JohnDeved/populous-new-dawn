import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, createWorld, tick } from '../app/model.ts'
import { missionScript } from '../app/mission-data.ts'

const MASK = 0x400
const STEP = 1 / 12

// Controlled prerequisites; tick runs the actual bound Mission 8 Dakini script
// and real construction producer. The fixture never issues the opcode or a Tower task.
function opening({ turn = 511, finished = 2, variable = 0 } = {}) {
  const w = createWorld(8)
  const ai = w.campaignAIs[1]
  assert.ok(ai)
  const home = w.units.find(u => u.team === 'red')
  assert.ok(home)
  for (const b of w.buildings) if (b.kind === 'hut' && b.team === 'red') b.hp = 0
  for (let i = 0; i < 2; i++) addBuilding(w, 'red', 'hut', home, i < finished)
  assert.ok(ai.flags & MASK)
  ai.flags = (ai.flags | 0x80000000) >>> 0
  ai.variables[23] = variable
  assert.equal(ai.variables[40], 0)
  w.turn = turn
  return {
    w,
    ai,
    original: ai.flags,
    tower: () => ai.tasks.find(t => t.flags & 1 && t.type === 0 && t.requested === 4),
  }
}

test('authored Mission 8 opcode 1110 clears only AI bit 0x400, then ordinary production requests a Tower', () => {
  assert.deepEqual(missionScript(8, 1).codes.slice(668, 670), [1006, 1110])
  const { w, ai, original, tower } = opening()
  assert.equal(tower(), undefined)
  tick(w, STEP)
  assert.equal(w.turn, 512)
  assert.equal(ai.flags, (original & ~MASK) >>> 0)
  assert.equal(ai.variables[40], 1)
  assert.equal(tower(), undefined)
  while (w.turn < 575) tick(w, STEP)
  assert.ok(tower())
})

test('the clear requires two finished Huts, the scheduled turn and the authored variable branch', () => {
  for (const controls of [{ finished: 1 }, { turn: 510 }, { variable: 1 }]) {
    const { w, ai, original, tower } = opening(controls)
    tick(w, STEP)
    assert.equal(ai.flags, original)
    assert.equal(ai.variables[40], 0)
    assert.equal(tower(), undefined)
    if (controls.turn === 510) {
      tick(w, STEP)
      assert.equal(ai.flags, (original & ~MASK) >>> 0)
      assert.equal(ai.variables[40], 1)
    } else {
      while (w.turn < 575) tick(w, STEP)
      assert.equal(ai.flags, original)
      assert.equal(tower(), undefined)
    }
  }
})
