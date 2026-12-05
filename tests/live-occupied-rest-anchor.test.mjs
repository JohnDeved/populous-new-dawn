import assert from 'node:assert/strict'
import test from 'node:test'
import { anchorLiveShamanGuard } from '../app/live-movement.ts'
import { addBuilding, addUnit, createWorld } from '../app/model.ts'
import { BuilderTask } from '../app/building-workers.ts'
import { processBuilderWork } from '../app/live-construction-runtime.ts'
import { createLivePerson } from '../app/live-people.ts'
import { browserPosition } from '../app/world-coordinates.ts'

// 00432520: only an occupied *containing cell* substitutes the outside point
// from its low-ten-bit building reference. This live caller then centers it.
// For stock object 107 with anchor (0,0), rotations 0..3 have these outside
// points after 004044b0; literals below are not computed by either port helper.
const outside = [
  [256, 64896],
  [64896, 256],
  [256, 1216],
  [1152, 256],
]
const center = q => (q & 0xfe00) + 256

test('live resting anchor resolves the marked containing cell, not a neighbor or nearby building', () => {
  for (const [q, [ox, oy]] of outside.entries()) {
    for (const [x, y] of [
      [511, 512],
      [512, 511],
      [65535, 0],
      [0, 65535],
    ]) {
      const col = x >>> 9,
        row = y >>> 9,
        i = 128 * row + col
      // Transposed and adjacent cells always point at the decoy.
      const decoy = { id: 6, object: 107, anchor: { x: 8192, y: 8192 }, angle: 0 }
      const real = { id: 37, object: 107, anchor: { x: 0, y: 0 }, angle: (q * Math.PI) / 2 }
      const flags = new Uint32Array(16384).fill(512)
      const buildingIds = new Uint16Array(16384).fill(6)
      const world = { land: { flags, buildingIds }, buildings: [decoy, real], shrines: [] }
      buildingIds[i] = 0xf800 | 37
      for (const isOccupied of [false, true]) {
        flags[i] = isOccupied ? 0x600 : 0x400
        const person = { x, y, anchorX: 123, anchorY: 456, anchorFlags: 17 }
        anchorLiveShamanGuard(world, person, undefined)
        assert.deepEqual(
          [person.anchorX, person.anchorY, person.anchorFlags],
          [center(isOccupied ? ox : x), center(isOccupied ? oy : y), 0]
        )
      }
    }
  }
})

test('assigned builder restart conditionally redirects its resting point, not its work goal', () => {
  for (const [q, [ox, oy]] of outside.entries()) {
    for (const marked of [false, true]) {
      const w = createWorld(7, 'scalable')
      const b = addBuilding(w, 'blue', 'hut', { x: 0, z: 0 }, false, { plan: true })
      b.object = 107
      b.angle = 0
      b.anchor = { x: 8192, y: 8192 }
      const other = addBuilding(w, 'blue', 'hut', { x: 12, z: 12 }, false, { plan: true })
      other.object = 107
      other.angle = (q * Math.PI) / 2
      other.anchor = { x: 0, y: 0 }
      const goal = [8448, 7552],
        probe = [8960, 7552]
      const i = (probe[1] >>> 9) * 128 + (probe[0] >>> 9)
      w.land.flags[i] = marked ? 0x600 : 0x400
      w.land.buildingIds[i] = 0xf800 | other.id
      const u = addUnit(w, 'blue', 'brave', browserPosition({ x: 8192, y: 8192 }))
      const p = createLivePerson(w, u)
      u.work = b.id
      u.native = null
      u.cargo = 1
      u.builder = { task: BuilderTask.Approach, busy: 0, phase: 0, restart: true, person: p }
      w.turn = 101
      processBuilderWork(w, u, b)
      assert.deepEqual([p.goalX, p.goalY], goal)
      assert.deepEqual(
        [p.anchorX, p.anchorY, p.anchorFlags],
        [center(marked ? ox : probe[0]), center(marked ? oy : probe[1]), 0]
      )
    }
  }
})
