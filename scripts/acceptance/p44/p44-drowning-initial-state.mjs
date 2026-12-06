import assert from 'node:assert/strict'
import test from 'node:test'
import { browserPosition, createWorld, supportsFollower, tick } from '../../../app/model.ts'
import { createLivePerson } from '../../../app/live-people.ts'
import { personIsDrowning } from '../../../app/person-update.ts'
test('controlled M1 initial-state comparison at identical unsupported cell', () => {
  for (const [state, height] of [[10, 0], [2, 0], [2, -16]]) {
    const w = createWorld(1)
    const u = w.units.find(v => v.id === 13)
    Object.assign(u, browserPosition({x:3328,y:256}))
    const p = u.native = createLivePerson(w, u)
    Object.assign(p, {state,h:height})
    assert.equal(supportsFollower(w,u),false)
    assert.equal(personIsDrowning(w.land,p),true)
    tick(w,1 / 12)
    assert.deepEqual([u.hp,w.units.includes(u),p.state,p.h,p.life],[0,false,state,height,1000])
    assert.equal(w.effects.filter(f=>f.kind==='splash').length,1)
  }
})
