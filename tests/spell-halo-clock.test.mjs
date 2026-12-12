import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

async function setup() {
  const { createWorld, advanceGame } = await loadSceneFixture()
  const { spellHaloDrawVisit, updateSpellHalo } = await import('../app/scene-effects.ts')
  const world = createWorld(2)
  world.inputMask = 0
  world.mode = 'blast'
  const range = new THREE.Group()
  for (let i = 0; i < 85; i++) {
    const pair = new THREE.Group()
    pair.add(new THREE.Sprite(), new THREE.Sprite())
    range.add(pair)
  }
  const scene = {
    world,
    range,
    halo: { angle: 0, frame: 0 },
    globe: {},
    overviewActive: false,
    hoveredSpell: 0,
    locate() {},
    view: { config: { scaledSprites: 0 }, project: () => ({ flags: 0, z: 0 }) },
  }
  const clock = { animationTime: 0, animationFrame: 0, drawVisit: () => spellHaloDrawVisit(scene) }
  function show(dt) {
    advanceGame(world, clock, dt)
    updateSpellHalo(scene)
    return range.children[0].userData.halo?.frame
  }
  return { scene, world, clock, show }
}

test('redrawing the same hover cannot rotate the halo', async () => {
  const { scene, world, show } = await setup()
  world.mode = null
  scene.hoveredSpell = 2
  show(0)
  const before = scene.range.children.map(g => g.userData.halo)
  assert.ok(scene.range.visible)
  show(0)
  assert.deepEqual(
    scene.range.children.map(g => g.userData.halo),
    before
  )
})

test('one halo step per draw at 12, 30, 60 and 144 Hz, including catch-up and ordinary pause', async () => {
  for (const hz of [12, 30, 60, 144]) {
    const { scene, world, clock, show } = await setup()
    for (const paused of [false, true]) {
      world.paused = paused
      const start = world.turn
      for (let i = 1; i <= hz; i++) {
        const frame = show(1 / hz)
        const visits = (paused ? 24 : 0) + Math.floor((i * 24) / hz)
        assert.equal(scene.halo.angle, 8 * visits)
        assert.equal(frame, 1466 + (visits % 12))
      }
      assert.equal(world.turn - start, paused ? 0 : 12)
      assert.equal(clock.animationFrame, 24)
    }
  }
})

test('hidden and globe visits advance the sprite clock only, then resume the stored angle', async () => {
  const { scene, world, show } = await setup()
  scene.halo.angle = 65528
  world.mode = null
  show(2 / 24)
  assert.equal(scene.range.visible, false)
  scene.overviewActive = true
  world.mode = 'blast'
  show(3 / 24)
  assert.ok(scene.globe.spellRange)
  assert.equal(scene.range.visible, false)
  assert.equal(scene.halo.angle, 65528)
  scene.overviewActive = false
  assert.equal(show(1 / 24), 1472)
  assert.equal(scene.halo.angle, 0)
  for (const [index, g] of scene.range.children.entries())
    assert.equal(g.userData.halo.frame, 1466 + ((6 + index) % 12))
})
