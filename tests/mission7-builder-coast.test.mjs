import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, nativePosition } from '../app/model.ts'
import { advanceGame } from '../app/game-clock.ts'
import { nativeStep, nativeAngle } from '../app/native-math.ts'
import { wrappedPlanarDelta } from '../app/world-coordinates.ts'
import { terrainSupportsPerson } from '../app/person-collision.ts'
import { clearLivePath } from '../app/live-pathfinding.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { setDirectPersonDestination } from '../app/person-routes.ts'
import { deleteCellObject, removeObjectFromCell, setCellObject } from '../app/object-cells.ts'
import { releaseTimberReservation, reserveTimber } from '../app/timber.ts'

function step({ w, clock }) {
  const { turn } = w
  advanceGame(w, clock, 1 / 12)
  assert.equal(w.turn, turn + 1)
}

function start() {
  const state = { w: createWorld(7, 'scalable'), clock: { animationTime: 0, animationFrame: 0 } }
  const { w } = state
  const u = w.units.find(unit => unit.id === 8)
  for (let n = 0; n < 800; n++) {
    step(state)
    const b = u.builder
    if (b?.task === 7 && b.phase === 24 && !b.restart && b.person?.timer === 1023) {
      const p = b.person,
        order = currentPersonOrder(w.buildingOrders, p)
      assert.deepEqual(
        [u.team, order.model, order.a, u.work, u.tree, p.target],
        ['yellow', 6, 1023, 1023, 39, 39]
      )
      return { ...state, u, b, p, order }
    }
  }
  assert.fail('Builder 8 did not start fetching wood for its Tower')
}

// #456 on d91c735e, turn 5819. Reproduce the detached task and lagging
// person coordinates on a current-format order. No old save is loaded.
function shoreline(first, { unlinked = false, retry = false, turning = false } = {}) {
  const state = structuredClone(first)
  const { w, u, p } = state
  const tree = w.trees.find(t => t.id === 146)
  assert.deepEqual([tree.x, tree.z, tree.logs], [-129, -129, 4])
  releaseTimberReservation(w.trees.find(t => t.id === u.tree))
  reserveTimber(tree, 400)
  u.tree = tree.id
  clearLivePath(w, u)
  if (p.flags2 & 0x20000) removeObjectFromCell(w.objectCells, p)
  if (unlinked) setCellObject(w.objectCells, u.id, p)
  else deleteCellObject(w.objectCells, u.id)
  u.native = null
  u.x = -125.13671875
  u.z = -118.47265625
  const goal = { x: 127, z: 127 }
  u.path = [goal]
  Object.assign(p, {
    x: 35578,
    y: 28204,
    h: 0,
    target: 146,
    timer: 1005,
    counter: 187,
    angle: 1934,
    heading: 1934,
    speed: 82,
    recoveryCounter: retry ? 69 : 2,
    motionTimer: 0,
    motionMode: 0,
    flags2: 0x42201004,
    flags4: 0x20000100,
  })
  setDirectPersonDestination(w.motionRoutes, p, nativePosition(w, tree))
  if (turning) {
    p.flags2 |= 128
    p.turnAngle = 1935
  }
  const d = wrappedPlanarDelta(u, goal)
  const next = nativeStep(u, nativeAngle(d.x, d.z), p.speed)
  assert.deepEqual(next, { x: -125.24609375, z: -118.7734375 })
  const terrain = point => {
    const n = nativePosition(w, point)
    const cat = w.land.categories[((n.y & 65535) >>> 9) * 128 + ((n.x & 65535) >>> 9)]
    return [cat, n.h, !!terrainSupportsPerson(cat, n)]
  }
  assert.deepEqual(
    [terrain(u), terrain(next), terrain(goal)],
    [
      [10, 0, true],
      [10, 0, false],
      [0, 73, true],
    ]
  )
  return { ...state, tree }
}

function checkStep(state) {
  const { w, u, p, b, order, tree } = state
  const rng = w.randomState,
    reserved = tree.reservations
  step(state)
  assert.deepEqual([u.x, u.z, u.path.length], [-125.4609375, -118.35546875, 1])
  assert.equal(u.native, p)
  assert.equal(w.objectCells.objects.get(u.id), p)
  assert.ok(p.flags2 & 0x20000)
  assert.equal(w.objectCells.heads[7109], u.id)
  assert.equal(currentPersonOrder(w.buildingOrders, p), order)
  assert.equal(u.builder, b)
  assert.deepEqual(
    [b.task, b.phase, p.timer, p.counter, p.goalX, p.goalY, p.target],
    [7, 24, 1004, 188, 34560, 30976, 146]
  )
  assert.deepEqual(
    [p.heading, p.angle, u.cargo, tree.logs, tree.reservations, w.randomState],
    [1425, 1935, 0, 4, reserved, rng]
  )
  assert.equal(w.pathfinding.people.has(u.id), false)
}

test('M7 Fetch steers at a blocked coastal step, times out and searches again without remote timber', () => {
  const state = shoreline(start())
  const { w, u, p, b, order, tree } = state
  checkStep(state)
  assert.deepEqual([p.recoveryCounter, p.motionMode, p.motionTimer, p.flags2 >>> 31], [3, 1, 3, 0])
  for (let left = 1003; left >= 0; left--) {
    step(state)
    assert.equal(p.timer, left)
    assert.equal(b.phase, left ? 24 : 50)
    assert.equal(p.target, 146)
    assert.equal(u.cargo, 0)
  }
  assert.equal(tree.logs, 4)
  assert.equal(tree.reservations, 0)
  for (let n = 0; n < 100 && b.phase === 50; n++) step(state)
  assert.equal(b.phase, 17)
  for (let n = 0; n < 16 && b.phase === 17; n++) step(state)
  assert.deepEqual([b.task, b.phase, p.target, u.cargo], [7, 24, 39, 0])
  assert.equal(currentPersonOrder(w.buildingOrders, p), order)
})

test('M7 builder retry consumes the movement flag and respects explicit turning', () => {
  const first = start()
  for (const turning of [false, true]) {
    const state = shoreline(first, { retry: true, turning })
    const { w, u, p, order } = state
    checkStep(state)
    assert.equal(p.recoveryCounter, 70)
    assert.equal(p.flags2 >>> 31, 1)
    step(state)
    assert.equal(p.flags2 >>> 31, 0)
    assert.equal(!!(p.flags2 & 128), turning)
    assert.equal(w.pathfinding.people.get(u.id), turning ? undefined : p)
    assert.deepEqual([p.timer, p.counter, p.goalX, p.goalY], [1003, 189, 34560, 30976])
    assert.equal(currentPersonOrder(w.buildingOrders, p), order)
  }
})

test('a registered but unlinked M7 builder rejoins its cell before steering', () => {
  checkStep(shoreline(start(), { unlinked: true }))
})
