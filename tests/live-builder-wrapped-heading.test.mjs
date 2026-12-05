import assert from 'node:assert/strict'
import test from 'node:test'
import { addBuilding, addUnit, createWorld } from '../app/model.ts'
import { buildingOutsidePoint, buildingPose } from '../app/building-shapes.ts'
import { BuilderTask } from '../app/building-workers.ts'
import { processBuilderWork } from '../app/live-construction-runtime.ts'
import { createLivePerson } from '../app/live-people.ts'
import { browserPosition } from '../app/world-coordinates.ts'

test('assigned builders face the wrapped approach goal in native 2048-turn coordinates', () => {
  const cases = [
    [0, 0, 0],
    [128, 0, 512],
    [-128, 0, 1536],
    [0, 128, 0],
    [0, -128, 1024],
    [128, 128, 256],
    [-128, 128, 1792],
    [128, -128, 768],
    [-128, -128, 1280],
    // Independent original atan table words at ratio indexes 64 and 128: 79 and 151.
    [32, 128, 79],
    [64, 128, 151],
    [-64, 128, 1897],
    [128, -64, 663],
    [32767, 0, 512],
    [32768, 0, 1536],
    [32769, 0, 1536],
    [0, 32767, 0],
    [0, 32768, 1024],
    [0, 32769, 1024],
  ]
  for (const [dx, dy, heading] of cases) {
    const w = createWorld(7, 'scalable')
    const b = addBuilding(w, 'blue', 'hut', { x: 247, z: 244 }, false, { plan: true })
    const goal = buildingOutsidePoint(buildingPose(b))
    const start = { x: (goal.x - dx) & 65535, y: (goal.y - dy) & 65535 }
    const u = addUnit(w, 'blue', 'brave', browserPosition(start))
    const p = createLivePerson(w, u)
    u.work = b.id
    u.native = null
    u.cargo = 1
    u.builder = { task: BuilderTask.Approach, busy: 0, phase: 0, restart: true, person: p }
    w.turn = 101
    processBuilderWork(w, u, b)
    assert.deepEqual([p.x, p.y], [start.x, start.y])
    assert.deepEqual([p.goalX, p.goalY], [goal.x, goal.y])
    assert.equal(p.heading, heading, 'wrapped native displacement ' + [dx, dy])
  }
})
