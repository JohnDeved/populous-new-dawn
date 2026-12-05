import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, addUnit, createWorld } from '../app/model.ts'
import { buildingInsidePoint, buildingOutsidePoint, buildingPose } from '../app/building-shapes.ts'
import { BuilderTask } from '../app/building-workers.ts'
import { processBuilderWork } from '../app/live-construction-runtime.ts'
import { createLivePerson } from '../app/live-people.ts'
import rules from '../app/original-rules.json' with { type: 'json' }

function nativeDraw(state) {
  const x = (Math.imul(state, 9377) + 9439) >>> 0
  return ((x >>> 13) | (x << 19)) >>> 0
}
function expectedGoal(center, draw, model) {
  const a = draw % 2048
  const distance = Math.trunc(rules.buildingWorkRadius[model] / 2)
  return [a, (a + 512) % 2048].map(
    (angle, i) =>
      ([center.x, center.y][i] + Math.floor((rules.sine[angle] * distance) / 65536)) & 65535
  )
}

test('live task-1 plan approach rolls the original half-radius offset only without carried timber', () => {
  for (const [kind, model] of [
    ['hut', 1],
    ['temple', 5],
    ['boatHouse', 13],
  ]) {
    for (const seed of [0, 0x12345678, 0xffffffff]) {
      for (const cargo of [0, 1]) {
        const w = createWorld(7, 'scalable')
        const b = addBuilding(w, 'blue', kind, { x: 247, z: 244 }, false, { plan: true })
        const u = addUnit(w, 'blue', 'brave', { x: 240, z: 240 })
        const p = createLivePerson(w, u)
        u.work = b.id
        u.native = null
        u.cargo = cargo
        u.builder = { task: BuilderTask.Approach, busy: 0, phase: 0, restart: true, person: p }
        w.turn = 101
        w.randomState = seed
        const firstDraw = nativeDraw(seed)
        const pose = buildingPose(b),
          outside = buildingOutsidePoint(pose)
        const expected = cargo
          ? [outside.x, outside.y]
          : expectedGoal(buildingInsidePoint(pose), firstDraw, model)
        processBuilderWork(w, u, b)
        assert.deepEqual([p.goalX, p.goalY], expected)
        assert.equal(w.randomState, cargo ? firstDraw : nativeDraw(firstDraw))
        assert.deepEqual(
          [u.builder.task, u.builder.phase, u.builder.restart],
          [BuilderTask.Approach, 15, false]
        )
        assert.equal(u.cargo, cargo)
      }
    }
  }
})
