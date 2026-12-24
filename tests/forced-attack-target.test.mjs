import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

function advance(w, turn) {
  for (let t = w.turn; t < turn; t++) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
}

function attackSlots(w) {
  const shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman' && u.hp > 0)
  const attackers = w.units.filter(u => u.team === 'green')
  assert.equal(attackers.length, 7)
  return attackers.map(u => {
    const p = u.native
    const order = currentPersonOrder(w.buildingOrders, p)
    assert.equal(order.model, 28)
    assert.equal(order.a, shaman.id)
    assert.equal(u.target, shaman.id)
    return [u.id, p.commands[p.commandCursor]]
  })
}

test('Mission 4 retries once, then retains the same Shaman orders through Save and Load', async () => {
  let saved
  const io = {
    write: async (_, value) => {
      saved = structuredClone(value)
      return true
    },
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
  }
  const store = createGameStore(io)
  store.startMission(4)
  const w = store.getWorld()
  // Supply the kill threshold. Let the campaign set up the actual 32-turn retry.
  w.killCredits[0][3] = 11
  advance(w, 63)
  const first = attackSlots(w)
  assert.ok(w.manaTribes[3].flags2 & 0x400)
  advance(w, 64)
  const retried = attackSlots(w)
  assert.notDeepEqual(retried, first)
  assert.equal(w.manaTribes[3].flags2 & 0x400, 0)
  advance(w, 79)
  assert.ok(await store.saveCheckpoint(false))
  const restored = createGameStore(io)
  assert.ok(await restored.restoreCheckpoint())
  assert.ok(restored.loadCheckpoint())

  for (const world of [w, restored.getWorld()]) {
    assert.equal(world.turn, 79)
    assert.deepEqual(attackSlots(world), retried)
    for (const turn of [80, 96]) {
      advance(world, turn)
      assert.deepEqual(attackSlots(world), retried, `stable orders at ${turn}`)
      assert.equal(world.manaTribes[3].flags2 & 0x4c0, 0xc0)
    }
  }
})
