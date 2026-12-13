import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, tick } from '../app/model.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { animateLiveObjects } from '../app/live-people.ts'

test('unsealed Mission 21 first fault launches both Volcano children and restores an airborne burst', () => {
  const w = createWorld(21)
  const flights = world => world.effects.filter(f => f.volcanoFlight)
  const snapshot = world => ({
    seed: world.randomState,
    turn: world.turn,
    flights: flights(world).map(f => [f.id, f.x, f.z, f.height, f.volcanoFlight]),
    trails: world.effects
      .filter(f => f.volcanoTrail)
      .map(f => [f.id, f.x, f.z, f.height, f.animation.object]),
  })
  while (w.turn < 1952) tick(w, 1 / 12)
  assert.equal(w.effects.find(f => f.volcano).volcano.remaining, 160)
  while (w.turn < 2112 && !flights(w).length) tick(w, 1 / 12)
  assert.ok(flights(w).length, 'First fault must launch a moving Volcano child')
  const seen = new Set()
  let samples = 0
  const restored = migrateCheckpoint(structuredClone(w))
  assert.deepEqual(snapshot(restored), snapshot(w))
  while (w.turn < 2150) {
    const active = flights(w).filter(f => !f.volcanoFlight.landed)
    const previous = active.map(f => [f, f.x, f.z])
    for (const f of active) {
      seen.add(f.volcanoFlight.model)
      assert.equal(f.animation.draw, 29)
      assert.equal(f.animation.object, f.volcanoFlight.model === 7 ? 1120 : 1248)
    }
    const retired = flights(w).filter(f => f.volcanoFlight.landed)
    const next = w.nextId
    for (const world of [w, restored]) {
      animateLiveObjects(world)
      tick(world, 1 / 12)
    }
    assert.deepEqual(snapshot(restored), snapshot(w))
    for (const [f, x, z] of previous) {
      const p = f.volcanoFlight
      assert.ok(f.x !== x || f.z !== z)
      if (!p.landed) samples++
      assert.equal(
        w.effects.filter(t => t.id >= next && t.volcanoTrail === f.id).length,
        p.landed ? 0 : 4
      )
    }
    for (const f of retired) assert.ok(!w.effects.includes(f))
  }
  assert.deepEqual(seen, new Set([7, 8]))
  assert.ok(samples > 0)
  assert.equal(flights(w).length, 0)
  assert.ok(!w.effects.some(f => f.volcanoTrail))
})

import { launchVolcanoChild, visitVolcanoChild } from '../app/volcano-flight.ts'
import { emitVolcanoChild } from '../app/live-volcano.ts'

test('original seed zero crosses the seam and the four trail points truncate signed halves', () => {
  const game = { randomState: 0 }
  const p = launchVolcanoChild(game, { x: 65512, y: 5, h: 205 }, false)
  assert.deepEqual([p.dx, p.dh, p.dy, game.randomState], [-19, 290, 95, 2936660258])
  const trails = []
  assert.ok(
    visitVolcanoChild(
      p,
      () => 463,
      ({ x, y, h }) => trails.push([x, y, h]),
      () => assert.fail('equality is airborne')
    )
  )
  assert.deepEqual([p.x, p.y, p.h, p.landed], [65493, 100, 463, false])
  assert.deepEqual(trails, [
    [65502, 53, 334],
    [65511, 6, 189],
    [65520, 65495, 28],
    [65529, 65448, -149],
  ])
  const contacts = []
  assert.ok(
    visitVolcanoChild(
      p,
      () => 700,
      () => assert.fail(),
      hit => contacts.push(hit)
    )
  )
  assert.deepEqual(contacts, [{ x: 65474, y: 195, h: 700 }])
  assert.equal(
    visitVolcanoChild(
      p,
      () => assert.fail(),
      () => assert.fail(),
      () => assert.fail()
    ),
    false
  )
})

test('model 8 trail offsets last one visit and contact smoke keeps its normal lifetime', () => {
  const w = createWorld(21)
  emitVolcanoChild(w, 'blue', { x: 1024, y: 2048, h: 1000 }, true)
  const child = w.effects.find(f => f.volcanoFlight)
  tick(w, 1 / 12)
  const trails = w.effects.filter(f => f.volcanoTrail === child.id)
  assert.deepEqual(
    trails.map(f => f.animation.f1),
    [0, 4, 8, 12]
  )
  tick(w, 1 / 12)
  assert.ok(trails.every(t => !w.effects.includes(t)))
  for (let i = 0; i < 60 && !child.volcanoFlight.landed; i++) tick(w, 1 / 12)
  assert.equal(child.volcanoFlight.landed, true)
  const smoke = w.effects.find(
    f => f.animation?.object === 1224 && !f.volcanoTrail && f.turnsRemaining === 16
  )
  assert.ok(smoke)
  const wave = w.effects.find(f => f.wave?.scatter)
  assert.deepEqual(
    [wave.wave.remaining, wave.wave.maxRadius, wave.wave.horizontal, wave.wave.vertical],
    [3, 5, 140, 98]
  )
  for (let i = 0; i < 15; i++) tick(w, 1 / 12)
  assert.ok(w.effects.includes(smoke))
  tick(w, 1 / 12)
  assert.ok(!w.effects.includes(smoke))
})
