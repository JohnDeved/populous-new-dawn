import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { cast, command, setSelection, supportsFollower, tick } from '../app/model.ts'
import { unitPosition } from '../app/unit-motion.ts'

const braveId = 129

// Native samples taken with every tribe view at x 0, y 0, angle 0, matching
// the view the simulation passes to faceTribe.
const nativeCoordinates = new Map([
  [206, [52480, 40334]],
  [207, [52451, 40305]],
  [214, [52248, 40102]],
  [221, [52212, 39905]],
  [222, [52179, 39882]],
])

const launch = target => {
  const store = createGameStore({ write: async () => true })
  store.startMission(8)
  const w = store.getWorld()
  tick(w, 160 / 12)
  setSelection(w, [braveId])
  command(w, { x: -59, z: 87 })
  tick(w, 30 / 12)
  setSelection(w, [w.units.find(u => u.kind === 'shaman' && u.team === 'blue').id])
  assert.equal(cast(w, 'blast', target), true)
  return { store, w }
}

const visit = world => {
  const u = world.units.find(unit => unit.id === braveId)
  const p = u.flight
  tick(world, 1 / 12)
  if (p.state === 2) {
    assert.equal(u.flight, p)
    assert.equal(u.native, p)
    assert.equal(unitPosition(world, u).y, p.h / 128)
    assert.equal(u.hp, 50)
    assert.equal(p.flags2 & 0x100002, 0x100002)
  } else assert.equal(p.previousState, 2)
  return [p.x, p.y, p.h, p.state, p.life, world.units.includes(u)]
}

const expectTurn = (turn, sample) => {
  if (nativeCoordinates.has(turn))
    assert.deepEqual(sample.slice(0, 2), nativeCoordinates.get(turn), `turn ${turn} native x, y`)
  assert.deepEqual(
    sample.slice(2),
    turn < 222 ? [16 * (206 - turn), 2, 1000, true] : [-256, 3, 0, false],
    `turn ${turn} h, state, life`
  )
}

test('Mission 8 Blast lands the resting Brave in water and drowns the same person across save and load', async () => {
  const { store, w } = launch({ x: -59, z: 85 })
  tick(w, 15 / 12)
  const u = w.units.find(unit => unit.id === braveId)
  const p = u.flight
  assert.ok(p)
  assert.equal(u.native, p)
  assert.equal(p.model, 2)
  assert.deepEqual([p.x, p.y, p.h, p.state], [52480, 40371, 0, 19])
  assert.equal(p.flags2 & 0x80000, 0x80000)
  assert.equal(u.hp, 50)

  for (let turn = 206; turn <= 214; turn++) {
    expectTurn(turn, visit(w))
    assert.equal(u.flight, p)
    assert.equal(u.native, p)
    if (turn === 206) {
      assert.equal(w.sounds.filter(event => event.cue === 17 && event.owner === braveId).length, 1)
      assert.equal(w.effects.filter(f => f.kind === 'splash').length, 1)
    }
  }
  assert.equal(await store.saveCheckpoint(), true)

  const finish = world => Array.from({ length: 8 }, () => visit(world))
  const expected = finish(w)
  expected.forEach((sample, i) => expectTurn(215 + i, sample))
  assert.deepEqual([p.h, p.state, p.previousState, p.life], [-256, 3, 2, 0])
  assert.equal(w.units.includes(u), false)
  assert.equal(
    w.effects.filter(f => f.kind === 'splash').length,
    0,
    'no second splash at the threshold'
  )

  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  const restored = store.getWorld()
  assert.deepEqual(finish(restored), expected)

  store.restart()
  assert.equal(store.getWorld().units.find(unit => unit.id === braveId).flight, undefined)
})

test('Mission 8 dry Blast landing keeps the Brave on supported ground', () => {
  const { w } = launch({ x: -61, z: 87 })
  const u = w.units.find(unit => unit.id === braveId)
  for (let turn = 191; turn <= 202; turn++) tick(w, 1 / 12)
  assert.equal(u.flight, undefined)
  tick(w, 1 / 12)
  const p = u.flight
  assert.ok(p, 'flight starts on turn 203')
  for (let turn = 204; turn <= 206; turn++) {
    tick(w, 1 / 12)
    assert.equal(u.flight, p)
  }
  tick(w, 1 / 12)
  assert.equal(u.flight, undefined)
  assert.equal(u.native, null)
  assert.equal(u.hp, 50)
  assert.equal(supportsFollower(w, u), true)
  assert.ok(w.units.includes(u))
})
