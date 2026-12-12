import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, tick } from '../app/model.ts'
import { createGameStore, migrateCheckpoint } from '../app/game-store.ts'
import { withCampaignTribe } from '../app/campaign-runtime.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

const yellow = w => w.campaignAIs[2]
const marked = w =>
  w.units.filter(u => u.hp > 0 && u.team === 'yellow' && u.native?.flags4 & 0x40000)
const returns = w => yellow(w).tasks.filter(t => t.flags & 1 && t.type === 5)
const advance = (w, turn) => {
  tick(w, (turn - w.turn) / 12)
  assert.equal(w.turn, turn)
}
const selected = w =>
  w.units.filter(u => u.team === 'yellow' && u.native?.state === 14).map(u => u.id)
const visit = w => withCampaignTribe(w, 2, () => stepComputerTasks(w, 2))

for (const mode of ['classic', 'scalable']) {
  test(
    mode +
      ' Mission 3 Yellow brings thirteen converted Braves back to base through one shared order',
    () => {
      const w = createWorld(3, mode)
      advance(w, 156)
      assert.equal(marked(w).length, 0)
      advance(w, 157)
      assert.deepEqual(
        marked(w).map(u => u.id),
        [mode === 'classic' ? 2495 : 3413]
      )
      advance(w, 253)
      const ids = marked(w).map(u => u.id)
      assert.equal(ids.length, 13)
      assert.equal(returns(w).length, 0)
      advance(w, 254)
      assert.equal(yellow(w).producers.find(p => p.id === 10).attempts, 1)
      assert.deepEqual(
        yellow(w)
          .tasks.filter(t => t.flags & 1)
          .map(t => [t.type, t.phase]),
        [
          [9, 0],
          [0, 8],
          [5, 0],
        ]
      )
      advance(w, 255)
      assert.equal(yellow(w).selectionOwner, 2)
      assert.equal(returns(w)[0].phase, 3)
      advance(w, 258)
      assert.deepEqual(selected(w), ids)
      assert.deepEqual(marked(w), [])
      assert.equal(returns(w)[0].phase, 4)
      assert.equal(yellow(w).commandDelay, 20)
      const restored = migrateCheckpoint(structuredClone(w))
      assert.deepEqual(restored, w)
      for (const world of [w, restored]) {
        advance(world, 261)
        assert.equal(returns(world)[0].phase, 5)
        assert.deepEqual(selected(world), ids)
        const people = ids.map(id => world.units.find(u => u.id === id))
        assert.ok(people.every(u => !currentPersonOrder(world.buildingOrders, u.native)))
        advance(world, 264)
        assert.equal(returns(world)[0].phase, 6)
        assert.equal(yellow(world).selectionOwner, 10)
        assert.deepEqual(selected(world), [])
        const orders = people.map(u => currentPersonOrder(world.buildingOrders, u.native))
        assert.equal(new Set(orders).size, 1)
        const [order] = orders
        assert.deepEqual([order.model, order.a, order.b, order.references], [3, 56960, 21120, 13])
        advance(world, 267)
        assert.equal(returns(world).length, 0)
        assert.equal(order.references, 10)
        advance(world, 318)
        assert.equal(returns(world).length, 0)
        assert.equal(order.references, 3)
        advance(world, 338)
        assert.equal(order.references, 0)
        assert.ok(people.every(u => u.hp > 0 && u.team === 'yellow'))
      }
      assert.deepEqual(restored, w)
    }
  )
}

test('menu Load clears transient selection but preserves the pending Yellow group order', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(3)
  advance(store.getWorld(), 258)
  const ids = selected(store.getWorld())
  assert.equal(ids.length, 13)
  assert.ok(await store.saveCheckpoint())
  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  const w = store.getWorld()
  const group = w.units.filter(u => ids.includes(u.id))
  assert.deepEqual(selected(w), ids)
  assert.ok(group.every(u => !(u.native.selectionFlags & 128)))
  assert.equal(yellow(w).selectionOwner, 2)
  advance(w, 264)
  const orders = group.map(u => currentPersonOrder(w.buildingOrders, u.native))
  assert.equal(new Set(orders).size, 1)
  assert.equal(orders[0]?.references, 13)
  assert.deepEqual([orders[0].model, orders[0].a, orders[0].b], [3, 56960, 21120])
  assert.ok(group.every(u => !(u.native.selectionFlags & 128)))
  assert.deepEqual(w.selected, [])
  assert.equal(yellow(w).selectionOwner, 10)
})

test('type 5 requires a mark, enable bit, no duplicate and five free slots after the response request', () => {
  const loaded = createWorld(3)
  advance(loaded, 253)
  for (const [name, count] of [
    ['ordinary', 1],
    ['disabled', 0],
    ['no mark', 0],
    ['duplicate', 1],
    ['four free', 0],
    ['five free', 1],
  ]) {
    const w = structuredClone(loaded),
      ai = yellow(w)
    if (name === 'disabled') ai.states &= ~32
    if (name === 'no mark') for (const u of marked(w)) u.native.flags4 &= ~0x40000
    if (name === 'duplicate') Object.assign(ai.tasks[3], { type: 5, flags: 1, phase: 3 })
    if (name.endsWith('free')) {
      for (let i = 2; i < (name === 'four free' ? 6 : 5); i++)
        Object.assign(ai.tasks[i], { type: 24, flags: 1 })
    }
    visit(w)
    assert.equal(returns(w).length, count, name)
    if (name === 'duplicate') assert.equal(returns(w)[0].phase, 3)
    assert.equal(ai.producers.find(p => p.id === 10).attempts, 1)
  }
})

test('the selection waits for the owner and consumes current marks, including an unselectable convert', () => {
  const w = createWorld(3)
  advance(w, 254)
  const ai = yellow(w),
    task = returns(w)[0]
  const dispatch = () => {
    ai.cursor = 2
    visit(w)
  }
  ai.selectionOwner = 1
  ai.flags |= 2
  dispatch()
  assert.equal(task.phase, 2)
  assert.equal(ai.selectionOwner, 1)
  assert.equal(marked(w).length, 13)
  ai.flags &= ~2
  ai.selectionOwner = 10
  dispatch()
  assert.equal(task.phase, 3)
  const [lost, blocked] = marked(w)
  lost.native.flags4 &= ~0x40000
  blocked.native.flags2 |= 0x100000
  dispatch()
  assert.equal(task.phase, 4)
  assert.equal(selected(w).length, 11)
  assert.equal(marked(w).length, 0)
  assert.equal(blocked.native.state, 19)
  assert.equal(lost.native.state, 19)
  dispatch()
  dispatch()
  assert.equal(task.phase, 6)
  assert.equal(ai.selectionOwner, 10)
  assert.equal(selected(w).length, 0)
  assert.equal(currentPersonOrder(w.buildingOrders, blocked.native), undefined)
  assert.equal(currentPersonOrder(w.buildingOrders, lost.native), undefined)
})

test('the order reads the current base or falls back to the authored Yellow origin', () => {
  const waiting = createWorld(3, 'scalable')
  advance(waiting, 261)
  assert.equal(returns(waiting)[0].phase, 5)
  assert.equal(yellow(waiting).constructionBase, 0x52de)
  for (const [base, x, y] of [
    [0x5246, 18048, 21120],
    [undefined, 55936, 24704],
  ]) {
    const world = structuredClone(waiting)
    yellow(world).constructionBase = base
    const id = selected(world)[0]
    advance(world, 264)
    const p = world.units.find(u => u.id === id).native
    const order = currentPersonOrder(world.buildingOrders, p)
    assert.deepEqual([order.model, order.a, order.b, order.references], [3, x, y, 13])
  }
})
