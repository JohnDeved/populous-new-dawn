import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, placeBuilding, select, tick } from '../app/model.ts'

test('authored construction reserves the next eligible tree when its first choice has the native closed bit', () => {
  // Keep the earlier search turn and all four reservation masks as a gate-off control.
  for (const [housing, first, turn] of [[false, 2173, 161], [true, 2173, 177]]) {
    for (const flags of [0, 0x100000, 0x400000, 0x500000]) {
      const world = createWorld(1, 'scalable')
      const advance = turn => {
        while (world.turn < turn && world.status === 'playing') tick(world, 1 / 12)
        assert.equal(world.turn, turn)
      }
      advance(1)
      if (!housing) world.ai.states &= ~8
      advance(120)
      select(world, 'brave')
      assert.ok(placeBuilding(world, 'hut', { x: -2, z: 32 }))
      const site = world.buildings.at(-1),
        worker = world.units.find(u => u.id === first)
      advance(turn - 3)
      const primary = world.trees.find(t => t.id === 25)
      assert.equal(primary.logs, 4)
      // Supply only a candidate reservation bit, after normal plan and search admission.
      primary.flags4 = flags
      advance(turn - 1)
      assert.equal(worker.tree, null)
      assert.equal(worker.work, site.id)
      assert.equal(worker.builder.phase, 24)
      advance(turn)
      const closed = !!(flags & 0x100000)
      assert.equal(worker.tree, closed ? 22 : 25)
      assert.equal(primary.flags4, flags)
      assert.equal(primary.logs, 4)
      assert.equal(primary.reservations, closed ? undefined : 1)
      assert.equal(world.trees.find(t => t.id === worker.tree).reservations, 1)
    }
  }
})
