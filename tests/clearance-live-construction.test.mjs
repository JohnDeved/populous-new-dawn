import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SceneryPhase } from '../app/building-clearing.ts'
import { buildingFootprintCells } from '../app/building-shapes.ts'
import {
  browserPosition,
  buildingPose,
  command,
  createWorld,
  placeBuilding,
  selectUnit,
  tick,
  TURNS_PER_SECOND,
} from '../app/model.ts'
import {
  admitDecoration,
  clearanceCellRecord,
  clearanceDecorations,
  clearanceRefsInCell,
} from '../app/removable-clearance.ts'

// Controlled fixture: same legal Hut footprint and position in both arms.
// Only the object at the site differs; no task, phase, timer or status is seeded.
for (const model of [7, 1]) {
  test(`live worker clears footprint model ${model} through the correct resource path`, () => {
    const world = createWorld(1, 'scalable')
    assert.ok(placeBuilding(world, 'hut', { x: 8, z: 32 }))
    const hut = world.buildings.at(-1)
    const worker = world.units.find(unit => unit.kind === 'brave' && unit.team === 'blue')
    const [cell] = buildingFootprintCells(buildingPose(hut))
    const site = browserPosition({ x: (cell % 128) * 512 + 256, y: (cell >> 7) * 512 + 256 })
    let decoration, timber
    if (model === 7) {
      admitDecoration(world, { type: 5, model, owner: 255, index: 10000, ...site, angle: 0 })
      decoration = clearanceDecorations(world)[0]
      assert.ok(clearanceRefsInCell(world, cell).includes(decoration.id))
    } else {
      timber = { id: world.nextId++, model, logs: 3, ...site }
      world.trees.push(timber)
    }
    const target = decoration ?? timber
    selectUnit(world, worker.id, false)
    assert.ok(command(world, { x: hut.x, z: hut.z, id: hut.id }))

    const trace = []
    for (let i = 0; i < 110; i++) {
      tick(world, 1 / TURNS_PER_SECOND)
      const task = worker.builder
      const person = task?.person
      if (person?.target !== target.id) continue
      trace.push({
        phase: task.phase,
        cargo: worker.cargo,
        retreat: !!(person.flags2 & 0x8000),
        status: decoration?.status,
        visit: decoration?.visit,
        budget: decoration?.budget,
        linked: !!clearanceCellRecord(world, target.id),
      })
      if (
        decoration
          ? trace.some(row => row.retreat) && task.phase === SceneryPhase.Rest
          : worker.cargo > 0
      )
        break
    }

    assert.ok(trace.some(row => row.phase === SceneryPhase.Approach))
    assert.ok(trace.some(row => row.phase === SceneryPhase.Inspect))
    if (decoration) {
      assert.ok(trace.some(row => row.phase === SceneryPhase.Remove))
      const transitions = trace.filter((row, i) => row.status !== trace[i - 1]?.status)
      assert.deepEqual(
        transitions.map(row => [row.status, row.visit, row.budget, row.linked]),
        [
          ['active', undefined, undefined, true],
          ['burn-requested', undefined, undefined, true],
          ['burning', 1, 100, true],
          ['retired', 2, 96, false],
        ]
      )
      assert.ok(trace.some(row => row.phase === SceneryPhase.Retreat && row.retreat))
      assert.equal(trace.at(-1).phase, SceneryPhase.Rest)
      assert.equal(trace.at(-1).retreat, false)
      assert.ok(trace.every(row => row.cargo === 0))
      assert.ok(!clearanceRefsInCell(world, cell).includes(decoration.id))
      assert.ok(!world.trees.some(tree => tree.id === decoration.id))
    } else {
      assert.ok(trace.some(row => row.phase === SceneryPhase.Harvest))
      assert.ok(trace.every(row => row.phase !== SceneryPhase.Remove && !row.retreat))
      assert.equal(trace.at(-1).phase, SceneryPhase.Deposit)
      assert.ok(trace.at(-1).cargo > 0)
      assert.ok(timber.logs < 3)
      assert.deepEqual(clearanceDecorations(world), [])
    }
  })
}
