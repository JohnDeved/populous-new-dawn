import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { harvestAssignedTree } from '../app/live-construction-runtime.ts'
import { browserPosition, createWorld } from '../app/model.ts'
import { attachTornadoTimber } from '../app/tornado-timber.ts'
import { stepTornadoTimber } from '../app/tornado-runtime.ts'
import { seamPickup, timberSample } from './support/tornado-timber.mjs'

test('the last particle selects the western log across the seam; the released timber moves on visit 20', () => {
  const { w, tree, other, fx } = seamPickup()
  assert.deepEqual([fx.tornado.x & 65535, fx.tornado.y & 65535], [1, 12544])
  const tail = fx.tornado.particles.at(-1)
  assert.deepEqual([tail.x & 65535, tail.y & 65535], [65495, 12476])
  assert.equal(other.timberMotion, undefined)
  assert.deepEqual(
    [tree.timberMotion.tornadoId, tree.timberMotion.phase, w.randomState],
    [1839, 0, 2209005810]
  )
  for (let visit = 0; visit < 19; visit++) stepTornadoTimber(w, tree)
  let { x, y, h, phase, backlink } = timberSample(w, tree)
  assert.deepEqual([x, y, h, phase, backlink], [128, 12339, 1486, 19, 1839])
  stepTornadoTimber(w, tree)
  const flight = timberSample(w, tree)
  assert.deepEqual(
    [flight.x, flight.y, flight.h, flight.phase, flight.backlink, flight.heading, flight.velocity],
    [398, 12037, 1882, 20, 0, 147, { x: 134, y: 166, z: -150 }]
  )
  for (let visit = 20; visit < 29; visit++) stepTornadoTimber(w, tree)
  const ground = timberSample(w, tree)
  assert.deepEqual(
    [
      ground.x,
      ground.y,
      ground.h,
      ground.state,
      ground.phase,
      ground.flags4,
      ground.life,
      ground.wood,
    ],
    [2622, 9525, 100, 4, 0, 0x20000000, -700, 100]
  )
  assert.equal(w.effects.filter(f => f.sprite?.sequence === 'blastTrail').length, 1)
  stepTornadoTimber(w, tree)
  assert.deepEqual(timberSample(w, tree), ground)
})

test('a live backlink holds; descent can acquire a link without restarting the spiral', () => {
  const { w, tree, fx } = seamPickup()
  const second = { ...fx, id: 1840, tornado: structuredClone(fx.tornado) }
  w.effects.push(second)
  stepTornadoTimber(w, tree)
  attachTornadoTimber(w, tree, second.id)
  assert.equal(tree.timberMotion.tornadoId, fx.id)
  for (let i = 1; i < 20; i++) stepTornadoTimber(w, tree)
  assert.equal(tree.timberMotion.tornadoId, undefined)
  attachTornadoTimber(w, tree, second.id)
  assert.equal(tree.timberMotion.phase, 20)
  for (let visit = 0; visit < 80 && tree.flags4 & 0x400; visit++) {
    stepTornadoTimber(w, tree)
    if (tree.flags4 & 0x400) assert.equal(tree.timberMotion.flags2 & 0x4000, 0)
  }
  assert.equal(tree.flags4 & 0x400, 0)
  assert.equal(tree.timberMotion.tornadoId, second.id)
  assert.equal(tree.timberMotion.phase, 0)
  attachTornadoTimber(w, tree, fx.id)
  assert.equal(tree.flags4 & 0x400, 0)
  second.duration = 0
  attachTornadoTimber(w, tree, fx.id)
  stepTornadoTimber(w, tree)
  assert.equal(tree.timberMotion.phase, 1)
  assert.equal(tree.timberMotion.tornadoId, fx.id)
})

test('wet landing retires on the following scenery visit', () => {
  const { w, tree } = seamPickup()
  stepTornadoTimber(w, tree)
  w.land.heights.fill(0)
  w.land.categories.fill(1)
  w.land.walkMasks[0].fill(0)
  for (let visit = 1; visit < 30; visit++) stepTornadoTimber(w, tree)
  assert.deepEqual(
    [tree.timberMotion.state, tree.timberMotion.phase, tree.timberMotion.h, tree.logs],
    [2, 0, 0, 1]
  )
  assert.equal(stepTornadoTimber(w, tree), true)
  assert.equal(tree.logs, 0)
})

test('a reached Brave can harvest a log from its new cell while it is carried', () => {
  const { w, tree } = seamPickup()
  const brave = createWorld().units.find(u => u.kind === 'brave' && u.team === 'blue')
  Object.assign(brave, { tree: tree.id, cargo: 0, native: null, path: [], fight: null })
  for (let visit = 0; visit < 3; visit++) {
    stepTornadoTimber(w, tree)
    assert.ok(tree.timberMotion.tornadoId)
    Object.assign(brave, { x: tree.x, z: tree.z })
    harvestAssignedTree(w, brave, undefined, true)
  }
  assert.equal(brave.cargo, 1)
  assert.equal(tree.logs, 0)
  assert.ok(!w.trees.includes(tree))
})

test('a current checkpoint keeps loose timber motion and rejects malformed replacement data', async () => {
  const store = createGameStore(),
    w = store.getWorld()
  const tree = {
    id: w.nextId++,
    model: 11,
    logs: 1,
    authoredSlot: null,
    sceneryBirth: 'loose-log',
    ...browserPosition({ x: 8192, y: 8192 }),
  }
  w.trees.push(tree)
  attachTornadoTimber(w, tree, w.nextId++)
  // The retired parent still has a backlink. Its next visit must perform the lost-parent release.
  tree.timberMotion.flags2 |= 0x4000
  tree.timberMotion.phase = 4
  await store.saveCheckpoint()
  const valid = structuredClone(tree)
  delete tree.timberMotion.tornadoId
  await assert.rejects(store.saveCheckpoint(), /incompatible/i)
  tree.timberMotion.tornadoId = valid.timberMotion.tornadoId
  tree.timberMotion.velocity.z = NaN
  await assert.rejects(store.saveCheckpoint(), /incompatible/i)
  assert.equal(store.loadCheckpoint(), true)
  assert.deepEqual(
    store.getWorld().trees.find(t => t.id === tree.id),
    valid
  )
  const loaded = store.getWorld()
  const carried = loaded.trees.find(t => t.id === tree.id)
  stepTornadoTimber(loaded, carried)
  assert.equal(carried.timberMotion.tornadoId, undefined)
  assert.equal(carried.timberMotion.flags2 & 0x4000, 0)
  assert.notDeepEqual(carried.timberMotion.velocity, valid.timberMotion.velocity)
  store.restart()
  assert.ok(store.getWorld().trees.every(t => !t.timberMotion))
})
