import assert from 'node:assert/strict'
import test from 'node:test'
import { command, select, selectUnit, tick } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { processVaultTask } from '../app/vault.ts'
import { finishLevelStart } from './level-start-fixture.mjs'

const step = w => tick(w, 1 / 12)
const actor = w => w.units.find(u => u.team === 'blue' && u.kind === 'shaman')

function start() {
  const store = createGameStore()
  store.startMission(3)
  const w = finishLevelStart(store.getWorld())
  const vault = w.shrines.find(h => h.kind === 'vault' && h.reward === 'temple')
  select(w, 'shaman')
  assert.equal(command(w, vault), true)
  const u = actor(w)
  for (let n = 0; n < 1150 && u.native.commandPhase !== 4; n++) step(w)
  assert.equal(u.native.commandPhase, 4)
  assert.ok(u.native.flags2 & 0x40000000)
  assert.deepEqual(w.selected, [u.id])
  return { store, w, vault, u }
}

function check(w, locked) {
  const p = actor(w).native
  assert.equal(p.flags4 & 384, locked ? 128 : 256)
  assert.equal(p.flags2 & 65536, locked ? 65536 : 0)
  assert.equal(p.selectionFlags & 128, 0)
  assert.equal(w.selected.includes(p.id), false)
}

test('Mission 3 removes only the Vault Shaman on the first entry visit and restores eligibility on departure', async () => {
  const { store, w, vault, u } = start()
  const brave = w.units.find(b => b.kind === 'brave' && b.team === 'blue' && b.hp > 0)
  selectUnit(w, brave.id, true)
  assert.deepEqual(new Set(w.selected), new Set([u.id, brave.id]))
  step(w)
  check(w, true)
  assert.deepEqual(w.selected, [brave.id])
  const retained = w.selected
  step(w)
  assert.equal(w.selected, retained)
  select(w, 'shaman')
  assert.deepEqual(w.selected, [])
  const phases = new Set()
  let restored
  for (let n = 0; n < 250; n++) {
    const p = u.native
    if (p.commandPhase === 9 && !(p.flags2 & 0x40000000)) break
    check(w, true)
    assert.equal(currentPersonOrder(w.buildingOrders, p).a, vault.id)
    phases.add(p.commandPhase)
    if (p.commandPhase === 5 && !restored) {
      await store.saveCheckpoint()
      assert.equal(store.loadCheckpoint(), true)
      restored = store.getWorld()
      check(restored, true)
      select(restored, 'shaman')
      assert.deepEqual(restored.selected, [])
    }
    step(w)
    if (restored) {
      step(restored)
      assert.deepEqual(actor(restored), u)
    }
  }
  assert.deepEqual([...phases], [4, 5, 6, 7, 8, 9])
  for (const world of [w, restored]) {
    check(world, false)
    select(world, 'shaman')
    assert.deepEqual(world.selected, [u.id])
    assert.equal(world.unlockedTemple, true)
  }
})

test('losing a linked Vault target clears its admission flags without reselecting', () => {
  const { w, vault, u } = start()
  step(w)
  check(w, true)
  vault.model = 0
  assert.equal(processVaultTask(w, u), 1)
  check(w, false)
  select(w, 'shaman')
  assert.deepEqual(w.selected, [u.id])
})
