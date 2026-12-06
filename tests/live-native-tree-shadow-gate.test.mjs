import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/world-initialization.ts'
import { syncLandscapeObjects } from '../app/world-terrain-runtime.ts'

test('native scenery initializer object and shadow gate reach live tree registration', () => {
  const world = createWorld(4)
  // 0x4a67d0 reads the object ID and shadow-enable bit from separate columns
  // of the native scenery table. Models 1, 3 and 6 supply independent object
  // and bank-2 shape anchors; the model-11 log has the shadow bit clear.
  const cases = [
    { slot: 8, model: 1, object: 13, shapeIndex: 0, anchorX: 18432, anchorY: 1536 },
    { slot: 9, model: 3, object: 15, shapeIndex: 5, anchorX: 14848, anchorY: 7680 },
    { slot: 10, model: 6, object: 18, shapeIndex: 5, anchorX: 15360, anchorY: 8704 },
  ]
  const trees = cases.map(({ slot, model }) => {
    const tree = world.trees.find(candidate => candidate.authoredSlot === slot)
    assert.ok(tree)
    tree.model = model
    return tree
  })

  syncLandscapeObjects(world)
  for (const [index, { object, shapeIndex, anchorX, anchorY }] of cases.entries())
    assert.deepEqual(world.sceneryShadows.get(trees[index].id), {
      object,
      shapeIndex,
      anchorX,
      anchorY,
    })

  trees[1].model = 11
  syncLandscapeObjects(world)
  assert.equal(world.sceneryShadows.has(trees[1].id), false)
  assert.equal(world.sceneryShadows.get(trees[0].id)?.object, 13)
  assert.equal(world.sceneryShadows.get(trees[2].id)?.object, 18)
})
