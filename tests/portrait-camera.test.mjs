import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import {
  restingPortraitTarget,
  startPortraitCamera,
  stepPortraitCamera,
} from '../app/portrait-camera.ts'
import { createWorld, tick } from '../app/model.ts'

await loadSceneFixture()
const { GameScene } = await import('../app/scene.ts')
const { chooseFollowers } = await import('../app/scene-input-runtime.ts')
const { createCameraMotion, createResultCamera } = await import('../app/camera-motion.ts')
const { skipIntroduction, updateCameraMotion } = await import('../app/scene-camera-runtime.ts')
const flat = () => ({ heights: new Int16Array(16384), flags: new Uint32Array(16384) })

test('stationary mode 3 takes eight native visits and stops on the ninth', () => {
  const follow = startPortraitCamera(),
    land = flat()
  const camera = { x: 1998, y: 54592, angle: 1442 }
  const target = { x: 4352, y: 55040, heading: 1921 }
  // Original 00419a90 with the Mission 1 portrait and an unobstructed bearing.
  for (const [x, y, angle] of [
    [4011, 54966, 1442],
    [4198, 55005, 1442],
    [4351, 55039, 1442],
    [4352, 55040, 1442],
    [4352, 55040, 1438],
    [4352, 55040, 1433],
    [4352, 55040, 1427],
    [4352, 55040, 1419],
  ]) {
    assert.equal(stepPortraitCamera(follow, camera, target, land), true)
    assert.deepEqual(camera, { x, y, angle })
  }
  assert.equal(stepPortraitCamera(follow, camera, target, land), false)
  assert.deepEqual(camera, { x: 4352, y: 55040, angle: 1419 })
  assert.equal(follow.distant, false)
})

test('mode 3 crosses map seams and retains residual rotation inside the turning threshold', () => {
  const land = flat(),
    camera = { x: 65530, y: 65530, angle: 1024 },
    follow = startPortraitCamera()
  const target = { x: 23, y: 23, heading: 1864 }
  for (const angle of [1024, 1024, 1024, 1024, 1028, 1030, 1031, 1031]) {
    stepPortraitCamera(follow, camera, target, land)
    assert.deepEqual(camera, { x: 23, y: 23, angle })
  }
})

test('mode 3 searches around an obstructed bearing on the original 93-unit arc', () => {
  const land = flat(),
    camera = { x: 2048, y: 2048, angle: 64 },
    follow = startPortraitCamera()
  const target = { x: 2048, y: 2048, heading: 1024 }
  land.heights[3 * 128 + 3] = 1200
  stepPortraitCamera(follow, camera, target, land)
  assert.equal(follow.blocked, true)
  assert.equal(follow.bearing, 2019)
  assert.equal(camera.angle, 60)
  for (let n = 1; n < 8; n++) stepPortraitCamera(follow, camera, target, land)
  assert.equal(follow.bearing, 1996)
  assert.equal(camera.angle, 2041)
})

function setup() {
  const world = createWorld(1)
  for (let i = 0; i < 130; i++) tick(world, 1 / 12)
  const shaman = world.units.find(u => u.kind === 'shaman' && u.team === 'blue')
  const scene = {
    world,
    trackedAngelId: null,
    portraitSubject: null,
    portraitCamera: startPortraitCamera(),
    trackingPortrait: false,
    cameraPosition: { x: 1998, y: 54592, angle: 1442 },
    cameraMotion: createCameraMotion(),
    resultCamera: createResultCamera(),
    viewTransition: null,
    cameraVelocity: { turn: 0, forward: 0, side: 0 },
    navigationButtons: () => 0,
    tooltip: { draw: 0 },
    cameraTime: 0,
    skyRemainder: 0,
    resultRequest: world.outcome.cameraRequest,
    cameraPreviewButtons: null,
    stepViewChange() {},
    previewCamera() {},
    updateView() {},
    commitSky() {},
    captureCamera() {},
    onChange() {},
  }
  skipIntroduction({ ...scene, flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 } })
  assert.equal(world.inputMask, 0)
  return { scene, world, shaman }
}

test('the portrait registers a Shaman independently of selection and never retargets a replacement', () => {
  const { scene, world, shaman } = setup()
  assert.equal(GameScene.prototype.trackPortrait.call(scene), false)
  chooseFollowers(scene, 7, { shiftKey: false, ctrlKey: false })
  assert.equal(scene.portraitSubject, shaman.id)
  assert.equal(GameScene.prototype.trackPortrait.call(scene), true)
  assert.equal(scene.portraitCamera.visits, 0)
  assert.equal(restingPortraitTarget(world, scene.portraitSubject), shaman.native)
  shaman.id++
  assert.equal(restingPortraitTarget(world, scene.portraitSubject), null)
})

test('unsupported subjects leave the existing camera alone', () => {
  const { scene, shaman } = setup()
  scene.portraitSubject = shaman.id
  for (const [owner, key, value] of [
    [scene, 'trackedAngelId', 5],
    [scene.cameraMotion, 'active', 1],
    [scene.resultCamera, 'active', true],
    [shaman, 'hp', 0],
    [shaman, 'inside', 1],
    [shaman, 'ghost', true],
    [shaman.native, 'vehicle', 2],
    [shaman.native, 'state', 10],
    [shaman.native, 'speed', 1],
  ]) {
    const previous = owner[key]
    owner[key] = value
    assert.equal(GameScene.prototype.trackPortrait.call(scene), false, key)
    assert.equal(scene.trackingPortrait, false)
    owner[key] = previous
  }
})

test('scene ticks suspend during pause, retain rotation on a second press and yield to navigation', t => {
  const { scene } = setup()
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { querySelector: () => null },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor)
    else delete globalThis.document
  })
  chooseFollowers(scene, 7, { shiftKey: false, ctrlKey: false })
  const arm = () => assert.equal(GameScene.prototype.trackPortrait.call(scene), true)
  const step = () => updateCameraMotion(scene, 1 / 24)
  arm()
  scene.world.paused = true
  step()
  assert.equal(scene.portraitCamera.visits, 0)
  scene.world.paused = false
  for (let i = 0; i < 9; i++) step()
  assert.equal(scene.trackingPortrait, false)
  assert.equal(scene.cameraPosition.angle, 1419)
  arm()
  for (const angle of [1414, 1411, 1409, 1408, 1404, 1399, 1393, 1385]) {
    step()
    assert.equal(scene.cameraPosition.angle, angle)
  }
  arm()
  scene.navigationButtons = () => 1
  step()
  assert.equal(scene.trackingPortrait, false)
  assert.equal(scene.portraitCamera.visits, 0)
  scene.navigationButtons = () => 0
  scene.cameraVelocity = { turn: 0, forward: 0, side: 0 }
  scene.cameraPosition.x = 30000
  arm()
  for (let i = 0; i < 9; i++) step()
  assert.equal(scene.trackingPortrait, false)
  assert.ok(scene.cameraMotion.active)
  assert.deepEqual(scene.cameraMotion.target, {
    x: 4352,
    y: 55040,
    angle: scene.cameraPosition.angle,
  })
})
