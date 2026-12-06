import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as THREE from 'three'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

test('actual Erosion terrain updates repaint the minimap once per new land version', async () => {
  const { createWorld, command, tick } = await loadSceneFixture()
  const { updateTerrainTexture } = await import('../app/scene-terrain-runtime.ts')
  const { GameScene } = await import('../app/scene.ts')
  const { MinimapRenderer } = await import('../app/minimap-renderer.ts')
  const { readTerrainTextures } = await import('../app/terrain-texture.ts')
  const raw = readFileSync(new URL('../public/original/landscape.bin', import.meta.url))
  const textures = readTerrainTextures(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  let calls = []
  const canvas = () => ({
    getContext: () => ({
      putImageData: ({ data }) => calls.push(createHash('sha256').update(data).digest('hex')),
      drawImage() {}, clearRect() {}, setTransform() {}, resetTransform() {}, fillRect() {},
    }),
    getBoundingClientRect: () => ({ width: 256, height: 256 }),
  })
  const descriptors = new Map()
  for (const [name, value] of Object.entries({
    document: { createElement: canvas },
    Image: class {},
    ImageData: class { constructor(data) { this.data = data } },
    DOMMatrix: class { inverse() { return this } },
  })) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { configurable: true, value })
  }

  function run(active) {
    const world = createWorld(3)
    const head = world.shrines.find(s => s.id === 101)
    const shaman = world.units.find(u => u.id === 46)
    while (world.turn < 73) tick(world, 1 / 12)
    if (active) {
      world.selected = [shaman.id]
      assert.ok(command(world, { id: head.id, x: head.x, z: head.z }))
    }
    while (world.turn < 595) tick(world, 1 / 12)
    const scene = {
      world, viewPoint: shaman, cameraBearing: 0, mini: canvas(),
      minimap: new MinimapRenderer(), terrainTextures: textures,
      terrainMap: new THREE.DataTexture(new Uint8Array(4096 * 4096 * 4), 4096, 4096),
      terrainUpload: new THREE.DataTexture(), terrainShadows: new Uint8Array(16384),
      renderer: { getContext: () => ({ isContextLost: () => true }) },
    }
    const draw = () => {
      updateTerrainTexture(scene)
      GameScene.prototype.drawMinimap.call(scene)
    }
    calls = []
    draw()
    assert.equal(calls.length, 1)
    let previous = world.land.heights.slice()
    const observed = []
    for (let i = 0; i < 4; i++) {
      const version = world.landVersion, before = calls.length
      tick(world, 1 / 12)
      draw()
      draw()
      observed.push([world.turn, world.landVersion - version,
        world.land.heights.filter((height, j) => height !== previous[j]).length, calls.length - before])
      previous = world.land.heights.slice()
    }
    return { observed, uploads: calls }
  }

  try {
    const control = run(false), erosion = run(true)
    assert.deepEqual(control.observed, [596, 597, 598, 599].map(turn => [turn, 0, 0, 0]))
    assert.deepEqual(erosion.observed, [44, 41, 39, 38].map((cells, i) => [596 + i, 1, cells, 1]))
    assert.equal(erosion.uploads[0], control.uploads[0])
    assert.equal(erosion.uploads.length, 5)
    assert.equal(new Set(erosion.uploads).size, 5)
  } finally {
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
})
