import assert from 'node:assert/strict'
import test from 'node:test'
import { migrateCheckpoint } from '../app/game-store.ts'
import { addUnit, campaignPersonCount, createWorld, tick } from '../app/model.ts'
import { beginCast, computerSpellAllowed } from '../app/spell-casting.ts'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

await loadSceneFixture()

const red = 1,
  cooldownFlag = 0x40000,
  models = [2, 17, 5, 6, 19, 12, 3, 7, 4, 11, 15, 14, 10, 8, 13, 16],
  low = [8, 8, 32, 40, 48, 66, 64, 70, 72, 80, 100, 140, 168, 64, 152, 128],
  high = [4, 4, 16, 20, 24, 33, 32, 35, 36, 40, 50, 70, 84, 180, 204, 64]

function step(w) {
  const before = w.turn
  assert.equal(w.status, 'playing')
  tick(w, 1 / 12)
  assert.equal(w.turn, before + 1)
}

function advance(w, turn) {
  while (w.turn < turn) step(w)
}

function profile(w) {
  return models.map(model => w.castingTribes[red].spells[model].interval)
}

function otherCultures(w) {
  return [0, 2, 3].map(tribe => ({
    flags: w.campaignAIs[tribe]?.flags,
    intervals: w.castingTribes[tribe].spells.map(s => s.interval),
  }))
}

function sideEffects(w) {
  const ai = w.campaignAIs[red]
  return {
    otherCultures: otherCultures(w),
    unrelatedFlags: ai.flags & ~cooldownFlag,
    states: ai.states,
    attributes: ai.attributes.slice(),
    otherIntervals: w.castingTribes[red].spells.flatMap((s, model) =>
      models.includes(model) ? [] : [s.interval]
    ),
  }
}

function caster(w) {
  const shaman = w.units.find(u => u.team === 'red' && u.kind === 'shaman' && u.hp > 0)
  assert.equal(shaman?.id, 238)
  return shaman
}

function charge(w) {
  return w.castingTribes[red].spells[3]
}

function cast(w, remaining) {
  const shaman = caster(w),
    count = w.spellCasts[red][3]
  assert.deepEqual([charge(w).used, charge(w).remaining], [0, 0])
  beginCast(w, shaman, 'lightning', { x: shaman.x, z: shaman.z })
  assert.ok(w.projectiles.some(p => p.spell === 'lightning' && p.caster === shaman.id))
  assert.equal(w.spellCasts[red][3], (count + 1) & 255)
  assert.equal(w.castingTribes[red].aiCooldown, 12)
  assert.deepEqual([charge(w).used, charge(w).remaining], [1, remaining])
}

test('M20 applies Dakini’s first authored recovery to an ordinary successful cast and checkpoint', () => {
  const world = createWorld(20)
  advance(world, 122)
  const defaults = profile(world)
  step(world)
  assert.equal(world.turn, 123) // Native interpreter still has not visited raw 123.
  assert.equal(world.campaignAIs[red].flags & cooldownFlag, 0)
  assert.deepEqual(profile(world), defaults)
  assert.equal(campaignPersonCount(world, red), 70)
  const untouched = sideEffects(world)

  step(world)
  assert.equal(world.turn, 124)
  assert.equal(world.campaignAIs[red].flags & cooldownFlag, cooldownFlag)
  assert.deepEqual(profile(world), low)
  assert.deepEqual(sideEffects(world), untouched)
  cast(world, 4096)

  const restored = migrateCheckpoint(structuredClone(world))
  for (const game of [world, restored]) step(game)
  assert.equal(restored.turn, 125)
  assert.deepEqual(profile(restored), low)
  assert.deepEqual(restored.castingTribes[red], world.castingTribes[red])
  assert.deepEqual(restored.projectiles, world.projectiles)
  assert.deepEqual(restored.spellCasts[red], world.spellCasts[red])
  assert.deepEqual([charge(restored).used, charge(restored).remaining], [1, 4095])

  // Direct adverse eligibility probe, not a claimed natural AI cast sequence.
  const atCap = structuredClone(restored.castingTribes[red])
  atCap.spells[3].used = 4
  assert.equal(computerSpellAllowed(atCap, restored.campaignAIs[red].flags, restored.manaWorld.gameFlags, 3), false)
  assert.equal(computerSpellAllowed(atCap, 0, restored.manaWorld.gameFlags, 3), true)
})

test('M20’s ordinary high-population visit changes future recovery without resetting an active cast', () => {
  const world = createWorld(20)
  advance(world, 2170)
  assert.deepEqual(profile(world), low)
  step(world)
  assert.equal(world.turn, 2171)
  assert.equal(campaignPersonCount(world, red), 83)
  assert.deepEqual(profile(world), low)
  const unaffected = sideEffects(world),
    controlled = migrateCheckpoint(structuredClone(world))

  cast(controlled, 4096)
  step(controlled)
  assert.equal(controlled.turn, 2172)
  assert.deepEqual(profile(controlled), high)
  assert.deepEqual([charge(controlled).used, charge(controlled).remaining], [1, 4095])

  step(world)
  assert.equal(world.turn, 2172)
  assert.equal(world.campaignAIs[red].flags & cooldownFlag, cooldownFlag)
  assert.deepEqual(profile(world), high)
  assert.deepEqual(sideEffects(world), unaffected)
  cast(world, 2048)

  const restored = migrateCheckpoint(structuredClone(world))
  step(restored)
  assert.equal(restored.turn, 2173)
  assert.deepEqual(profile(restored), high)
  assert.deepEqual([charge(restored).used, charge(restored).remaining], [1, 2047])
})

test('M20 has separate exact boundary controls for 79 and 80 active Dakini', () => {
  const ordinary = createWorld(20)
  advance(ordinary, 123)
  const unchanged = sideEffects(ordinary)
  for (const [target, expected] of [[79, low], [80, high]]) {
    const game = migrateCheckpoint(structuredClone(ordinary))
    const shaman = caster(game)
    for (let i = campaignPersonCount(game, red); i < target; i++)
      addUnit(game, 'red', 'brave', { x: shaman.x + (i % 8) / 2, z: shaman.z + 2 })
    assert.equal(campaignPersonCount(game, red), target)
    step(game)
    assert.deepEqual(profile(game), expected)
    assert.deepEqual(sideEffects(game), unchanged)

    // A changed interval distinguishes no refresh from reapplying the same profile.
    game.castingTribes[red].spells[17].interval = 253
    step(game)
    assert.equal(game.turn, 125)
    assert.equal(game.castingTribes[red].spells[17].interval, 253)
  }
})
