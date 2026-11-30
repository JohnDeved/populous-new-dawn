import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { readTerrainTextures, terrainAtlas } from '../app/terrain-texture.ts'

const { createWorld } = await loadSceneFixture()
const { GlobeRenderer } = await import('../app/globe-renderer.ts')
const view = { x: 0, y: 0, width: 320, height: 240 }

function withGlobe(run) {
  const previousDocument = globalThis.document, previousImage = globalThis.Image
  const context = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) }
  globalThis.Image = class { complete = false }
  try {
    const globe = new GlobeRenderer(), world = createWorld(2)
    const textures = readTerrainTextures(new ArrayBuffer(386048))
    textures.palette.set([21, 35, 72, 255, 55, 88, 180, 255])
    for (let i = 0; i < textures.colors.length; i++) textures.colors[i] = i % 2
    run(globe, world, textures)
  } finally {
    globalThis.document = previousDocument
    globalThis.Image = previousImage
  }
}

test('overview submits only the real atlas, reuses it for edits, and drops CPU ownership on disposal', () => {
  withGlobe((globe, world, textures) => {
    const map = globe.map
    assert.equal(globe.visible, false)
    // Camera can expose the group before terrain textures have loaded.
    globe.visible = true
    const visible = []
    globe.traverseVisible(child => visible.push(child))
    const preOpen = {
      hidden: !visible.includes(globe.land),
      image: [map.image.width, map.image.height, [...map.image.data.subarray(0, 4)], map.image.data.length],
      version: map.version,
      emptyGeometry: !globe.land.geometry.getAttribute('position'),
    }
    globe.update(view, world, textures)
    assert.equal(globe.land.visible, true)
    assert.equal(globe.land.material.uniforms.map.value, map)
    assert.equal(map.format, THREE.RGBAFormat)
    assert.equal(map.minFilter, THREE.LinearFilter)
    assert.equal(map.magFilter, THREE.LinearFilter)
    assert.equal(map.wrapS, THREE.RepeatWrapping)
    assert.equal(map.wrapT, THREE.RepeatWrapping)
    assert.equal(map.generateMipmaps, false)
    assert.deepEqual([map.image.width, map.image.height], [1024, 1024])
    const actual = map.image.data
    assert.equal(actual, globe.atlas.pixels)
    assert.equal(Buffer.compare(actual, terrainAtlas(world.land, textures, undefined, 8).pixels), 0)
    assert.equal(map.version, 1)
    globe.update(view, world, textures)
    assert.equal(map.version, 1)

    globe.visible = false
    globe.visible = true
    world.land.heights[0] += 31
    world.landVersion++
    globe.update(view, world, textures)
    assert.equal(map.image.data, actual)
    assert.equal(map.version, 2)
    assert.equal(Buffer.compare(actual, terrainAtlas(world.land, textures, undefined, 8).pixels), 0)

    const retainedBytes = actual.slice()
    let disposed = 0
    map.addEventListener('dispose', () => disposed++)
    globe.dispose()
    assert.equal(disposed, 1)
    assert.equal(Buffer.compare(actual, retainedBytes), 0)
    assert.deepEqual({
      preOpen,
      retired: [!globe.land.visible, map.image.width, map.image.height, map.image.data.length, globe.atlas === undefined],
    }, {
      preOpen: { hidden: true, image: [1, 1, [0, 0, 0, 0], 4], version: 0, emptyGeometry: true },
      retired: [true, 0, 0, 0, true],
    })
  })
})

test('first update builds the atlas even when the initial land version and shadows equal the sentinels', () => {
  withGlobe((globe, world, textures) => {
    assert.equal(globe.version, -1)
    world.landVersion = -1
    world.land.shadows.fill(0)
    assert.ok(world.land.shadows.every((value, i) => value === globe.shadows[i]))
    globe.visible = true
    globe.update(view, world, textures)
    assert.ok(globe.atlas, 'no previous atlas must force first rasterization')
    assert.equal(globe.map.version, 1)
    assert.equal(globe.land.visible, true)
    assert.equal(Buffer.compare(globe.map.image.data, terrainAtlas(world.land, textures, undefined, 8).pixels), 0)
    globe.update(view, world, textures)
    assert.equal(globe.map.version, 1)
    globe.dispose()
  })
})
