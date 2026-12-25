import assert from 'node:assert/strict'
import test from 'node:test'
import rules from '../app/original-rules.json' with { type: 'json' }
import { cameraShakeVisit, requestCameraShake } from '../app/camera-shake.ts'
import { createEarthquake } from '../app/earthquake.ts'
import { createVolcano } from '../app/volcano.ts'
import { createWorld, tick } from '../app/model.ts'
import { effect } from '../app/world-effects.ts'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

// 0047f510's three rolls, written out from its pseudocode.
function original(seed, amplitude, lastAngle = 0) {
  const roll = n => {
    n = (Math.imul(n, 0x24a1) + 0x24df) >>> 0
    return ((n >>> 13) | (n << 19)) >>> 0
  }
  const byte = n => new Int8Array([n])[0]
  const a = roll(seed), b = roll(a), c = roll(b), turn = amplitude >> 4
  return {
    x: byte((a % amplitude) - (amplitude >> 1)),
    y: byte((b % amplitude) - (amplitude >> 1)),
    angle: turn ? byte((c % turn) - (amplitude >> 5)) : lastAngle,
  }
}

test('a request shakes one following draw visit with the original offsets', () => {
  const w = createWorld()
  assert.equal(cameraShakeVisit(w), null)
  for (const [seed, amplitude] of [[0x12345678, 200], [75, 48], [0xffffffff, 255], [1, 16]]) {
    w.randomState = seed
    requestCameraShake(w, amplitude)
    requestCameraShake(w, amplitude - 5)
    assert.equal(cameraShakeVisit(w), null, 'the request waits for the next visit')
    assert.deepEqual(cameraShakeVisit(w), original(seed, amplitude))
    assert.equal(cameraShakeVisit(w), null, 'without a new request the view is steady')
    assert.equal(w.randomState, seed)
  }
})

test('a weak shake keeps the last rotation, and the whole-planet view stays steady', () => {
  const w = createWorld()
  w.randomState = 0x12345678
  requestCameraShake(w, 200)
  cameraShakeVisit(w)
  const { angle } = cameraShakeVisit(w)
  assert.notEqual(angle, 0)
  requestCameraShake(w, 8)
  cameraShakeVisit(w)
  assert.deepEqual(cameraShakeVisit(w), original(w.randomState, 8, angle))
  requestCameraShake(w, 200)
  cameraShakeVisit(w)
  w.drawMode = 2
  assert.equal(cameraShakeVisit(w), null)
})

test('a live Earthquake asks for each turn\'s original strength and the world does not notice', () => {
  const run = shaking => {
    const w = createWorld()
    const f = effect(w, 'earthquake', { x: 0, z: 0 })
    f.duration = Infinity
    f.earthquake = createEarthquake({ x: 0x800, y: 0x800 }, 0, w)
    let shaken = 0
    for (let turn = 0; turn < 60; turn++) {
      tick(w, 1 / 12)
      if (!shaking) continue
      const phase = Math.min(f.earthquake.remaining, 120 - f.earthquake.remaining)
      const strength = (Math.imul(rules.sine[Math.trunc((phase * 512) / 120)], 256) >> 16) & 255
      assert.equal(cameraShakeVisit(w), null)
      const shown = cameraShakeVisit(w)
      if (strength) shaken++
      assert.equal(!!shown, !!strength, `turn ${turn}`)
      if (strength >> 4) assert.deepEqual(shown, original(w.randomState, strength))
    }
    if (shaking) assert.ok(shaken > 50)
    return JSON.stringify(w)
  }
  assert.equal(run(true), run(false))
})

test('a live Volcano asks for its original strength', () => {
  const w = createWorld()
  const f = effect(w, 'volcano', { x: 0, z: 0 })
  f.duration = Infinity
  f.volcano = createVolcano({ x: 0x800, y: 0x800, h: 512 }, 0)
  let shaken = 0
  for (let turn = 0; turn < 40; turn++) {
    tick(w, 1 / 12)
    const strength = (rules.sine[Math.trunc(((160 - f.volcano.remaining) * 512) / 160)] << 7) >> 16
    cameraShakeVisit(w)
    const shown = cameraShakeVisit(w)
    assert.equal(!!shown, !!strength, `turn ${turn}`)
    if (strength >> 4) assert.deepEqual(shown, original(w.randomState, strength))
    if (shown) shaken++
  }
  assert.ok(shaken > 30)
})

test('the offset moves the drawn view and leaves the player camera alone', async t => {
  await loadSceneFixture()
  const { updateView } = await import('../app/scene-camera-runtime.ts')
  const { RenderView } = await import('../app/render-view.ts')
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { documentElement: { clientWidth: 960 } },
  })
  t.after(() => (old ? Object.defineProperty(globalThis, 'document', old) : delete globalThis.document))
  const scene = {
    world: createWorld(), view: new RenderView(), viewPoint: { x: 3, z: -5 }, viewZoom: 1, viewPreset: 0,
    cameraBearing: Math.PI / 4, container: { clientWidth: 816, clientHeight: 720 },
    overviewActive: false, overviewStage: null, viewTransition: null, cameraShake: null,
  }
  const drawn = () => {
    updateView(scene)
    return { ...scene.view.rawCenter, angle: scene.view.angle, light: scene.world.lightView }
  }
  const steady = drawn()
  scene.cameraShake = { x: 100, y: -50, angle: 5 }
  const { x, y, angle, light } = steady
  assert.deepEqual(drawn(), { x: x + 100, y: y - 50, angle: angle + 5, light })
  assert.deepEqual([scene.viewPoint, scene.cameraBearing], [{ x: 3, z: -5 }, Math.PI / 4])
  scene.overviewActive = true
  scene.globeMorph = { value: 256 }
  assert.equal(drawn().angle, angle)
})
