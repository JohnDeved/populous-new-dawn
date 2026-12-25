import assert from 'node:assert/strict'
import test from 'node:test'
import { command, createWorld, setSelection, tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { createGameStore } from '../app/game-store.ts'

// Mission 10, stock training and movement. Keep the attack on the shared queue.
test('a Firewarrior arriving at the Green Tower uses the circle radius even after Load', async () => {
  const w = createWorld(10, 'scalable')
  setSelection(w, [121])
  assert.ok(
    command(
      w,
      w.buildings.find(b => b.id === 98)
    )
  )
  const trained = () =>
    w.units.find(u => u.team === 'blue' && u.kind === 'firewarrior' && u.inside === null)
  for (let turn = 0; turn < 300 && !trained(); turn++) tick(w, 1 / 12)
  const u = trained()
  assert.ok(u)
  const tower = w.buildings.find(b => b.id === 65)
  assert.equal(tower.kind, 'tower')
  assert.equal(tower.team, 'green')

  const far = structuredClone(w)
  setSelection(far, [u.id])
  assert.ok(
    command(
      far,
      far.buildings.find(b => b.id === tower.id)
    )
  )
  tick(far, 1 / 12)
  const outside = far.units.find(v => v.id === u.id).native
  assert.equal(currentPersonOrder(far.buildingOrders, outside).model, 19)
  assert.equal(outside.workTarget, 0)
  assert.equal(Math.abs(outside.x - outside.goalX), 2752)

  setSelection(w, [u.id])
  assert.ok(command(w, { x: 14.1, z: 0 }))
  for (let i = 0; i < 55; i++) tick(w, 1 / 12)
  setSelection(w, [u.id])
  assert.ok(command(w, tower))
  const order = currentPersonOrder(w.buildingOrders, u.native)
  assert.deepEqual([order.model, order.a, u.native.workTarget], [19, 64275, 0])
  let saved
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = value
      return true
    },
  }
  const store = createGameStore(io)
  store.change(current => Object.assign(current, structuredClone(w)))
  assert.ok(await store.saveCheckpoint())
  const reader = createGameStore(io)
  assert.ok(await reader.restoreCheckpoint())
  assert.ok(reader.loadCheckpoint())
  const restored = reader.getWorld()

  for (const world of [w, restored]) {
    tick(world, 1 / 12)
    const p = world.units.find(v => v.id === u.id).native
    // 1,191 is outside the command's 824 but inside the native 2,360.
    assert.deepEqual([p.x, p.y, p.h, p.goalX, p.goalY], [6055, 63802, 125, 4864, 63872])
    assert.equal(p.flags4 & 0x80000, 0x80000)
    assert.equal(p.vehicle, 0)
    assert.equal(p.workTarget, tower.id)
  }
  assert.equal(restored.randomState, w.randomState)
})
