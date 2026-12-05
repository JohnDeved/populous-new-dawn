import assert from 'node:assert/strict'
import test from 'node:test'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { stepDamagedBuilding } from '../app/building-runtime.ts'
import { buildingOutsidePoint, buildingPose, buildingRepairArea } from '../app/building-shapes.ts'
import { orderEffects } from '../app/live-movement.ts'
import { createLivePerson, syncLivePersonCells } from '../app/live-people.ts'
import { browserPosition, command, createWorld, nativePosition, tick } from '../app/model.ts'
import { moveObjectInCells, objectsInCell, removeObjectFromCell } from '../app/object-cells.ts'
import rules from '../app/original-rules.json' with { type: 'json' }
import { attachPersonOrder } from '../app/person-orders.ts'

function prepareRealStrike() {
  const world = createWorld(15),
    prison = world.buildings.find(building => building.kind === 'prison'),
    brave = world.units.find(unit => unit.team === 'blue' && unit.kind === 'brave')
  Object.assign(brave, browserPosition(buildingOutsidePoint(buildingPose(prison))), {
    inside: null,
    native: null,
    // This test isolates Prison attack ownership; live enemy Firewarriors now shoot it.
    hp: 1000,
  })
  syncLivePersonCells(world)
  world.selected = [brave.id]
  assert.equal(command(world, prison), true)
  for (let turn = 0; turn < 120 && !prison.damageState?.damage; turn++) tick(world, 1 / 12)
  assert.equal(brave.native.commandStatus, 19)
  assert.equal(prison.damageState.damage, 7)

  return { world, prison, brave }
}

for (const variant of [
  'matching',
  'init-locked',
  'other-command',
  'other-target',
  'outside-shape',
  'other-class',
  'other-state',
  'unlinked',
])
  test(`Prison attacker release: ${variant}`, () => {
    const { world, prison, brave } = prepareRealStrike()
    const p = brave.native
    if (variant === 'unlinked') removeObjectFromCell(world.objectCells, p)
    if (variant === 'other-class') p.class = 2
    if (variant === 'other-state') p.state = 11
    p.flags4 |= 0x80 // observable cleanup sentinel in every arm
    if (variant === 'init-locked') p.flags2 |= 0x100000
    if (variant === 'other-command') p.commandStatus = 21
    if (variant === 'other-target') p.workTarget = prison.id + 1
    if (variant === 'outside-shape')
      moveObjectInCells(world.objectCells, p, { x: p.x - 2048, y: p.y, h: p.h })
    const cells = buildingRepairArea(buildingPose(prison)).cells,
      cell = (p.y >>> 9) * 128 + (p.x >>> 9),
      linked = [...objectsInCell(world.objectCells, (p.y & 0xfe00) | ((p.x >>> 8) & 254))].some(
        x => x === p
      )
    assert.equal(linked, variant !== 'unlinked')
    assert.equal(cells.includes(cell), variant !== 'outside-shape')
    const snap = () => [
      p.state,
      p.previousState,
      p.commandStatus,
      p.workTarget,
      p.flags4,
      p.flags2,
      p.commands.slice(),
      p.immediateCommand,
    ]
    const before = snap()
    // Seed the destruction threshold after a real strike; this is not a normal rescue.
    prison.damageState.damage = 22001
    stepDamagedBuilding(world, prison)
    assert.equal(prison.hp, 0)
    if (variant === 'matching' || variant === 'init-locked') {
      assert.equal(p.flags4 & 128, 0)
      assert.equal(p.commandStatus, 0)
      assert.deepEqual(p.commands, [0, 0, 0, 0, 0, 0, 0, 0])
      assert.equal(p.state, variant === 'matching' ? 41 : 10)
      assert.equal(p.previousState, variant === 'matching' ? 10 : before[1])
    } else assert.deepEqual(snap(), before)
  })

for (const variant of ['shared-reference', 'other-building'])
  test(`Prison attacker release: ${variant}`, () => {
    const { world, prison, brave } = prepareRealStrike()
    const p = brave.native

    const id = p.commands.find(Boolean),
      order = world.buildingOrders.records[id]
    if (variant === 'shared-reference') {
      const second = world.units.find(
        u => u.kind === 'brave' && u.team === 'blue' && u !== brave && u.hp > 0
      )
      const q = second.native ?? createLivePerson(world, second)
      second.native = q
      const slot = q.commands.indexOf(0)
      assert.ok(slot >= 0)
      const ptr = world.buildingOrders.active,
        n = order.references
      attachPersonOrder(world.buildingOrders, q, id, slot, orderEffects(world))
      assert.equal(order.references, n + 1)
      assert.equal(world.buildingOrders.active, ptr)
      const old = q.commands.slice()
      // Seed the destruction threshold after a real strike; this is not a normal rescue.
      prison.damageState.damage = 22001
      stepDamagedBuilding(world, prison)
      assert.equal(prison.hp, 0)
      assert.equal(p.state, 41)
      assert.equal(order.references, n)
      assert.equal(world.buildingOrders.active, ptr)
      assert.equal(q.commands.includes(id), true)
      assert.deepEqual(q.commands, old)
    } else {
      const hut = world.buildings.find(b => b.kind === 'hut' && b.hp > 0)
      assert.ok(hut)
      p.workTarget = hut.id
      const pos = nativePosition(world, hut),
        to = { ...pos, x: (pos.x & 0xfe00) + 256, y: (pos.y & 0xfe00) + 256 }
      moveObjectInCells(world.objectCells, p, to)
      const cell = (p.y >>> 9) * 128 + (p.x >>> 9)
      assert.ok(buildingRepairArea(buildingPose(hut)).cells.includes(cell))
      const b = ensureBuildingDamage(hut)
      b.plan.remaining = 1
      b.damage = rules.buildingDamageThreshold[b.model] + 1
      const before = [p.state, p.commandStatus, p.workTarget, p.commands.slice(), order.references]
      stepDamagedBuilding(world, hut)
      assert.equal(hut.hp, 0)
      assert.deepEqual(
        [p.state, p.commandStatus, p.workTarget, p.commands.slice(), order.references],
        before
      )
    }
  })
