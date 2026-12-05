import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld } from '../app/world-initialization.ts'
import { addUnit } from '../app/world-state.ts'
import { processOwnedBattles } from '../app/combat-runtime.ts'
import { createLivePerson, enterLiveCombat } from '../app/live-people.ts'
import { terrainPointHeight } from '../app/native-terrain.ts'

// Controlled terminal rosters. No claim about how the original selects a winner.
test('a retired group fight credits only its winner, once, in a signed 32-bit counter', () => {
  for (const [blueHp, redHp, winner] of [[100, 0, 0], [0, 100, 1], [0, 0, -1]]) {
    const w = createWorld()
    const loc = w.units[0]
    w.units.length = 0
    const blue = addUnit(w, 'blue', 'warrior', loc)
    const red = addUnit(w, 'red', 'warrior', loc)
    const id = w.nextId++
    w.fights.push({ id, members: [blue.id, red.id], x: loc.x, z: loc.z, angle: 0 })
    for (const [u, other, hp] of [[blue, red, blueHp], [red, blue, redHp]]) {
      u.hp = hp
      u.fight = { group: id, opponent: other.id, action: 'approach', animation: 'idle', started: w.turn }
    }
    const before = [2147483647, 23, 45, -1]
    w.stats.battlesWon = [...before]
    const after = [...before]
    if (winner !== -1) after[winner] = (before[winner] + 1) | 0
    processOwnedBattles(w)
    assert.equal(w.fights.length, 0)
    assert.deepEqual(w.stats.battlesWon, after)
    processOwnedBattles(w)
    assert.deepEqual(w.stats.battlesWon, after)
  }
})

// The caller requests state 25. Only these grounded initializer outputs are compared.
test('ordinary grounded state-25 entry samples current terrain, resets substate and sets combat bits', () => {
  const w = createWorld()
  const u = addUnit(w, 'blue', 'warrior', w.units[0])
  const p = createLivePerson(w, u)
  const height = terrainPointHeight(w.land, p)
  const mask = 0x40200200
  p.h = height + 1234
  p.flags2 &= ~mask
  p.flags4 |= 0x400
  p.substate = 7
  assert.equal(enterLiveCombat(w, u, 25, p), p)
  assert.equal(p.state, 25)
  assert.equal(p.h, height)
  assert.equal(p.flags4 & 0x400, 0)
  assert.equal(p.flags2 & mask, mask)
  assert.equal(p.substate, 0)
})
