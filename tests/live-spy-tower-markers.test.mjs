import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { addBuilding, addUnit, cast, command, ensureBuildingDamage, tick } from '../app/model.ts'
import { dismantleBuilding } from '../app/live-building-entry.ts'
import { encodeCheckpoint } from '../app/clearance-checkpoint-codec.ts'
import { markBuildingTerritory } from '../app/territory.ts'
import { createStartedWorld, startWithoutRedHousing, retainFixtureUnits } from './level-start-fixture.mjs'

const digest = cells => createHash('sha256').update(cells.join(',')).digest('hex')
// 00502090 with shipped settings at x=127/3, y=108. The native probe
// checks all five previous raw-executable hashes before loading constant.dat.
const expected = [
  'ba456673b721ebbe6d7eedc87ae5472e35ef51d94c3a4c4856fc8bd7a9a031a4',
  'fea40cf97a11ddacb8b59f0272dac0d7a7837789852d8096c3d7c4cdc020bcb4',
  '68ea1f2e363d1fd56511b04fd762bd81080df50afc24b2ddd8d838071ac6d472',
]
const blue = w => Array.from(w.land.regions.keys()).filter(index => w.land.regions[index] & 1)
const independent = w => w.land.regions.map(value => value & 0xfe)

function fixture(kind = 'spy', w = createStartedWorld()) {
  w.inputMask = 0
  w.manaWorld.gameFlags = 32
  retainFixtureUnits(w, u => u.kind === 'shaman')
  const actors = [
    [-10, 32, -16, 33],
    [-2, 32, 7, 33],
  ].map(([x, z, ux, uz]) => {
    const b = addBuilding(w, 'blue', 'tower', { x, z }, true, { angle: Math.PI })
    const u = addUnit(w, 'blue', kind, { x: ux, z: uz })
    markBuildingTerritory(w.land, { ...b.anchor, tribe: 0 }, 5)
    return { b, u }
  })
  for (const cell of [13308, 13184, 13187, 3]) w.land.regions[cell] |= 2
  assert.ok(w.land.regions.some(value => value & 0xf0))
  assert.deepEqual(blue(w), [])
  for (const { b, u } of actors) {
    w.selected = [u.id]
    assert.ok(command(w, b))
  }
  for (let n = 0; n < 300 && !actors.every(({ b, u }) => u.inside === b.id); n++) tick(w, 1 / 12)
  assert.ok(actors.every(({ b, u }) => u.inside === b.id))
  return { w, actors }
}

function eject(w, id) {
  w.selected = [id]
  assert.ok(command(w, { x: 9, z: 37 }))
  assert.equal(w.units.find(unit => unit.id === id).inside, null)
  tick(w, 1 / 12)
}

for (const first of [0, 1]) {
  test(`Spy coverage wraps, overlaps and survives ejecting tower ${first} first`, () => {
    const { w, actors } = fixture()
    assert.equal(w.turn, 114)
    assert.equal(digest(blue(w)), expected[2])
    const untouched = independent(w)
    // A post-turn checkpoint includes the exact low-bit contribution owner.
    const clone = structuredClone(w)
    for (const world of [w, clone]) {
      eject(world, actors[first].u.id)
      assert.equal(digest(blue(world)), expected[1 - first])
      assert.ok(world.land.regions[13184] & 1, 'overlap stays set')
      assert.deepEqual(independent(world), untouched)
      eject(world, actors[1 - first].u.id)
      assert.deepEqual(blue(world), [])
      assert.deepEqual(independent(world), untouched)
      tick(world, 1 / 12)
      assert.deepEqual(blue(world), [])
      assert.deepEqual(independent(world), untouched)
    }
  })
}
test('an ordinary Brave resident never contributes Spy coverage', () => {
  const { w } = fixture('brave')
  assert.deepEqual(blue(w), [])
  assert.equal(w.spyTowerMarkers, undefined)
})

test('Spy coverage follows occupied foundation-height boundaries and surviving towers', () => {
  const { w, actors } = fixture()
  const [a, b] = actors
  // Controlled terminal-tower state, as in the adjacent live entry tests.
  b.b.hp = 0
  tick(w, 1 / 12)
  assert.equal(b.u.inside, null)
  assert.equal(digest(blue(w)), expected[0])
  const digests = [
    expected[0],
    '4100703f080036e28e3d27117160e132aa5a1eb6317057d053de65e3e1fc2ea0',
    '2f7cbc7b4b5ded1ae46085360830e0f3ccbe5e96803cba4c38078996f840fd44',
    '0bd06e629d10c458902495492b635bd47dd3f46994990d38327b415e5ec436c4',
  ]
  // Height alone and another tribe's terminal model-4 event do not refresh Blue.
  a.b.foundation = 410 / 45
  const state = w.spyTowerMarkers
  tick(w, 1 / 12)
  assert.equal(w.spyTowerMarkers, state)
  assert.equal(digest(blue(w)), digests[0])
  const red = addBuilding(w, 'red', 'tower', { x: 25, z: 32 }, true)
  red.hp = 0
  tick(w, 1 / 12)
  assert.ok(!w.buildings.includes(red))
  assert.equal(digest(blue(w)), digests[0])

  // An ordinary Blue occupant dirties the tribe and publishes the latest geometry.
  const tower = addBuilding(w, 'blue', 'tower', { x: -2, z: 32 }, true, { angle: Math.PI })
  const brave = addUnit(w, 'blue', 'brave', { x: 7, z: 33 })
  w.selected = [brave.id]
  assert.ok(command(w, tower))
  for (let n = 0; n < 300 && brave.inside !== tower.id; n++) tick(w, 1 / 12)
  assert.equal(brave.inside, tower.id)
  assert.equal(digest(blue(w)), digests[1])
  // Ejection publishes radius 13. Height 820 needs the next dirty event for 14.
  a.b.foundation = 819 / 45
  eject(w, brave.id)
  assert.equal(digest(blue(w)), digests[2])
  a.b.foundation = 820 / 45
  tick(w, 1 / 12)
  assert.equal(digest(blue(w)), digests[2])
  tower.hp = 0
  tick(w, 1 / 12)
  assert.equal(a.u.inside, a.b.id)
  assert.equal(digest(blue(w)), digests[3])
  assert.equal(w.spyTowerDirtyTribes, undefined)
})

test('removing a never-completed Tower plan does not refresh same-tribe Spy territory', () => {
  const {
    w,
    actors: [a],
  } = fixture()
  a.b.foundation = 410 / 45
  const checkpoint = w.spyTowerMarkers
  const plan = addBuilding(w, 'blue', 'tower', { x: 25, z: 32 }, false, { plan: true })
  assert.equal(plan.progress, 0)
  assert.ok(plan.preparation)
  dismantleBuilding(w, plan)
  assert.equal(plan.dismantlingCompletedTower, undefined)
  plan.hp = 0
  tick(w, 1 / 12)
  assert.ok(!w.buildings.includes(plan))
  assert.equal(w.spyTowerMarkers, checkpoint)
  assert.equal(digest(blue(w)), expected[2])
})

for (const nearTerminal of [false, true]) {
  test(`completed Tower dismantle publishes Spy territory after progress reaches zero (near terminal: ${nearTerminal})`, () => {
    const {
      w,
      actors: [a, b],
    } = nearTerminal ? fixture() : fixture('spy', startWithoutRedHousing())
    eject(w, b.u.id)
    const brave = addUnit(w, 'blue', 'brave', { x: 7, z: 33 })
    w.selected = [brave.id]
    assert.ok(command(w, b.b))
    for (let n = 0; n < 300 && brave.inside !== b.b.id; n++) tick(w, 1 / 12)
    assert.equal(brave.inside, b.b.id)
    dismantleBuilding(w, b.b)
    assert.equal(b.b.dismantlingCompletedTower, true)
    assert.equal(
      encodeCheckpoint(w).world.buildings.find(o => o.id === b.b.id).dismantlingCompletedTower,
      true
    )
    for (let n = 0; n < 300 && brave.inside === b.b.id; n++) tick(w, 1 / 12)
    assert.equal(brave.inside, null)
    if (nearTerminal) {
      for (let n = 0; n < 80 && brave.entry?.person.substate !== 3; n++) tick(w, 1 / 12)
      const person = brave.entry?.person
      assert.equal(person?.substate, 3)
      const damage = ensureBuildingDamage(b.b)
      damage.plan.remaining = 100
      damage.state = 1
      person.timer = 1
      person.flags2 &= ~0x40000000
    } else {
      while (w.turn < 428 && w.buildings.includes(b.b)) tick(w, 1 / 12)
      assert.equal(w.turn, 428)
      assert.ok(b.b.progress < 1)
      assert.ok(b.b.progress > 0)
    }
    a.b.foundation = 410 / 45
    assert.ok(w.buildings.includes(b.b))
    assert.equal(digest(blue(w)), expected[0])
    for (let n = 0; n < 800 && w.buildings.includes(b.b); n++) tick(w, 1 / 12)
    if (!nearTerminal) assert.equal(w.turn, 449)
    assert.equal(b.b.dismantled, true)
    assert.equal(b.b.progress, 0)
    assert.equal(b.b.hp, 0)
    assert.ok(!w.buildings.includes(b.b))
    assert.equal(
      digest(blue(w)),
      '4100703f080036e28e3d27117160e132aa5a1eb6317057d053de65e3e1fc2ea0'
    )
    assert.equal(w.spyTowerDirtyTribes, undefined)
  })
}

test('sinking retires a completed Tower after partially dismantling and canceling', () => {
  const {
    w,
    actors: [a, b],
  } = fixture('spy', startWithoutRedHousing())
  eject(w, b.u.id)
  const brave = addUnit(w, 'blue', 'brave', { x: 7, z: 33 })
  w.selected = [brave.id]
  assert.ok(command(w, b.b))
  for (let n = 0; n < 300 && brave.inside !== b.b.id; n++) tick(w, 1 / 12)
  assert.equal(brave.inside, b.b.id)
  dismantleBuilding(w, b.b)
  assert.equal(b.b.dismantlingCompletedTower, true)
  while (w.turn < 428 && w.buildings.includes(b.b)) tick(w, 1 / 12)
  assert.equal(b.b.progress, 0.2)
  dismantleBuilding(w, b.b)
  assert.equal(b.b.admission.activity & 0x8000, 0)
  tick(w, 1 / 12)
  assert.equal(b.b.admission.inside, 0)
  assert.equal(b.b.dismantlingCompletedTower, true)
  // Supply collapse countdown only; actual ground-response retirement runs below.
  ensureBuildingDamage(b.b).state = 3
  b.b.terrainState = { dirty: false, reason: 2, flooded: 0, delay: 2 }
  a.b.foundation = 410 / 45
  const checkpoint = encodeCheckpoint(w).world
  for (const world of [w, checkpoint]) {
    const retired = world.buildings.find(o => o.id === b.b.id)
    assert.equal(retired.dismantlingCompletedTower, true)
    tick(world, 1 / 12)
    assert.ok(world.buildings.includes(retired))
    assert.equal(digest(blue(world)), expected[0])
    tick(world, 1 / 12)
    assert.equal(world.turn, 431)
    assert.ok(!world.buildings.includes(retired))
    assert.equal(retired.dismantlingCompletedTower, undefined)
    assert.equal(retired.dismantled, undefined)
    assert.equal(world.effects.filter(f => f.sinking).length, 1)
    assert.equal(
      digest(blue(world)),
      '4100703f080036e28e3d27117160e132aa5a1eb6317057d053de65e3e1fc2ea0'
    )
  }
})

test('public Armageddon retirement drops occupied Tower markers only after admission', () => {
  const { w, actors } = fixture()
  assert.equal(digest(blue(w)), expected[2])
  const noCast = structuredClone(w)
  const rejected = structuredClone(w)
  const action = world => {
    world.shots.armageddon = 1
    const shaman = world.units.find(u => u.kind === 'shaman' && u.team === 'blue')
    world.selected = [shaman.id]
    return cast(world, 'armageddon', { x: shaman.x + 1, z: shaman.z })
  }
  assert.ok(action(w))
  for (let n = 0; n < 180 && !w.effects.some(f => f.armageddon); n++) tick(w, 1 / 12)
  assert.equal(w.turn, 121)
  assert.ok(w.effects.some(f => f.armageddon))
  assert.equal(w.buildings.length, 0)
  assert.deepEqual(blue(w), [])
  assert.equal(w.spyTowerDirtyTribes, undefined)
  assert.equal(w.spyTowerMarkers, undefined)
  for (const cell of [13308, 13184, 13187, 3]) assert.ok(w.land.regions[cell] & 2)
  for (let n = 0; n < 3; n++) tick(w, 1 / 12)
  assert.deepEqual(blue(w), [])
  while (noCast.turn < w.turn) tick(noCast, 1 / 12)
  retainFixtureUnits(rejected, u => u.team === 'blue')
  action(rejected)
  for (let n = 0; n < 32; n++) tick(rejected, 1 / 12)
  for (const control of [noCast, rejected]) {
    assert.ok(!control.effects.some(f => f.armageddon))
    assert.ok(actors.every(({ b, u }) => control.units.find(x => x.id === u.id)?.inside === b.id))
    assert.equal(digest(blue(control)), expected[2])
  }
})
