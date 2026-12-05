import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createWorld } from '../app/world-initialization.ts'
import {
  admitDecoration,
  clearanceCellRecord,
  clearanceDecorations,
  clearanceRefsInCell,
  stepClearanceLifecycle,
} from '../app/removable-clearance.ts'

const cellOf = ({ x, y }) => ((y & 65535) >> 9) * 128 + ((x & 65535) >> 9)

test('campaign admission keeps authored neutral scenery out of the person registry', () => {
  const counts = { 18: 1, 19: 17, 22: 33 }
  for (let mission = 1; mission <= 23; mission++) {
    const world = createWorld(mission)
    const decorations = clearanceDecorations(world)
    assert.equal(decorations.length, counts[mission] ?? 0, `mission ${mission}`)
    for (const decoration of decorations) {
      assert.equal(decoration.id, -1 - decoration.slot)
      assert.ok(decoration.model === 7 || decoration.model === 8)
      assert.equal(decoration.status, 'active')
      assert.equal(world.objectCells.objects.has(decoration.id), false)
      const record = clearanceCellRecord(world, decoration.id)
      assert.ok(clearanceRefsInCell(world, cellOf(record)).includes(decoration.id))
    }
    assert.ok(world.objectCells.heads.every(id => id >= 0))
  }
})

for (const model of [7, 8]) {
  test(`model ${model} holds first visit, then unlinks without changing timber or IDs`, () => {
    const world = createWorld(1)
    const authored = { type: 5, owner: 255, model, x: 8, z: 8, angle: 0 }
    const before = structuredClone({
      personRegistry: world.objectCells,
      trees: world.trees,
      id: world.nextId,
      rng: world.randomState,
      cosmetic: world.cosmeticRandom,
    })
    admitDecoration(world, { ...authored, index: 10000 })
    admitDecoration(world, { ...authored, index: 10001 })
    const [target, neighbor] = clearanceDecorations(world)
    const targetRecord = clearanceCellRecord(world, target.id)
    const cell = cellOf(targetRecord)
    assert.equal(targetRecord.cellPrevious, neighbor.id)
    assert.equal(clearanceCellRecord(world, neighbor.id).cellNext, target.id)

    target.status = 'burn-requested'
    stepClearanceLifecycle(world)
    assert.deepEqual([target.status, target.visit, target.budget], ['burning', 1, 100])
    assert.equal(clearanceCellRecord(world, target.id), targetRecord)
    stepClearanceLifecycle(world)
    assert.deepEqual([target.status, target.visit, target.budget], ['retired', 2, 96])
    assert.equal(clearanceCellRecord(world, target.id), undefined)
    assert.equal(clearanceCellRecord(world, neighbor.id).cellNext, 0)
    assert.deepEqual(clearanceRefsInCell(world, cell), [neighbor.id])
    assert.equal(neighbor.status, 'active')
    stepClearanceLifecycle(world)
    assert.deepEqual(clearanceDecorations(structuredClone(world)), [target, neighbor])
    assert.deepEqual(
      {
        personRegistry: world.objectCells,
        trees: world.trees,
        id: world.nextId,
        rng: world.randomState,
        cosmetic: world.cosmeticRandom,
      },
      before
    )
  })
}
