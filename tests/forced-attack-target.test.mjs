import assert from 'node:assert/strict'
import test from 'node:test'
import { campaignCommand, stepForcedCampaignAttack } from '../app/campaign-command-runtime.ts'
import { withCampaignTribe } from '../app/campaign-runtime.ts'
import { createGameStore } from '../app/game-store.ts'
import { createLivePerson } from '../app/live-people.ts'
import { createWorld, tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { removeLivePerson } from '../app/world-tasks.ts'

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

const unrelated = 0x80000102
const pointMode = 0x80000142
const shamanMode = 0x800001c2

// One Red survivor, no elapsed object visits. Exercise the opcode and periodic
// caller separately from the army's movement, like the supplied CPU records.
function remnant() {
  const w = createWorld(8)
  const warrior = w.units.find(u => u.team === 'red' && u.kind === 'warrior')
  const shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
  const others = w.units.filter(u => u.team === 'red' && u !== warrior)
  for (const u of others) removeLivePerson(w, u)
  const [, state] = w.manaTribes
  state.flags2 = unrelated
  function command(on) {
    withCampaignTribe(w, 1, () => campaignCommand(w, 1221, [on ? 1022 : 1023]))
  }
  function visit(turn) {
    w.turn = turn
    withCampaignTribe(w, 1, () => stepForcedCampaignAttack(w))
  }
  return { w, warrior, shaman, state, command, visit }
}

test('forced attack changes mode once per Shaman transition and respects the explicit retry', () => {
  const { w, warrior, shaman, state, command, visit } = remnant()
  const { hp } = shaman
  function check(mode, slot) {
    assert.equal(state.flags2, mode)
    const p = warrior.native
    assert.equal(p.commands[p.commandCursor], slot)
    assert.equal(w.buildingOrders.cursor, slot + 1)
    const order = currentPersonOrder(w.buildingOrders, p)
    assert.equal(order.references, 1)
    if (slot > 1) assert.equal(w.buildingOrders.records[slot - 1].references, 0)
    if (mode & 0x80) {
      assert.equal(order.model, 28)
      assert.equal(order.a, shaman.id)
      assert.equal(warrior.target, shaman.id)
    } else {
      assert.equal(order.model, 3)
      assert.equal(warrior.target, null)
    }
  }

  command(true)
  check(shamanMode, 1)
  visit(16)
  visit(32)
  shaman.hp = 0
  visit(47)
  check(shamanMode, 1)
  visit(48)
  check(pointMode, 2)
  visit(64)
  check(pointMode, 2)
  shaman.hp = hp
  visit(80)
  check(shamanMode, 3)
  state.flags2 += 0x400
  visit(96)
  check(shamanMode, 4)
  visit(112)
  check(shamanMode, 4)
  command(false)
  shaman.hp = 0
  visit(128)
  check(unrelated + 0x80, 4)
})

test('fallback attack clears stale mode and coalesces simultaneous retry and target change', () => {
  const { w, warrior, shaman, state, command, visit } = remnant()
  const { hp } = shaman
  shaman.hp = 0
  state.flags2 += 0x80
  command(true)
  assert.equal(state.flags2, pointMode)
  assert.equal(currentPersonOrder(w.buildingOrders, warrior.native).model, 3)
  state.flags2 += 0x400
  visit(16)
  assert.equal(state.flags2, pointMode + 0x400)
  assert.equal(w.buildingOrders.cursor, 2)
  shaman.hp = hp
  visit(32)
  assert.equal(state.flags2, shamanMode)
  assert.equal(w.buildingOrders.cursor, 3)
  assert.equal(currentPersonOrder(w.buildingOrders, warrior.native).a, shaman.id)
  shaman.hp = 0
  state.flags2 += 0x400
  state.active = false
  visit(64)
  state.active = true
  state.defeatTimer = 1
  visit(96)
  assert.equal(state.flags2, shamanMode + 0x400)
  assert.equal(w.buildingOrders.cursor, 3)
})

test('a change to point orders preserves a pending retry without scheduling another', () => {
  const { w, shaman, state, command, visit } = remnant()
  command(true)
  state.flags2 += 0x400
  shaman.hp = 0
  visit(16)
  assert.equal(state.flags2, pointMode + 0x400)
  assert.equal(w.buildingOrders.cursor, 3)
  visit(32)
  assert.equal(state.flags2, pointMode)
  assert.equal(w.buildingOrders.cursor, 4)
  visit(64)
  assert.equal(state.flags2, pointMode)
  assert.equal(w.buildingOrders.cursor, 4)
})

test('an empty or ineligible army and a full classic pool leave target mode unchanged', () => {
  for (const present of [true, false]) {
    for (const reason of ['empty', 'dead', 'blocked', 'full']) {
      const { w, warrior, shaman, state, command, visit } = remnant()
      if (!present) {
        shaman.hp = 0
        state.flags2 += 0x80
      }
      if (reason === 'empty') removeLivePerson(w, warrior)
      if (reason === 'dead') warrior.hp = 0
      if (reason === 'blocked') {
        warrior.native = createLivePerson(w, warrior)
        warrior.native.state = 20
      }
      if (reason === 'full') {
        assert.ok(!w.buildingOrders.scalable)
        for (const order of w.buildingOrders.records) order.references = 1
      }
      const expected = present ? pointMode : shamanMode
      const { cursor } = w.buildingOrders
      command(true)
      assert.equal(state.flags2, expected, reason)
      state.flags2 += 0x400
      visit(32)
      assert.equal(state.flags2, expected, reason)
      assert.equal(w.buildingOrders.cursor, cursor, reason)
    }
  }
})
