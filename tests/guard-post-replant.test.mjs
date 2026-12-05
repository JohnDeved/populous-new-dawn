import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../app/world-initialization.ts'
import { depleteTree, stepScenery } from '../app/world-effects.ts'
import { guardPostClick } from '../app/live-command.ts'
import { cancelInteraction } from '../app/selection-runtime.ts'
import { guardPostCell, guardPostsInCell } from '../app/guard-posts.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

// Native 004a8440 checks the physical class-10/model-16 marker, not a follower's route.
// This integration fixture calls the depletion boundary and advances the wait, not gameplay time.
for (const [label, post, remove, landFlag, expected] of [
  ['present', true, false, 0, 0x1800],
  ['absent', false, false, 0, 0x1600],
  ['removed before replant', true, true, 0, 0x1600],
  ['land flag 8 bypass', true, false, 8, 0x1600],
]) {
  test(`Mission 1 replant at an authored tree: Guard Post ${label}`, () => {
    const w = createWorld(1, 'scalable')
    const tree = w.trees.find(t => t.id === 3)
    const cell = guardPostCell(nativePosition(w, tree))
    assert.equal(cell, 0x1600)
    cancelInteraction(w)
    assert.equal(w.selected.length, 0)
    assert.equal(w.land.landFlags & 8, 0)
    assert.equal(guardPostClick(w, tree), 'rejected')
    depleteTree(w, tree)
    assert.equal(w.replants.length, 1)
    assert.equal(w.replants[0].remaining, 4000)
    w.replants[0].remaining = 1
    if (post) {
      assert.equal(guardPostClick(w, tree), 'placed')
      assert.equal(guardPostsInCell(w.secondaryEffects, cell).length, 1)
    }
    if (remove) assert.equal(guardPostClick(w, tree), 'removed')
    w.land.landFlags |= landFlag
    const count = w.trees.length
    stepScenery(w)
    assert.equal(w.trees.length, count + 1)
    assert.equal(w.replants.length, 0)
    assert.equal(guardPostsInCell(w.secondaryEffects, cell).length, Number(post && !remove))
    const regrown = w.trees.at(-1)
    assert.equal(regrown.sceneryBirth, 'replant')
    assert.equal(guardPostCell(nativePosition(w, regrown)), expected)
  })
}
