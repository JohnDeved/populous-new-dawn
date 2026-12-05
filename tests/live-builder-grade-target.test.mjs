import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding, addUnit, createWorld, nativePosition, buildingPose } from '../app/model.ts'
import { buildingGradeVertices } from '../app/building-shapes.ts'
import { createLivePerson } from '../app/live-people.ts'
import { processBuilderWork } from '../app/live-construction-runtime.ts'
import { BuilderTask } from '../app/building-workers.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

test('a live task-8 grade strike targets zero only on water-edge vertices of both dock variants', () => {
  for (const [kind, model] of [
    ['boatHouse', 13],
    ['boatHouse', 14],
    ['hut', 1],
  ]) {
    const w = createWorld(7, 'scalable')
    const b = addBuilding(w, 'blue', kind, { x: -73, z: 25 }, false, { plan: true })
    b.object = rules.buildingObjects[model]
    const u = addUnit(w, 'blue', 'brave', { x: -75, z: 27 })
    const p = createLivePerson(w, u)
    u.native = null
    u.work = b.id
    const points = buildingGradeVertices(buildingPose(b))
    const types = kind === 'hut' ? [false] : [false, true]
    for (const edge of types) {
      const i = points.findIndex(v => !!(v.mask & 128) === edge)
      assert.notEqual(i, -1)
      for (const height of [9, -9]) {
        Object.assign(b.preparation, { model, height, revalidate: true })
        const target = edge && kind === 'boatHouse' ? 0 : height
        const { index } = points[i]
        const start = target + 1
        w.land.heights[index] = start
        const pos = nativePosition(w, u)
        Object.assign(p, { assignment: 0, goalX: pos.x & 65535, goalY: pos.y & 65535 })
        u.builder = { task: BuilderTask.Level, phase: 9, busy: i, restart: false, person: p }
        processBuilderWork(w, u, b)
        assert.equal(w.land.heights[index], target)
        assert.equal(u.builder.phase, 4)
        assert.equal(b.preparation.revalidate, false)
      }
    }
  }
})
