import test from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../decomp/exports.json' with { type: 'json' }
import rules from '../app/original-rules.json' with { type: 'json' }
import { stepBuildingScenery, stepBuildingPeople, SceneryPhase } from '../app/building-clearing.ts'
import { restingCellAvailable } from '../app/resting-slots.ts'
import { resetPersonMotion, defaultPersonState } from '../app/person-state.ts'
import {
  createWorld,
  addUnit,
  placeBuilding,
  tick,
  buildingPose,
  nativePosition,
  browserPosition,
  command,
  unitAnimationSource,
} from '../app/model.ts'
import { buildingFootprintCells } from '../app/building-shapes.ts'

test('supplied removable scenery triggers five live retreat visits, then stops the departing Brave', () => {
  const w = createWorld()
  w.manaWorld.gameFlags = 32
  w.selected = w.units.filter(u => u.kind === 'brave' && u.team === 'blue').map(u => u.id)
  assert.ok(placeBuilding(w, 'hut', { x: -2, z: 32 }))
  const b = w.buildings.at(-1),
    cell = buildingFootprintCells(buildingPose(b))[0]
  const tree = w.trees.find(t => t.model === 1)
  Object.assign(tree, browserPosition({ x: (cell & 127) * 512 + 256, y: (cell >> 7) * 512 + 256 }))
  for (let n = 0; n < 2000 && !w.units.some(u => u.builder?.task === 3); n++) tick(w, 1 / 12)
  assert.ok(w.units.some(u => u.builder?.task === 3))
  // Controlled fixture: ordinary mission initialization does not admit authored model 7.
  tree.model = 7
  tree.logs = 1
  const trace = []
  let workerId
  let burning = false,
    retreating = false,
    visibleFire = false
  for (let n = 0; n < 500 && b.preparation; n++) {
    tick(w, 1 / 12)
    const u = w.units.find(
      u =>
        u.builder?.task === 3 &&
        u.builder.person?.target === tree.id &&
        (u.builder.phase === 20 || u.builder.phase === 13)
    )
    if (u) workerId = u.id
    const p = w.units.find(u => u.id === workerId)?.builder
    if (p?.task === 3 && [20, 13, 4].includes(p.phase))
      trace.push([
        w.turn,
        p.phase,
        p.person.timer,
        !!(p.person.flags2 & 0x8000),
        p.person.speed,
        !!tree.burn,
      ])
    burning ||= !!tree.burn?.started && tree.logs === 1
    visibleFire ||= w.effects.some(fx => fx.fire && Math.hypot(fx.x - tree.x, fx.z - tree.z) < 0.01)
    retreating ||= w.units.some(
      u => u.builder?.task === 3 && u.builder.phase === SceneryPhase.Retreat
    )
  }
  assert.deepEqual(trace.slice(0, 7), [
    [200, 20, 0, false, 0, false],
    [201, 13, 0, false, 0, true],
    [202, 13, 4, true, 77, true],
    [203, 13, 3, true, 77, true],
    [204, 13, 2, true, 77, true],
    [205, 13, 1, true, 77, true],
    [206, 4, 0, false, 0, true],
  ])
  assert.ok(burning && retreating)
  assert.equal(tree.logs, 0)
  assert.equal(b.preparation, undefined)
  assert.ok(visibleFire)
})
