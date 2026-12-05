import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/model.ts'
import { addBuilding } from '../app/construction-runtime.ts'
import { buildingPose, buildingShapeCells } from '../app/building-shapes.ts'

// Observe the real write sequence: terrain category refresh can also set/clear
// bit 24, so an assertion on final dock flags alone would be a false positive.
test('grounding a Boat House clears only the dock bit after water classification', () => {
  for (const [q, cell] of [[1, 1029], [2, 771], [3, 1025]]) {
    for (const kind of ['boatHouse', 'tower']) {
      const w = createWorld(20, 'scalable')
      const flags = w.land.flags
      w.land.heights.fill(0)
      flags.fill(0x11000000)
      w.landVersion = w.terrainVersion
      const writes = []
      w.land.flags = new Proxy(flags, {
        get(t, k) {
          const value = t[k]
          return typeof value === 'function' ? value.bind(t) : value
        },
        set(t, k, v) {
          if (k === String(cell)) writes.push([t[k] >>> 0, v >>> 0])
          t[k] = v
          return true
        },
      })
      const b = addBuilding(w, 'blue', kind, {x: -1, z: -25}, true, {angle: q * Math.PI / 2})
      assert.ok(w.buildings.includes(b))
      if (kind === 'boatHouse') {
        assert.ok(buildingShapeCells(buildingPose(b)).some(c => c.index === cell && c.mask & 16))
        assert.deepEqual(writes.at(-1), [0x11000011, 0x10000011])
        assert.equal(flags[cell], 0x10000011)
      } else {
        assert.equal(flags[cell], 0x11000000)
        assert.ok(!writes.some(([a,b]) => (a & 0x1000000) && !(b & 0x1000000)))
      }
    }
  }
})
