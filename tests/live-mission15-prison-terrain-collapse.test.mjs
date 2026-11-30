import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, cast, command, createWorld, ensureBuildingDamage, tick } from '../app/model.ts'
import { stepBuildingGroundResponse } from '../app/building-runtime.ts'
import { selectUnit } from '../app/selection-runtime.ts'

function advance(world, turn) {
  while (world.turn < turn) tick(world, 1 / 12)
}

function mission15AfterEarningVolcano() {
  const world = createWorld(15)
  advance(world, 122)
  const head = world.shrines.find(({ id }) => id === 138)
  const shaman = world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman')
  selectUnit(world, shaman.id, false)
  assert.equal(command(world, head), true)
  advance(world, 398)
  assert.equal(world.shots.volcano, 1)
  assert.equal(world.giftCounts.volcano, 1)
  advance(world, 929)
  return world
}

test('an earned Mission 15 Volcano collapses the Prison and still emits a blast wave', () => {
  const world = mission15AfterEarningVolcano()
  const prison = world.buildings.find(building => building.kind === 'prison')
  const shaman = world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman' && unit.hp > 0)
  assert.equal(cast(world, 'volcano', shaman), true)
  advance(world, 1047)
  assert.equal(prison.hp, 0)
  assert.ok(world.effects.some(effect => effect.wave && effect.x === prison.x && effect.z === prison.z))
  advance(world, 1050)
})

test('the same ordinary worship without casting keeps the Mission 15 Prison intact', () => {
  const world = mission15AfterEarningVolcano()
  advance(world, 1050)
  assert.ok(world.buildings.some(building => building.kind === 'prison' && building.hp > 0))
  assert.equal(world.effects.some(effect => effect.volcano), false)
})

test('terrain collapse still emits geometry debris and a blast wave for a supported Hut model', () => {
  const world = createWorld(1)
  const hut = world.buildings.find(building => building.kind === 'hut') ??
    addBuilding(world, 'blue', 'hut', { x: 10, z: 9 })
  ensureBuildingDamage(hut).state = 3
  hut.terrainState = { flooded: 0, delay: 1, reason: 1, dirty: false }
  stepBuildingGroundResponse(world, hut)
  assert.equal(hut.hp, 0)
  assert.ok(world.effects.some(effect => effect.debris))
  assert.ok(world.effects.some(effect => effect.wave))
})
