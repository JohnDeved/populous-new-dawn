import assert from 'node:assert/strict'
import test from 'node:test'
import { buildingPose } from '../app/building-shapes.ts'
import { buildingPlanPose } from '../app/construction-runtime.ts'
import { createGameStore } from '../app/game-store.ts'
import { createWorld, placeBuilding, tick } from '../app/model.ts'
import { browserPosition } from '../app/world-coordinates.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

test('building poses snap both native axes, and ordinary placement stores the snapped pose', () => {
  const shape = { buildingDirections: { hut: 0 } }
  for (let x = 0; x < 65536; x++) {
    const y = 65535 - x
    const pose = buildingPlanPose(shape, 'hut', browserPosition({ x, y }))
    assert.equal(pose.anchorX, x & 0xfe00)
    assert.equal(pose.anchorY, y & 0xfe00)
  }
  const world = createWorld(1, 'scalable')
  const target = { x: -1.85, z: 31.85 }
  const raw = nativePosition(world, target)
  assert.ok(raw.x & 511)
  assert.ok(raw.y & 511)
  assert.equal(placeBuilding(world, 'hut', target), true)
  const { anchorX, anchorY } = buildingPose(world.buildings.at(-1))
  assert.deepEqual([anchorX, anchorY], [raw.x & 0xfe00, raw.y & 0xfe00])
})

test('ordinary Mission 4 Matak requests a Tower when there is no existing Tower or pending task', () => {
  const store = createGameStore()
  store.startMission(4)
  const world = store.getWorld()
  const ai = world.campaignAIs[3]
  const towers = () => world.buildings.filter(b => b.team === 'green' && b.kind === 'tower' && b.hp > 0)
  const orders = () => ai.tasks.filter(t => t.flags & 1 && t.type === 0 && t.requested === 4)
  assert.deepEqual(towers(), [])
  assert.deepEqual(orders(), [])
  let requested = false
  for (let i = 0; i < 96 && !towers().length; i++) {
    tick(world, 1 / 12)
    if (!towers().length && orders().length) requested = true
  }
  assert.ok(requested, 'the ordinary producer emitted an active model-4 request before a plan existed')
  assert.equal(towers().length, 1)
  assert.equal(towers()[0].progress, 0)
})

test('guard area handoff retains the same order with or without a viable nearby enemy', async () => {
  const { addUnit } = await import('../app/world-state.ts')
  const { issueGuardPostCommand } = await import('../app/live-command.ts')
  const { stepLiveBuildingAttack } = await import('../app/live-building-combat.ts')
  const { currentPersonOrder } = await import('../app/person-orders.ts')
  const { syncLivePersonCells } = await import('../app/live-people.ts')
  for (const encounter of [false, true]) {
    const world = createWorld(1)
    const { x, z } = world.units[0]
    // Give the authored terrain one controlled cohort and leave orders to the real command.
    world.units.length = 0
    const unit = addUnit(world, 'blue', 'warrior', { x, z })
    world.selected = [unit.id]
    const native = nativePosition(world, unit)
    const cell = ((native.x >>> 8) & 254) | (native.y & 0xfe00)
    assert.equal(issueGuardPostCommand(world, world.manaWorld.playerTribe, cell), true)
    const person = unit.native
    const order = currentPersonOrder(world.buildingOrders, person)
    assert.equal(order.model, 11)
    assert.deepEqual([person.commandAux, person.substate], [0, 0])
    const enemy = encounter ? addUnit(world, 'red', 'warrior', { x: x + 2, z }) : null
    if (enemy) syncLivePersonCells(world)
    stepLiveBuildingAttack(world, unit)
    assert.equal(currentPersonOrder(world.buildingOrders, person), order)
    assert.equal(order.references, 1)
    assert.deepEqual(
      [person.commandAux, person.substate, person.workTarget],
      enemy ? [0, 2, enemy.id] : [1, 0, 0],
    )
  }
})

test('AI spell dispatch selects defense only inside the acting tribe territory', async () => {
  const { dispatchSpellTargets } = await import('../app/computer-spells.ts')
  const { createWorldState } = await import('../app/world-state.ts')
  const { nativeCellIndex } = await import('../app/world-terrain-runtime.ts')
  // Controlled region bits and one hostile object; observe callback, not a spell effect.
  const tribe = 2
  const own = 1 << (tribe + 4)
  const foreign = 1 << (1 + 4)
  const target = 0x5743
  const snapped = 0x5642

  function run(regionFlags, model = 3) {
    const {land} = createWorldState(1)
    land.regions[nativeCellIndex(snapped)] = regionFlags
    const p = {
      class: 1, model, tribe: 1, state: 0, x: 0x4300, y: 0x5700,
      flags2: 0, flags4: 0, assignment: 0, disguise: 0,
    }
    const world = {tribe, alliances: 0, cells: new Map([[snapped, [p]]]), terrainFlags: () => 0}
    const scan = {cursor: 0, limit: 0, paused: 0, targets: [target, 0, 0, 0]}
    const entries = Array.from({length: 8}, (_, i) =>
      i < 2 ? {model: i === 0 ? 1 : 5, people: 1, mode: i === 0 ? 1 : 0} :
      {model: 0, people: 0, mode: 0})
    const ranges = [4, 4, 0, 0, 0, 0, 0, 0]
    const caster = {x: 0x4300, y: 0x5700, height: 128, flags2: 0, casting: {flags: 0}}
    const casts = [], reads = []
    dispatchSpellTargets(world, scan, entries, ranges, caster, 0, 0, {
      regionFlags: cell => {reads.push(cell); return land.regions[nativeCellIndex(cell)]},
      categoryFlags: () => 0,
      cast: (spell, cell) => casts.push([spell, cell]),
    })
    assert.deepEqual(reads, [snapped])
    assert.deepEqual(scan.targets, [0, 0, 0, 0])
    return {casts, ranges: ranges.slice(0, 2)}
  }
  assert.deepEqual(run(own), {casts: [[1, target]], ranges: [4, 0]})
  assert.deepEqual(run(own | foreign), {casts: [[1, target]], ranges: [4, 0]})
  assert.deepEqual(run(foreign), {casts: [[5, target]], ranges: [0, 4]})
  assert.deepEqual(run(0), {casts: [[5, target]], ranges: [0, 4]})
  assert.deepEqual(run(own, 2), {casts: [], ranges: [0, 0]})
  assert.deepEqual(run(foreign, 2), {casts: [[5, target]], ranges: [0, 4]})
})
