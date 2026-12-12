import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

test('Mission 7: earn the crossing, worship at the Vault and retain Invisibility after spending it', async () => {
  const api = await loadSceneFixture()
  const { SPELLS } = await import('../app/world-rules.ts')
  const { rightClickSpellCharging } = await import('../app/spell-charging.ts')
  const { wrappedDistance } = await import('../app/world-coordinates.ts')
  const { spellHudVisibility } = await import('../app/spell-visibility.ts')
  const w = api.createWorld(7),
    c = { animationFrame: 0, animationTime: 0 }
  const tick = () => api.advanceGame(w, c, 1 / 12)
  const until = t => {
    while (w.turn < t) tick()
    assert.equal(w.turn, t)
  }
  const shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
  const vault = w.shrines.find(s => s.triggerSlot === 2)
  const spell = id => SPELLS.find(s => s.id === id)
  const focus = id => rightClickSpellCharging(w, spell(id), { ctrlKey: true, shiftKey: false })
  const state = () => [
    w.manaWorld.spells[0].available,
    w.shots.invisibility,
    w.giftStocks.invisibility ?? 0,
    w.giftCounts.invisibility,
    spellHudVisibility(w, spell('invisibility')),
  ]
  const move = (x, z) => {
    const target = { x, z },
      limit = w.turn + 175
    assert.ok(api.command(w, target))
    while (w.turn < limit && wrappedDistance(shaman, target) > 1.3) tick()
    assert.ok(shaman.hp > 0 && wrappedDistance(shaman, target) <= 1.3)
  }
  until(120)
  const mask = w.manaWorld.spells[0].available
  assert.deepEqual(state(), [mask, 0, 0, 0, 'undiscovered'])
  focus('convertWild')
  until(364)
  assert.ok(api.cast(w, 'convertWild', { x: -63, z: 19 }))
  until(424)
  assert.equal(w.units.filter(u => u.kind === 'brave' && u.team === 'blue').length, 6)
  focus('bridge')
  api.select(w, 'shaman')
  for (const [x, z] of [
    [-73, 19],
    [-77, 23],
    [-81, 27],
  ])
    move(x, z)
  for (let z = 35; z <= 115; z += 8) move(-81, z)
  until(4140)
  assert.ok(api.cast(w, 'bridge', { x: -89, z: 125 }))
  until(4260)
  api.select(w, 'shaman')
  move(-89, 125)
  for (let z = -123; z <= -67; z += 8) move(-89, z)
  for (const x of [-97, -105, -113, -121, 127, 119, 111, 103, 97]) move(x, -67)
  assert.equal(w.turn, 4889)
  api.select(w, 'shaman')
  assert.ok(api.command(w, vault))
  until(5370)
  assert.equal(vault.uses, 1)
  assert.equal(w.gifts.find(g => g.reward === 'invisibility').remaining, 82)
  until(5451)
  assert.deepEqual(state(), [mask, 0, 0, 0, 'undiscovered'])
  until(5452)
  assert.deepEqual(state(), [mask | 64, 1, 0, 1, 'visible'])
  until(5712)
  assert.deepEqual([vault.model, vault.active, vault.uses, shaman.hp], [0, false, 1, 100])
  const casts = w.stats.cast
  assert.ok(api.cast(w, 'invisibility', shaman))
  assert.equal(w.stats.cast, casts + 1)
  assert.deepEqual(state(), [mask | 64, 0, 0, 1, 'visible'])
  until(5912)
  assert.equal(spellHudVisibility(w, spell('invisibility')), 'visible')
})

test('capped Vault learns only with provenance; the Mission 11 ordinary Swamp head grants one shot', async () => {
  const api = await loadSceneFixture()
  const { createGameStore } = await import('../app/game-store.ts')
  for (const [level, head, reward, model, cap] of [
    [7, 2, 'invisibility', 6, 4],
    [11, 266, 'swamp', 11, 3],
  ]) {
    let persisted
    const io = {
      read: async () => ({ checkpoint: persisted, completed: [] }),
      write: async (_, v) => ((persisted = v), true),
    }
    const store = createGameStore(io)
    store.startMission(level)
    const w = store.getWorld(),
      s = w.shrines.find(s => s.triggerSlot === head)
    assert.equal(s.reward, reward)
    const maxed = level === 7
    w.shots[reward] = maxed ? cap : 0
    w.giftStocks[reward] = maxed ? 2 : 0
    w.giftCounts[reward] = maxed ? 7 : 0
    s.reset = false
    s.forced = true
    api.tick(w, 1 / 12)
    const gift = w.gifts.find(g => g.reward === reward)
    assert.ok(gift)
    for (let i = 0; i < 81; i++) api.tick(w, 1 / 12)
    assert.equal(gift.remaining, 1)
    assert.equal(await store.saveCheckpoint(false), true)
    const checkpoint = persisted
    for (const arm of maxed ? ['tagged', 'legacy', 'wrong recipient', 'wrong head'] : ['one-off']) {
      persisted = structuredClone(checkpoint)
      const pending = persisted.world.gifts.find(g => g.id === gift.id)
      if (arm === 'legacy') {
        delete pending.vaultKnowledgeHead
        delete pending.recipient
      }
      if (arm === 'wrong recipient') pending.recipient = 2
      if (arm === 'wrong head') pending.vaultKnowledgeHead = 266
      const fresh = createGameStore(io)
      assert.equal(await fresh.restoreCheckpoint(), true)
      assert.equal(fresh.loadCheckpoint(), true)
      const r = fresh.getWorld(),
        masks = r.manaWorld.spells.map(s => s.available)
      assert.equal(masks[0] & (1 << model), 0)
      api.tick(r, 1 / 12)
      const learned = arm === 'tagged'
      assert.deepEqual(
        r.manaWorld.spells.map(s => s.available),
        masks.map((x, i) => (i === 0 && learned ? x | (1 << model) : x)),
        arm
      )
      assert.deepEqual(
        [r.shots[reward], r.giftStocks[reward], r.giftCounts[reward]],
        maxed ? [cap, learned ? 2 : 3, 8] : [1, 1, 1],
        arm
      )
      assert.ok(!r.gifts.some(g => g.id === gift.id))
    }
  }
})
