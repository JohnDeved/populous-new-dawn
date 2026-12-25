import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { commandWithOrdinaryMoveSelection } from '../app/live-command.ts'
import {
  cast,
  command,
  ordinaryCaptiveBlastBlocked,
  selectFollowers,
  selectUnit,
  spellTargetError,
  tick,
} from '../app/model.ts'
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
  const { casting } = shaman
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
  const trigger = world.shrines.find(shrine => shrine.id === 165)
  assert.equal(trigger.uses, 0)
  assert.equal(cast(world, 'volcano', shaman), true)
  // The first Volcano recalls Yellow Warriors to their home, past the Prison.
  // Leave with the Move used below: a Shaman who stands there dies by turn 1041.
  selectUnit(world, shaman.id, false)
  assert.equal(command(world, { x: 105, z: -31 }), true)
  advance(world, 933)
  assert.equal(trigger.uses, 1)
  assert.equal(world.effects.filter(effect => effect.erosion).length, 6)
  // 0x4f3720 recalls only orders 11 and 25 (0x4df1c0). Preachers 4 and 163 reached
  // their markers and preach there (17), so they stay.
  for (const [id, model] of [[2, 3], [135, 3], [4, 17], [163, 17]]) {
    const { commands, commandCursor } = world.units.find(unit => unit.id === id).native
    assert.equal(world.buildingOrders.records[commands[commandCursor]].model, model, `guard ${id}`)
  }
  advance(world, 1050)
  assert.equal(trigger.uses, 1)
  assert.equal(prison.hp, 0)
  assert.equal(cast(world, 'blast', livingShaman(world)), true)
})

// A move can clear inside before the Shaman leaves the Prison footprint (#1425).
// Exercise the HUD selection route separately from direct spell targeting.
function orderMove(world) {
  advance(world, 116)
  selectFollowers(world, 7, { x: 29952, y: 4864 }, 'single')
  assert.deepEqual(world.selected, [161])
  assert.equal(livingShaman(world).inside, 160)
  const release = { kind: 'owned-unmodified-release', point: { x: 105, z: -31 } }
  assert.equal(commandWithOrdinaryMoveSelection(world, release, false).accepted, true)
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), true)
  advance(world, 122)
  const player = livingShaman(world)
  assert.equal(player.id, 161)
  assert.equal(player.inside, null)
  assert.equal(selectionBuilding(world, nativePosition(world, player))?.model, 19)
}

test('the ordinary Blast card checks the current Prison footprint even after a Move', () => {
  const world = start(15)
  orderMove(world)
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), true)
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'volcano'), false)
  assert.equal(spellTargetError(world, 'blast', { x: 105, z: -31 }), null)
  advance(world, 128)
  const player = livingShaman(world)
  assert.equal(selectionBuilding(world, nativePosition(world, player))?.model, 19)
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), true)
  advance(world, 140)
  assert.equal(livingShaman(world), player)
  assert.equal(selectionBuilding(world, nativePosition(world, player)), undefined)
  assert.equal(world.buildings.find(b => b.id === 160).hp, 260)
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), false)
})

test('the ordinary Blast card requires a flagged model-19 cell after leaving custody', () => {
  const world = start(15)
  orderMove(world)
  // Supplied cell controls for 0040a3f0, independent of the actual rescue.
  const { flags, buildingIds } = world.land
  const pos = nativePosition(world, livingShaman(world))
  const cell = (pos.y >>> 9) * 128 + (pos.x >>> 9)
  assert.equal(cell, 1210)
  assert.equal(buildingIds[cell] & 1023, 160)
  buildingIds[cell] |= 0xc000
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), true)
  flags[cell] &= ~512
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), false)
  flags[cell] |= 512
  buildingIds[cell] = 115
  assert.notEqual(selectionBuilding(world, pos)?.model, 19)
  assert.equal(ordinaryCaptiveBlastBlocked(world, 'blast'), false)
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
  for (const [mission, mode, alternate, restoredMode, move] of [
    [15, 'blast', false, null],
    [15, 'blast', false, null, true],
    [15, 'blast', true, 'blast', true],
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
    if (move) orderMove(world)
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
