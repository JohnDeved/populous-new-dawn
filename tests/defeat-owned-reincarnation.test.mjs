import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld, select, command, tick} from '../app/model.ts'
import {finishLevelStart, retainFixtureUnits} from './level-start-fixture.mjs'

test('M2 ordinary tribe defeat releases only the defeated reincarnation controller', () => {
  const w = finishLevelStart(createWorld(2))
  const turn = v => tick(v, 1 / 12)
  select(w, 'shaman')
  assert.ok(command(w, w.units.find(u => u.id === 13)))
  for (let i = 0; i < 2000 && !w.respawns[0]; i++) turn(w)
  while ((w.turn + 1) % 16) turn(w)
  assert.ok(w.respawns[0] > 1 && w.respawnPoints[0])
  for (const mode of ['ordinary-loss', 'no-loss', 'no-timer-loss']) {
    const v = structuredClone(w)
    if (mode !== 'no-loss') retainFixtureUnits(v, u => u.team !== 'blue')
    if (mode === 'no-timer-loss') {
      v.respawns[0] = v.respawn = 0
      v.respawnPoints[0] = undefined
      delete v.respawnPoint
      v.effects = v.effects.filter(f => !f.reincarnation)
    }
    // A long independent timer makes an unintended all-tribes reset observable.
    v.respawns[3] = 100
    v.respawnPoints[3] = { x: 0, z: 0 }
    for (let i = 1; i <= 2; i++) {
      turn(v)
      assert.equal(v.status, mode === 'no-loss' ? 'playing' : 'lost')
      assert.equal(Math.round(v.respawns[0] * 12), mode === 'no-loss' ? Math.round(w.respawns[0] * 12) - i : 0, mode)
      assert.equal(Boolean(v.respawnPoints[0]), mode === 'no-loss')
      assert.equal(v.respawn, v.respawns[0])
      assert.equal(Math.round(v.respawns[3] * 12), 1200 - i)
      assert.deepEqual(v.respawnPoints[3], { x: 0, z: 0 })
    }
  }
})
