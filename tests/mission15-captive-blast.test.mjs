import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { cast, command, selectUnit, spellTargetError, tick } from '../app/model.ts'
import { selectionBuilding } from '../app/selection-runtime.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

function start(mission) {
  const store = createGameStore()
  store.startMission(mission)
  return store.getWorld()
}

const livingShaman = world =>
  world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman' && unit.hp > 0)

function advance(world, turn) {
  while (world.turn < turn && world.status === 'playing') tick(world, 1 / 12)
  assert.equal(world.turn, turn)
}

test('a captive Mission 15 Shaman cannot spend Blast or leave the Prison by casting it', () => {
  const world = start(15)
  const shaman = livingShaman(world)
  const prison = world.buildings.find(building => building.kind === 'prison')
  const stock = world.shots.blast
  assert.equal(shaman.inside, prison.id)
  assert.ok(stock > 0)
  const casting = shaman.casting
  const projectiles = world.projectiles.length
  assert.equal(cast(world, 'blast', shaman), false)
  assert.equal(spellTargetError(world, 'blast', shaman)?.code, -1)
  assert.equal(world.shots.blast, stock)
  assert.equal(shaman.inside, prison.id)
  assert.equal(shaman.casting, casting)
  assert.equal(world.projectiles.length, projectiles)
})

test('Mission 15 keeps earned Volcano and ordinary Blast after the Prison collapses', () => {
  const world = start(15)
  const prison = world.buildings.find(building => building.kind === 'prison')
  const head = world.shrines.find(shrine => shrine.id === 138)
  advance(world, 122)
  selectUnit(world, livingShaman(world).id, false)
  assert.equal(command(world, head), true)
  advance(world, 929)
  const shaman = livingShaman(world)
  assert.equal(shaman.inside, null)
  assert.equal(world.shots.volcano, 1)
  assert.equal(prison.hp, 260)
  assert.equal(selectionBuilding(world, nativePosition(world, shaman))?.model, 19)
  assert.equal(spellTargetError(world, 'blast', shaman), null)
  assert.equal(cast(world, 'volcano', shaman), true)
  advance(world, 1050)
  assert.equal(prison.hp, 0)
  assert.equal(cast(world, 'blast', livingShaman(world)), true)
})

test('a free Mission 1 Shaman can still cast Blast', () => {
  const world = start(1)
  const shaman = livingShaman(world)
  const stock = world.shots.blast
  assert.ok(stock > 0)
  assert.equal(cast(world, 'blast', shaman), true)
  assert.equal(world.shots.blast, stock - 1)
})

test('loading a current checkpoint disarms only ordinary captive Blast and preserves the save', async () => {
  for (const [mission, mode, alternate, restoredMode] of [
    [15, 'blast', false, null],
    [1, 'blast', false, 'blast'],
    [15, 'blast', true, 'blast'],
    [15, 'volcano', false, 'volcano'],
  ]) {
    let saved
    const writer = createGameStore({
      write: async (_, envelope) => {
        saved = envelope
        return true
      },
    })
    writer.startMission(mission)
    const world = writer.getWorld()
    // Earlier current-format builds could save this HUD selection while captive.
    world.mode = mode
    if (alternate) world.manaWorld.gameFlags |= 32
    assert.equal(await writer.saveCheckpoint(), true)
    const original = structuredClone(saved)
    const reader = createGameStore({
      read: async () => ({ checkpoint: saved, completed: [] }),
      write: () => assert.fail('Loading a checkpoint must not write to storage'),
    })
    assert.equal(await reader.restoreCheckpoint(), true)
    assert.equal(reader.loadCheckpoint(), true)
    const restored = reader.getWorld()
    assert.equal(restored.mode, restoredMode)
    assert.equal(restored.shots.blast, world.shots.blast)
    assert.equal(livingShaman(restored).inside, livingShaman(world).inside)
    assert.deepEqual(saved, original)
  }
})
