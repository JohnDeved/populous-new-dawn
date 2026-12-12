import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { browserPosition } from '../app/world-coordinates.ts'

await loadSceneFixture()
const { pointerDown, pointerMove, pointerUp } = await import('../app/scene-input-runtime.ts')
const { stepViewChange, cancelOverview } = await import('../app/scene-camera-runtime.ts')

function settled(x = 7771, y = 56242) {
  const globe = { x, y, width: 1240, height: 1000, blend: 0 }
  const cameraPosition = { x, y, angle: 0 }
  const calls = []
  return {
    world: { drawMode: 2, land: { landFlags: 0 }, selected: [], mode: null, inputMask: 0 },
    overviewActive: true,
    overviewStage: null,
    overviewReturn: { preset: 3, bearing: 1 },
    view: { globe },
    cameraMotion: { active: 0 },
    cameraPosition,
    viewPoint: browserPosition(cameraPosition),
    globeMotion: { position: { x, y }, velocity: { x: 0, y: 0 }, dragging: false },
    globeMorph: { active: false, duration: 6, value: 0 },
    renderer: {
      domElement: {
        getBoundingClientRect: () => ({ left: 200, top: 0, width: 1240, height: 1000 }),
        setPointerCapture() {},
      },
    },
    dragActive: { value: false },
    globe: { moveStars() {} },
    captureCamera() {},
    updateView() {},
    onChange() {},
    calls,
    startGroundView(...args) {
      calls.push(args)
    },
  }
}
function gesture(s, x = 731, y = 290, button = 2, detour = 0) {
  const down = { pointerId: 6, button, buttons: button === 2 ? 2 : 4, clientX: x + 200, clientY: y }
  pointerDown(s, down)
  if (detour) {
    pointerMove(s, { ...down, clientX: down.clientX + detour })
    pointerMove(s, down)
  }
  pointerUp(s, { ...down, buttons: 0 })
}

// Independent paths from check-native-globe-recenter.py, including the
// unwrapped texture origin, signed movement and inclusive morph frame.
for (const [x, y, u, v, dx, dy] of [
  [7771, 56242, 731, 290, 170, 341],
  [65500, 65530, 731, 290, 199, 355],
  [200, 90, 509, 710, -170, -327],
  [256, 768, 620, 500, 14, 14],
]) {
  test(`overview release from ${x},${y} follows the picked point through ground return`, () => {
    const s = settled(x, y)
    gesture(s, u, v)
    assert.equal(s.overviewStage, 'exit')
    const blends = [0, 0, 0, 0, 0, 0, 0, 0, 0, 28, 56, 85, 113, 142, 170, 199, 227, 256]
    for (let i = 1; i <= 18; i++) {
      stepViewChange(s)
      const position = { x: x + dx * i, y: y + dy * i }
      assert.deepEqual(s.globeMotion.position, position)
      assert.deepEqual(s.cameraPosition, { x: position.x & 65535, y: position.y & 65535, angle: 0 })
      assert.deepEqual(s.viewPoint, browserPosition(s.cameraPosition))
      assert.equal(s.globeMorph.value, blends[i - 1])
      assert.equal(s.overviewActive, i < 18)
      assert.equal(s.world.drawMode, i < 18 ? 2 : 0)
      assert.deepEqual(s.calls, i < 18 ? [] : [[3, 1]])
    }
    assert.equal(s.globeMorph.duration, 6)
    assert.equal(s.globeMotion.recenter, undefined)
  })
}

test('miss, middle release, round-trip drag and blocked states do not recenter', () => {
  for (const action of [
    s => gesture(s, 111, 160),
    s => gesture(s, 731, 290, 1),
    s => gesture(s, 731, 290, 2, 70),
    s => {
      s.world.drawMode = 0
      gesture(s)
    },
    s => {
      s.world.land.landFlags = 2
      gesture(s)
    },
    s => {
      s.world.inputMask = 1
      gesture(s)
    },
    s => {
      s.cameraMotion.active = 1
      gesture(s)
    },
    s => {
      s.viewTransition = {}
      gesture(s)
    },
    s => {
      s.overviewStage = 'enter'
      gesture(s)
    },
  ]) {
    const s = settled()
    action(s)
    for (let i = 0; i < 20; i++) stepViewChange(s)
    assert.deepEqual(s.cameraPosition, { x: 7771, y: 56242, angle: 0 })
    assert.equal(s.globeMotion.recenter, undefined)
    assert.equal(s.overviewActive, true)
    assert.deepEqual(s.calls, [])
  }
})
test('input masks hold the path and cancellation discards it during return', () => {
  const s = settled()
  gesture(s)
  s.world.inputMask = 1
  stepViewChange(s)
  assert.equal(s.cameraPosition.x, 7771)
  s.world.inputMask = 0
  for (let i = 0; i < 10; i++) stepViewChange(s)
  assert.equal(s.globeMorph.value, 28)
  cancelOverview(s)
  assert.equal(s.globeMorph.duration, 6)
  assert.equal(s.globeMotion.recenter, undefined)
  assert.equal(s.globeMorph.active, false)
  assert.deepEqual(s.calls, [])
})

test('a second press cannot move the origin of a return in progress', () => {
  const s = settled()
  gesture(s)
  for (let i = 0; i < 5; i++) stepViewChange(s)
  gesture(s, 509, 710)
  for (let i = 5; i < 18; i++) stepViewChange(s)
  assert.deepEqual(s.cameraPosition, { x: 10831, y: 62380, angle: 0 })
  assert.deepEqual(s.calls, [[3, 1]])
})
