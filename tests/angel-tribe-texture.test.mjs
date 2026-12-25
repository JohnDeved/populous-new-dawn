import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import rules from '../app/original-rules.json' with { type: 'json' }
import initial from '../app/original-angel-presentation.json' with { type: 'json' }
import strike from '../app/original-angel-strike.json' with { type: 'json' }
import { angelTribeUV, INITIAL_ANGEL_POSE } from '../app/angel-presentation.ts'
import { modelStage } from '../app/model-faces.ts'

const models = { 62: strike.baseGeometry, 69: initial.baseGeometry }
const teams = ['blue', 'red', 'yellow', 'green']
// Expected tile per vertex, straight from the imported faces and original flags.
function expectedTiles(object, owner) {
  const model = models[object], tiles = []
  model.tiles.forEach((tile, face) => {
    const shifted = tile === 162 || tile === 170 ? tile + owner : tile
    for (let i = 0; i < (model.faces[face * 2] === 3 ? 3 : 6); i++) tiles.push(shifted)
  })
  return tiles
}

test('only tiles 162 and 170 of both Angel models carry the original tribe flag', () => {
  for (const object of [62, 69])
    assert.deepEqual(
      [...new Set(models[object].tiles)].filter(tile => rules.textureFlags[tile] & 1).sort(),
      [162, 170]
    )
})

test('each tribe reads its own Angel tiles and keeps every other texture coordinate', () => {
  for (const object of [62, 69]) {
    const blue = new Float32Array(modelStage(models[object], 4).uv), base = expectedTiles(object, 0)
    teams.forEach((team, owner) => {
      const uv = angelTribeUV(object, team), tiles = expectedTiles(object, owner)
      if (owner) assert.equal(tiles.filter((tile, i) => tile !== base[i]).length > 100, true)
      assert.equal(uv.length, blue.length)
      for (let i = 0; i < tiles.length; i++) {
        const shift = tiles[i] - base[i]
        assert.ok(Math.abs(uv[i * 2] - blue[i * 2] - shift / 8) < 1e-6)
        assert.ok(Math.abs(uv[i * 2 + 1] - blue[i * 2 + 1]) < 1e-6)
      }
    })
  }
})

test('the drawn Angel keeps its tribe when the strike swaps its model', async t => {
  const { loadSceneFixture } = await import('./support/bloodlust-scene.mjs')
  await loadSceneFixture()
  const { makeFx, animateFx } = await import('../app/scene-effects.ts'),
    { releaseGroup } = await import('../app/scene-assets.ts'),
    { compatibilityEnvironment } = await import('../app/world-environment.ts')
  t.mock.method(THREE.TextureLoader.prototype, 'load', () => new THREE.Texture())
  const scene = { environment: compatibilityEnvironment, releaseGroup, locate() {} }
  const uvOf = group => group.children[0].geometry.getAttribute('uv').array
  for (const team of teams) {
    const presentation = { displayedPose: INITIAL_ANGEL_POSE, displayedFrame: 0 }
    const effect = { team, angel: { phase: 'striking', timer: 28, heading: 0, presentation } }
    const group = makeFx(scene, effect)
    assert.deepEqual(uvOf(group), angelTribeUV(69, team))
    for (const object of [62, 69]) {
      presentation.displayedPose = { ...INITIAL_ANGEL_POSE, object }
      animateFx(scene, group, effect)
      assert.equal(group.children[0].userData.nativeModel, object)
      assert.deepEqual(uvOf(group), angelTribeUV(object, team), `${team} ${object}`)
    }
    releaseGroup(group)
  }
})
