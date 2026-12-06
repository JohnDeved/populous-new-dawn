import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { loadSceneFixture, makeSceneFixture } from './support/bloodlust-scene.mjs'

const original = JSON.parse(readFileSync(new URL('./fixtures/tornado-original.json', import.meta.url)))

test('the Tornado draw caller writes each signed AL palette to its own particle material', async () => {
  const { createWorld } = await loadSceneFixture()
  const world = createWorld(1)
  const { scene, close } = await makeSceneFixture(world)
  try {
    const { makeTornado, drawTornado } = await import('../app/scene-tornado.ts')
    const { createTornado } = await import('../app/tornado.ts')
    const tornado = createTornado(world.land, { x: 16384, y: 16384, h: 512 }, { x: 0, y: 0 }, 0, world, 7)
    const group = makeTornado(tornado)
    try {
      const selectors = [-2, -1, 3, 4, 5]
      assert.equal(tornado.particles.length, 16)
      assert.equal(group.children.length, 16)
      // Control the palette inputs, not the production draw or its material uniforms.
      for (const shift of [0, 1]) {
        for (const p of tornado.particles) p.palette = selectors[(p.ordinal + shift) % selectors.length]
        drawTornado(scene, group, tornado)
        for (const anchor of group.children) {
          const selector = selectors[(anchor.userData.ordinal + shift) % selectors.length]
          const tint = anchor.children[0].material.userData.tornadoTint.value
          assert.deepEqual(tint.toArray().map(channel => Math.round(channel * 255)),
            original.paletteTints[selector], `particle ${anchor.userData.ordinal}, AL palette ${selector}`)
        }
      }
    } finally {
      scene.releaseGroup(group)
    }
  } finally {
    close()
  }
})
