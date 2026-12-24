import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { spellPaymentType } from '../app/spell-casting.ts'

const matakTribe = 3
const chumaraTribe = 2
const alive = (w, team) => w.units.filter(u => u.team === team && u.hp > 0)
const jobs = (w, owner) => w.campaignAIs[owner].tasks.filter(t => t.flags & 1)
const signatures = (w, owner) => jobs(w, owner).map(t => [t.type, t.phase, t.requested])
const convert = w => jobs(w, matakTribe).find(t => t.type === 2)
const stock = w => w.manaWorld.spells.map(s => [s.available, s.stocks[17]])
const casts = w => w.spellCasts.map(counts => counts[17])

test('Mission 6 Matak queues, walks and pays mana for an unmarked Convert Wild', async () => {
  const store = createGameStore({ read: async () => null, write: async () => true })
  store.startMission(6)
  const w = store.getWorld()
  const shaman = alive(w, 'green').find(u => u.kind === 'shaman')
  const advance = turn => {
    while (w.turn < turn) tick(w, 1 / 12)
  }

  // Compare the same stock turn boundaries as the unchanged game in #1450.
  advance(61)
  assert.deepEqual(signatures(w, matakTribe), [[0, 0, 4]])
  advance(62)
  assert.deepEqual(signatures(w, chumaraTribe), [[0, 0, 4]])
  advance(125)
  assert.deepEqual(signatures(w, matakTribe), [
    [0, 8, 4],
    [0, 0, 1],
  ])
  advance(126)
  assert.deepEqual(signatures(w, chumaraTribe), [
    [0, 8, 4],
    [0, 0, 7],
  ])

  advance(188)
  const matak = w.campaignAIs[matakTribe]
  const chumara = w.campaignAIs[chumaraTribe]
  const balances = w.manaTribes[matakTribe]
  const start = { x: shaman.x, z: shaman.z }
  const startingStock = stock(w)
  const wild = new Set(alive(w, 'wild').map(u => u.id))
  const green = new Set(alive(w, 'green').map(u => u.id))
  assert.equal(wild.size, 172)
  assert.equal(matak.states & 4, 4)
  assert.equal(matak.flags & 0x60, 0x20)
  assert.deepEqual(signatures(w, matakTribe), [
    [0, 8, 4],
    [0, 8, 1],
  ])
  assert.equal(shaman.native.computerAssignment, 0)
  assert.deepEqual(startingStock[matakTribe], [4, 0])
  assert.equal(
    spellPaymentType(
      w.manaWorld.gameFlags,
      w.castingTribes[matakTribe].flags,
      w.manaWorld.spells[matakTribe],
      17
    ),
    0
  )

  const before = [balances.mana, balances.available]
  advance(189)
  assert.deepEqual(signatures(w, matakTribe), [
    [0, 8, 4],
    [0, 8, 1],
    [2, 0, 0],
  ])
  assert.deepEqual([balances.mana, balances.available], before)
  assert.deepEqual(casts(w), [0, 0, 0, 0])

  // Follow the normal round-robin until the same Shaman owns the move order.
  const phases = new Set([0])
  while (w.turn < 240 && convert(w)?.phase !== 8) {
    tick(w, 1 / 12)
    const task = convert(w)
    assert.ok(task)
    phases.add(task.phase)
    if (task.phase === 2) assert.equal(task.target, 0x71e9)
  }
  assert.deepEqual([...phases], [0, 2, 4, 5, 6, 7, 8])
  assert.equal(matak.flags & 0x60, 0x20)
  assert.equal(w.spellScans[matakTribe].wildTarget, undefined)
  assert.equal(currentPersonOrder(w.buildingOrders, shaman.native)?.model, 3)
  assert.notDeepEqual({ x: shaman.x, z: shaman.z }, start)
  assert.deepEqual(casts(w), [0, 0, 0, 0])

  // Use the current scalable campaign session Save and Load at the pending move.
  assert.equal(await store.saveCheckpoint(), true)
  assert.equal(store.loadCheckpoint(), true)
  const restored = store.getWorld()
  assert.notEqual(restored, w)
  assert.equal(restored.turn, w.turn)
  assert.deepEqual(restored.campaignAIs[matakTribe], matak)
  const advanceBoth = turn => {
    while (w.turn < turn) {
      tick(w, 1 / 12)
      tick(restored, 1 / 12)
    }
  }

  advanceBoth(267)
  assert.deepEqual(casts(w), [0, 0, 0, 0])
  assert.equal(alive(w, 'wild').length, wild.size)
  assert.equal(balances.mana, 32695)
  advanceBoth(268)
  assert.deepEqual(casts(w), [0, 0, 0, 1])
  const shot = w.projectiles.find(p => p.spell === 'convertWild')
  assert.deepEqual([shot?.team, shot?.caster, shot?.phase], ['green', shaman.id, 'windup'])
  assert.deepEqual(shot.target, { x: -31, z: -121 })
  assert.equal(alive(w, 'wild').length, wild.size, 'allocation is not conversion')
  assert.equal(balances.mana, 22744, '10,000 mana paid, plus 49 regular income')
  assert.deepEqual(stock(w), startingStock)

  advanceBoth(289)
  const recruits = alive(w, 'green').filter(u => !green.has(u.id))
  assert.equal(recruits.length, 2)
  assert.ok(recruits.every(u => u.kind === 'brave' && u.native.flags4 & 0x40000))
  assert.equal([...wild].filter(id => !w.objectCells.objects.has(id)).length, 2)
  assert.equal(alive(w, 'wild').length, wild.size - recruits.length)
  assert.deepEqual(casts(w), [0, 0, 0, 1])
  assert.equal(convert(w), undefined)
  assert.equal(convert(restored), undefined)
  assert.deepEqual(restored.manaTribes, w.manaTribes)
  assert.deepEqual(casts(restored), casts(w))
  assert.deepEqual(alive(restored, 'green'), alive(w, 'green'))

  assert.equal(chumara.flags & 0x40, 0x40, "Chumara's existing override remains untouched")
  assert.equal(chumara.coordinateLatch, 0xb69a)
  assert.ok(!jobs(w, chumaraTribe).some(t => t.type === 2))
  assert.equal(w.spellScans[chumaraTribe].wildTarget, undefined)
  assert.deepEqual(stock(w), startingStock)
})
