import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, cast, createGift, tick } from '../app/model.ts'
import { SPELLS } from '../app/world-rules.ts'
import { spellButton } from '../app/spell-button.ts'
import { beginCast } from '../app/spell-casting.ts'
import { createGameStore } from '../app/game-store.ts'
import { encodeCheckpoint } from '../app/clearance-checkpoint-codec.ts'

const model = SPELLS.find(spec => spec.id === 'bridge').model
const caster = w => w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
const markers = w =>
  spellButton({
    model, permanent: false, charging: false, hovered: false, selected: false,
    stock: w.shots.bridge, gifts: w.giftStocks ? (w.giftStocks.bridge ?? 0) : w.giftCounts.bridge,
    progress: 0,
  }).sprites.slice(0, 4).map(s => s.id)

function withGift() {
  const w = createWorld()
  w.shots.bridge = 4
  w.giftCounts.bridge = 1
  w.giftStocks.bridge = 1
  return w
}

test('human spending debits only active gift stock; generic allocation preserves it', () => {
  for (const scripted of [false, true]) {
    const w = withGift()
    assert.deepEqual(markers(w), [65, 54, 54, 54])
    const u = caster(w)
    const n = w.projectiles.length
    if (scripted) beginCast(w, u, 'bridge', u)
    else assert.equal(cast(w, 'bridge', u), true)
    assert.equal(w.shots.bridge, 3)
    assert.equal(w.giftCounts.bridge, 1)
    assert.equal(w.giftStocks.bridge, Number(scripted))
    assert.equal(w.projectiles.length, n + 1)
    assert.deepEqual(markers(w), [scripted ? 65 : 54, 54, 54, 66])
  }
})

test('paused, invalid, empty, paid and ordinary control paths do not debit a gift marker', () => {
  const paused = withGift()
  paused.paused = true
  assert.equal(cast(paused, 'bridge', caster(paused)), false)
  assert.equal(paused.giftStocks.bridge, 1)
  const rejected = withGift()
  assert.equal(cast(rejected, 'bridge', { x: 100, z: 100 }), false)
  assert.equal(rejected.giftStocks.bridge, 1)
  const empty = withGift()
  empty.shots.bridge = 0
  assert.equal(cast(empty, 'bridge', caster(empty)), false)
  assert.equal(empty.giftStocks.bridge, 1)
  const paid = withGift()
  paid.shots.bridge = 0
  paid.manaWorld.spells[0].available |= 1 << model
  paid.castingTribes[0].flags &= ~8
  const p = caster(paid)
  const mana = paid.manaTribes[0].available
  beginCast(paid, p, 'bridge', p)
  assert.ok(paid.manaTribes[0].available < mana)
  assert.equal(paid.giftStocks.bridge, 1)
  const ordinary = withGift()
  ordinary.giftStocks.bridge = 0
  assert.ok(cast(ordinary, 'bridge', caster(ordinary)))
  assert.equal(ordinary.giftStocks.bridge, 0)
})

test('live gift payout advances active and historical nibbles independently at full normal stock', () => {
  for (const before of [0, 15]) {
    const w = withGift()
    w.giftStocks.bridge = before
    w.gifts.push(createGift(w, 'bridge', caster(w)))
    for (let i = 0; i < 82; i++) tick(w, 1 / 12)
    assert.equal(w.giftCounts.bridge, 2)
    assert.equal(w.giftStocks.bridge, Math.min(15, before + 1))
    assert.equal(w.shots.bridge, 4)
    assert.equal(w.gifts.length, 0)
  }
})

test('the public store saves and reloads active, missing and malformed gift stock separately', async () => {
  let persisted
  const io = { read: async () => ({ checkpoint: persisted, completed: [] }), write: async (_, w) => (persisted = w, true) }
  const store = createGameStore(io)
  store.getWorld().giftCounts.bridge = 3
  store.getWorld().giftStocks.bridge = 0
  assert.equal(await store.saveCheckpoint(), true)
  const loaded = createGameStore(io)
  assert.equal(await loaded.restoreCheckpoint(), true)
  assert.equal(loaded.loadCheckpoint(), true)
  assert.equal(loaded.getWorld().giftCounts.bridge, 3)
  assert.equal(loaded.getWorld().giftStocks.bridge, 0)
  delete store.getWorld().giftStocks
  assert.equal(await store.saveCheckpoint(), true)
  const legacy = createGameStore(io)
  assert.equal(await legacy.restoreCheckpoint(), true)
  assert.equal(legacy.loadCheckpoint(), true)
  assert.equal(Object.hasOwn(legacy.getWorld(), 'giftStocks'), false)
  assert.equal(legacy.getWorld().giftCounts.bridge, 3)
  for (const bad of [null, [], { bridge: 16 }, { other: 2 }]) {
    persisted = encodeCheckpoint(createWorld(1, 'scalable'))
    persisted.world.giftStocks = bad
    const invalid = createGameStore(io)
    assert.equal(await invalid.restoreCheckpoint(), false)
    assert.equal(invalid.getCheckpointReadStatus(), 'incompatible')
  }
})
