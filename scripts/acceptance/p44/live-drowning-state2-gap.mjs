import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPosition, createWorld, nativePosition, supportsFollower, tick } from '../../../app/model.ts'
import { createLivePerson } from '../../../app/live-people.ts'
import { personIsDrowning } from '../../../app/person-update.ts'

test('004d5b60: unsupported Brave skips live state-2 drowning descent', () => {
  for (const wet of [false, true]) {
    const w = createWorld(1)
    const u = w.units.find(unit => unit.id === 13)
    assert.deepEqual([u.team, u.kind, u.hp, u.inside], ['blue', 'brave', 50, null])
    if (wet) Object.assign(u, browserPosition({ x: 3328, y: 256 }))
    const p = u.native = createLivePerson(w, u)
    assert.deepEqual([p.model, p.state, p.life, p.vehicle], [2, 10, 1000, 0])
    assert.deepEqual(nativePosition(w, u), wet
      ? { x: 3328, y: 256, h: 0 }
      : { x: 3840, y: -10496, h: 104 })
    assert.equal(supportsFollower(w, u), !wet)
    assert.equal(personIsDrowning(w.land, p), wet)
    tick(w, 1 / 12)
    assert.equal(w.turn, 1)
    assert.deepEqual([u.hp, p.life, p.h, p.state, w.units.some(unit => unit.id === u.id)],
      wet ? [0, 1000, 0, 10, false] : [50, 1000, 104, 19, true])
    assert.deepEqual(w.effects.filter(f => ['splash', 'death'].includes(f.kind))
      .map(f => [f.kind, f.x, f.z, !!f.corpse]),
      wet ? [['splash', 5, -9, false]] : [])
  }
})
