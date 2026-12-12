import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { allocateGuardPost, removeGuardPost } from '../app/guard-posts.ts'
import { makeHutSmokeScene } from './support/hut-smoke-scene.mjs'
import { bindSceneEnvironment } from './support/world-environment-scene.mjs'

test('model 7 uses the shared tile for preview and placed posts without mutating geometry or simulation', async () => {
  const store = createGameStore(),
    world = store.getWorld(),
    binding = store.bindPresentation(world)
  const fixture = await makeHutSmokeScene(world)
  const { scene, render } = fixture
  try {
    await bindSceneEnvironment(scene)
    world.mode = 'guardPost'
    world.inputMask = 0
    scene.pointer = { x: 2, z: 30 }
    const slot = allocateGuardPost(world, 54798),
      post = world.secondaryEffects.slots[slot]
    const before = structuredClone(post)
    const seen = new Set()
    const originals = new Map()
    for (let i = 0; i < 10; i++) {
      const snapshot = binding.snapshot()
      scene.templeResourceSnapshot = snapshot
      render()
      seen.add(snapshot.tile)
      for (const group of [scene.guardPostPreview, scene.guardPostMeshes.get(post.serial)]) {
        assert.ok(group.visible)
        const [mesh] = group.children
        const coords = mesh.geometry.getAttribute('uv').array
        const previous = originals.get(group.name)
        if (previous) {
          assert.equal(mesh, previous.mesh)
          assert.deepEqual(coords, previous.coords)
        } else originals.set(group.name, { mesh, coords: coords.slice() })
        assert.equal(mesh.userData.nativeModel, 7)
        assert.equal(mesh.userData.templeResourceEpoch, snapshot.epoch)
        assert.deepEqual(mesh.userData.templeTileOffset.value.toArray(), [
          ((snapshot.tile & 7) - 4) / 8,
          -((snapshot.tile >> 3) - 11) / 32,
        ])
      }
      assert.equal(binding.snapshot(), snapshot)
      assert.deepEqual(post, before)
      binding.advance()
    }
    assert.equal(seen.size, 9)
    assert.equal(originals.size, 2)
    assert.ok(removeGuardPost(world.secondaryEffects, slot))
    world.mode = null
    render()
    assert.equal(scene.guardPostMeshes.size, 0)
    assert.equal(scene.guardPostPreview.visible, false)
  } finally {
    fixture.close()
    binding.release()
  }
})
