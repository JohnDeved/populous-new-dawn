import assert from 'node:assert/strict'
import test from 'node:test'
import { addUnit, createWorld, nativePosition, tick } from '../app/model.ts'
import { campaignRules } from '../app/campaign-command-runtime.ts'
import { campaignInternal, withCampaignTribe } from '../app/campaign-runtime.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { strikeLiveLightning, syncLivePersonCells } from '../app/live-people.ts'

const warnings = w => w.messages.slots.filter(Boolean).filter(m => [703, 704].includes(m.stringId))
const latch = (w, index) => w.campaignAIs[1].variables[index]
function observedTick(w) {
  const before = w.turn,
    serials = new Set(warnings(w).map(m => m.serial))
  tick(w, 1 / 12)
  for (const m of warnings(w).filter(m => !serials.has(m.serial))) {
    assert.equal((before + 1) & 63, 0, 'Red authored EVERY63 visit, not arbitrary wall time')
    assert.deepEqual(m.view, { cell: (30 << 8) | 72, payload: 850 })
    assert.equal(m.lifetime, 3000)
    assert.equal(m.flags & 0x3620, 0x3620, 'positioned message plus authored1180 flag')
  }
}
function throughNextCadence(w) {
  for (let n = 0; n < 64; n++) observedTick(w)
}

// Supplied counter controls are not a natural combat/playthrough witness.
test('M19 internal1178 reads only self-attributed Yellow deaths as an unsigned word', () => {
  const w = createWorld(19)
  w.killCredits = [
    [11, 12, 13, 14],
    [21, 22, 65535, 24],
    [31, 32, 33, 34],
    [41, 42, 43, 44],
  ]
  for (const tribe of [1, 2])
    assert.equal(
      withCampaignTribe(w, tribe, () => campaignInternal(w, 1178)),
      w.killCredits[tribe][2]
    )
  const restored = migrateCheckpoint(structuredClone(w))
  assert.deepEqual(restored.killCredits, w.killCredits)
})

test('M19 first distress keeps exact >2 boundary, Red ownership and one-shot checkpoint latch', () => {
  const w = createWorld(19)
  w.killCredits[1][2] = 2
  w.killCredits[0][2] = w.killCredits[1][0] = 50
  throughNextCadence(w)
  assert.equal(warnings(w).length, 0)
  w.killCredits[1][2] = 3
  const restored = migrateCheckpoint(structuredClone(w))
  for (let n = 0; n < 64; n++) {
    observedTick(w)
    observedTick(restored)
  }
  assert.deepEqual(restored, w)
  assert.equal(warnings(w).filter(m => m.stringId === 703).length, 1)
  assert.equal(latch(w, 16), 1)
  const delivered = migrateCheckpoint(structuredClone(w))
  const serial = delivered.messages.nextSerial
  throughNextCadence(delivered)
  assert.equal(delivered.messages.nextSerial, serial)
  assert.equal(latch(delivered, 16), 1)
})

// Evaluate the exact authored visit with supplied predicates. Ticking 64 turns
// after trimming population would let real housing births invalidate a 30-person boundary.
test('M19 second distress retains >25, population >30 and incomplete Firewarrior Hut protection', () => {
  for (const [kills, population, schoolProgress, expected] of [
    [25, 31, null, false],
    [26, 30, null, false],
    [26, 31, 0.1, false],
    [26, 31, 1, false],
    [26, 31, null, true],
  ]) {
    const w = createWorld(19)
    w.campaignAIs[1].variables[16] = 1
    w.killCredits[1][2] = kills
    const schools = w.buildings.filter(b => b.team === 'yellow' && b.kind === 'firewarriorHut')
    assert.ok(schools.length)
    if (schoolProgress === null) w.buildings = w.buildings.filter(b => !schools.includes(b))
    else for (const b of schools) b.progress = schoolProgress
    const red = w.units.filter(u => u.team === 'red' && u.hp > 0 && !u.ghost)
    assert.ok(red.length >= population)
    const excess = new Set(red.slice(population).map(u => u.id))
    w.units = w.units.filter(u => !excess.has(u.id))
    assert.equal(w.units.filter(u => u.team === 'red' && u.hp > 0 && !u.ghost).length, population)
    w.turn = 63
    withCampaignTribe(w, 1, () => campaignRules(w))
    const messages = warnings(w).filter(m => m.stringId === 704)
    assert.equal(
      messages.length,
      expected ? 1 : 0,
      JSON.stringify({ kills, population, schoolProgress })
    )
    assert.equal(latch(w, 15), expected ? 1 : 0)
    if (expected) {
      assert.deepEqual(messages[0].view, { cell: (30 << 8) | 72, payload: 850 })
      assert.equal(messages[0].lifetime, 3000)
      assert.equal(messages[0].flags & 0x3620, 0x3620)
      const restored = migrateCheckpoint(structuredClone(w)),
        serial = w.messages.nextSerial
      for (let n = 0; n < 64; n++) {
        observedTick(w)
        observedTick(restored)
      }
      assert.deepEqual(restored, w)
      assert.equal(w.messages.nextSerial, serial)
    }
  }
})

test('supplied Red Lightning uses ordinary damage/death cleanup before M19 distress delivery', () => {
  const w = createWorld(19)
  const victims = Array.from({ length: 3 }, () => addUnit(w, 'yellow', 'brave', { x: 0, z: 0 }))
  syncLivePersonCells(w)
  const before = w.killCredits[1][2]
  strikeLiveLightning(w, nativePosition(w, victims[0]), 1)
  assert.equal(w.killCredits[1][2], before, 'strike does not award premature kill credit')
  for (let n = 0; n < 128 && victims.some(v => w.units.includes(v)); n++) observedTick(w)
  assert.ok(victims.every(v => !w.units.includes(v)))
  assert.equal(w.killCredits[1][2], before + 3)
  throughNextCadence(w)
  assert.equal(warnings(w).filter(m => m.stringId === 703).length, 1)
  const restored = migrateCheckpoint(structuredClone(w))
  const credits = structuredClone(w.killCredits)
  for (let n = 0; n < 64; n++) {
    observedTick(w)
    observedTick(restored)
  }
  assert.deepEqual(restored, w)
  assert.deepEqual(w.killCredits, credits, 'retired victims never award duplicate credit')
})

test('M19 issues the second warning once when Lightning death credit is pending at reload', () => {
  const world = createWorld(19)
  // Supply the warning prerequisites; let normal damage, casualty credit, and script cadence run.
  world.killCredits[1][2] = 25
  world.campaignAIs[1].variables[16] = 1
  const schools = world.buildings.filter(b => b.team === 'yellow' && b.kind === 'firewarriorHut')
  assert.ok(schools.length)
  world.buildings = world.buildings.filter(b => !schools.includes(b))
  assert.ok(world.units.filter(u => u.team === 'red' && u.hp > 0 && !u.ghost).length > 30)

  const victim = addUnit(world, 'yellow', 'brave', { x: 0, z: 0 })
  syncLivePersonCells(world)
  const noCast = migrateCheckpoint(structuredClone(world))
  strikeLiveLightning(world, nativePosition(world, victim), 1)
  assert.equal(victim.hp, 0)
  assert.equal(victim.native.state, 44)
  assert.equal(victim.native.damageAttacker, 1)
  assert.equal(world.killCredits[1][2], 25, 'the strike precedes casualty credit')
  const restored = migrateCheckpoint(structuredClone(world))
  const reloadedVictim = restored.units.find(u => u.id === victim.id)
  assert.equal(reloadedVictim.hp, 0)
  assert.equal(reloadedVictim.native.state, 44)
  assert.equal(reloadedVictim.native.damageAttacker, 1)
  let deathTurn
  let warningTurn
  let pendingRemoval

  for (let turn = 1; turn <= 128; turn++) {
    const before = world.killCredits[1][2]
    observedTick(world)
    observedTick(restored)
    observedTick(noCast)
    assert.equal(world.turn, turn)
    assert.equal(restored.turn, turn)
    assert.equal(noCast.turn, turn)
    assert.equal(noCast.killCredits[1][2], 25)
    assert.deepEqual(warnings(noCast), [])
    assert.equal(restored.killCredits[1][2], world.killCredits[1][2])
    assert.deepEqual(warnings(restored), warnings(world))
    assert.equal(latch(restored, 15), latch(world, 15))

    // The last shock visit initializes death. The following visit retires
    // the still-registered victim and updates the attacker's counter (#1737).
    if (turn === 18) {
      pendingRemoval = migrateCheckpoint(structuredClone(world))
      for (const simulation of [world, restored, pendingRemoval]) {
        const dying = simulation.units.find(u => u.id === victim.id)
        assert.equal(dying.hp, 0)
        assert.equal(dying.native.state, 3)
        assert.equal(dying.native.previousState, 44)
        assert.equal(dying.native.substate, 0)
        assert.equal(dying.native.flags2 & 0x110000, 0x110000)
        assert.equal(dying.native.damageAttacker, 1)
        assert.equal(simulation.objectCells.objects.get(victim.id), dying.native)
        assert.equal(simulation.killCredits[1][2], 25)
        assert.deepEqual(warnings(simulation), [])
      }
    } else if (turn > 18) {
      observedTick(pendingRemoval)
      assert.equal(pendingRemoval.turn, turn)
      for (const simulation of [world, restored, pendingRemoval]) {
        assert.equal(
          simulation.units.some(u => u.id === victim.id),
          false
        )
        assert.equal(simulation.objectCells.objects.has(victim.id), false)
        assert.equal(simulation.killCredits[1][2], 26)
      }
      assert.deepEqual(warnings(pendingRemoval), warnings(world))
      assert.equal(latch(pendingRemoval, 15), latch(world, 15))
    }

    if (before === 25 && world.killCredits[1][2] === 26) {
      assert.equal(deathTurn, undefined)
      assert.ok(!world.units.includes(victim))
      deathTurn = turn
    }
    if (warnings(world).some(m => m.stringId === 704) && warningTurn === undefined) {
      warningTurn = turn
      assert.ok(deathTurn !== undefined && deathTurn <= warningTurn)
      assert.equal(latch(world, 15), 1)
    }
  }
  assert.equal(world.killCredits[1][2], 26)
  assert.equal(deathTurn, 19)
  assert.equal(warningTurn, 64)
  assert.deepEqual(
    warnings(world).map(m => m.stringId),
    [704]
  )
  assert.deepEqual(pendingRemoval, world)
  assert.deepEqual(restored, world)
})

function sample(world, turn) {
  world.activeCampaignTribe = 1
  world.ai = world.campaignAIs[1]
  world.turn = turn
  campaignRules(world)
}
const warningIds = world => world.messages.slots.filter(Boolean).map(message => message.stringId)

test('kill-count internals retain attacker/victim direction and unsigned word width', () => {
  const world = createWorld(19)
  for (let attacker = 0; attacker < 4; attacker++) {
    world.activeCampaignTribe = attacker
    for (let victim = 0; victim < 4; victim++) {
      world.killCredits[attacker][victim] = 65536 + attacker * 100 + victim
      assert.equal(campaignInternal(world, 1176 + victim), attacker * 100 + victim)
    }
  }
})

test('Mission 19 first distress warning consumes real death credit once across checkpoint', () => {
  const world = createWorld(19)
  // Controlled lethal fixtures feed the ordinary death owner, not the counter directly.
  const victims = world.units
    .filter(unit => unit.team === 'yellow' && unit.kind === 'brave')
    .slice(0, 3)
  assert.equal(victims.length, 3)
  for (const victim of victims) {
    victim.hp = 0
    victim.damageAttacker = 1
    if (victim.native) victim.native.damageAttacker = 1
  }
  tick(world, 1 / 12)
  assert.equal(world.killCredits[1][2], 3)
  while (world.turn < 63) tick(world, 1 / 12)
  assert.ok(!warningIds(world).includes(703))
  tick(world, 1 / 12)
  assert.equal(warningIds(world).filter(id => id === 703).length, 1)
  assert.equal(world.campaignAIs[1].variables[16], 1)
  const restored = migrateCheckpoint(structuredClone(world))
  sample(restored, 127)
  assert.equal(warningIds(restored).filter(id => id === 703).length, 1)
})

test('Mission 19 distress thresholds preserve strict limits and second warning prerequisites', () => {
  for (const [kills, first, second] of [
    [2, false, false],
    [3, true, false],
    [25, true, false],
    [26, true, true],
  ]) {
    const world = createWorld(19)
    world.killCredits[1][2] = kills
    world.buildings = world.buildings.filter(building => building.team !== 'yellow')
    sample(world, 63)
    assert.equal(warningIds(world).includes(703), first)
    assert.equal(warningIds(world).includes(704), second)
    const restored = migrateCheckpoint(structuredClone(world))
    sample(restored, 127)
    assert.equal(warningIds(restored).filter(id => id === 704).length, second ? 1 : 0)
    assert.equal(restored.campaignAIs[1].variables[15], second ? 1 : 0)
  }
})

test('second warning stays closed while Chumara has its school or Dakini has at most thirty people', () => {
  for (const blockedBy of ['school', 'population']) {
    const world = createWorld(19)
    world.killCredits[1][2] = 26
    if (blockedBy === 'population') {
      world.buildings = world.buildings.filter(building => building.team !== 'yellow')
      let retained = 0
      world.units = world.units.filter(unit => unit.team !== 'red' || retained++ < 30)
    }
    sample(world, 63)
    assert.ok(warningIds(world).includes(703))
    assert.ok(!warningIds(world).includes(704))
    assert.equal(world.campaignAIs[1].variables[15], 0)
  }
})
