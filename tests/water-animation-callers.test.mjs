// Production terrain setup, geometry and wave update; supplies only IO/view boundaries.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { bindSceneEnvironment } from './support/world-environment-scene.mjs'

const nop = () => {}
test('authored water callers keep surface coordinates fixed while shared coastal points animate', async t => {
  const api = await loadSceneFixture()
  const { GameScene } = await import('../app/scene.ts')
  const { initializeTerrain } = await import('../app/scene-terrain-runtime.ts')
  const previousFetch = globalThis.fetch
  t.after(() => { globalThis.fetch = previousFetch })
  globalThis.fetch = async url => {
    const bytes = readFileSync(new URL(`../public${url}`, import.meta.url))
    return { ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }
  }
  for (const mission of [1, 2, 3]) await t.test(`Mission ${mission}`, async () => {
    const world = api.createWorld(mission)
    const scene = Object.assign(Object.create(GameScene.prototype), {
      world, terrainLoad: new AbortController(), terrainMap: new THREE.DataTexture(),
      waterMap: new THREE.DataTexture(new Uint8Array(256 * 256 * 4), 256, 256),
      // Before the fix this is the actual uniform passed to the live shader.
      waterScroll: { value: 0 }, updateTerrainTexture: nop, updateView: nop,
      view: {}, decorations: new THREE.Group(),
    })
    await bindSceneEnvironment(scene)
    const initialized = initializeTerrain(scene)
    scene.terrain = initialized.terrain
    await initialized.ready
    scene.rebuildTerrain()
    const uniforms = () => Object.fromEntries(Object.entries(scene.terrain.material.uniforms)
      .filter(([, uniform]) => typeof uniform.value === 'number').map(([name, uniform]) => [name, uniform.value]))
    world.turn = 0
    scene.updateWater()
    const zero = uniforms(), bytes = Uint8Array.from(scene.waterMap.image.data)
    const positions = scene.terrain.geometry.getAttribute('position')
    const initial = Float32Array.from(positions.array)
    const light = scene.terrain.geometry.getAttribute('light')
    const initialLight = Float32Array.from(light.array)
    const uv = Float32Array.from(scene.terrain.geometry.getAttribute('uv').array)
    const landUv = Float32Array.from(scene.terrain.geometry.getAttribute('landUv').array)
    world.turn = 23
    scene.updateWater()
    assert.deepEqual(uniforms(), zero, 'ordinary water update must not move sea texture independently of shore')
    assert.deepEqual(scene.waterMap.image.data, bytes, 'landscape-acquired water texture remains fixed')
    assert.ok(positions.array.some((value, i) => value !== initial[i]), 'WATDISP height animation remains live')
    assert.ok(light.array.some((value, i) => value !== initialLight[i]), 'WATDISP diffuse animation remains live')
    assert.deepEqual(scene.terrain.geometry.getAttribute('uv').array, uv)
    assert.deepEqual(scene.terrain.geometry.getAttribute('landUv').array, landUv)
    assert.match(scene.terrain.material.fragmentShader, /texture2D\(waterMap, waterUV\)/, 'live shader samples spatial water coordinates')
    const shared = new Map()
    for (let i = 0; i < positions.count; i++) {
      const key = `${positions.getX(i)},${positions.getZ(i)}`
      if (shared.has(key)) assert.equal(positions.getY(i), shared.get(key), 'shared shore/water height')
      shared.set(key, positions.getY(i))
    }
    world.turn = 256
    scene.updateWater()
    assert.deepEqual(positions.array, initial, 'wave phase wraps')
    assert.deepEqual(light.array, initialLight, 'diffuse phase wraps')
    const positionVersion = positions.version
    scene.updateWater()
    assert.equal(positions.version, positionVersion, 'unchanged turn does not upload geometry again')
    if (mission === 1) {
      // Supply elapsed time only. Drive the same world clock used by Scene.animate.
      for (const refresh of [12, 30, 60, 144]) {
        const run = api.createWorld(1)
        scene.world = run
        const clock = { animationTime: 0, animationFrame: 0, drawVisit() {} }
        scene.updateWater()
        const version = positions.version, colorVersion = light.version
        for (let frame = 0; frame < 2 * refresh; frame++) {
          run.paused = frame >= refresh
          api.advanceGame(run, clock, 1 / refresh)
          scene.updateWater()
          const turn = Math.min(12, Math.floor(((frame + 1) * 12) / refresh))
          assert.equal(run.turn, turn)
          assert.equal(positions.version - version, turn)
          assert.equal(light.version - colorVersion, turn)
        }
        assert.ok(positions.array.some((value, i) => value !== initial[i]))
        assert.ok(light.array.some((value, i) => value !== initialLight[i]))
        assert.deepEqual(scene.waterMap.image.data, bytes)
      }
    }
    scene.terrain.geometry.dispose()
    scene.terrain.material.dispose()
  })
})
