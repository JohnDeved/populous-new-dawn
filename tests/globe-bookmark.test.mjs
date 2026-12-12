import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { createCameraMotion } from '../app/camera-motion.ts'
import { browserPosition } from '../app/world-coordinates.ts'
await loadSceneFixture()
const { campaignCommand } = await import('../app/campaign-command-runtime.ts')
function query(s) {
  const subject = { ...s.world, outcome: { ...s.world.outcome, level: 1 }, ai: { variables: [-1] } }
  campaignCommand(subject, 1139, [0], { fields: [[0, 0]] })
  return subject.ai.variables[0]
}
const { cameraBookmark, updateCameraMotion, cancelOverview } =
  await import('../app/scene-camera-runtime.ts')

function fixture(overview, paused = false) {
  const pos = { x: 8571, y: 56562, angle: 0 }
  const sounds = []
  const s = {
    world: {
      drawMode: overview ? 2 : 0,
      paused,
      mode: null,
      turn: 1,
      inputMask: 0,
      status: 'playing',
      flyby: { flags: 0 },
      outcome: { skyCounter: 0, cameraRequest: 0 },
    },
    overviewActive: overview,
    overviewStage: null,
    overviewReturn: { preset: 0, bearing: (1442 * Math.PI) / 1024 },
    cameraBookmarks: [{ x: 5371, y: 55602, angle: 1442 }],
    cameraPosition: pos,
    cameraTime: 0,
    cameraBearing: 0,
    viewPoint: browserPosition(pos),
    cameraMotion: createCameraMotion(),
    cameraPreviewButtons: null,
    resultRequest: 0,
    resultCamera: { active: 0 },
    skyRemainder: 0,
    globeMotion: { position: { x: 8571, y: 56562 }, dragging: false, velocity: { x: 0, y: 0 } },
    globeMorph: { active: false, value: 0, duration: 6 },
    viewTransition: null,
    cameraVelocity: { turn: 0, forward: 0, side: 0 },
    tooltip: { draw: 0 },
    keys: new Set(),
    cancelOverview() {
      cancelOverview(s)
    },
    captureCamera() {},
    updateView() {},
    commitSky() {},
    navigationButtons: () => 0,
    previewCamera: () => false,
    stepViewChange() {},
    sounds,
    onSound(n) {
      sounds.push(n)
    },
    globe: { moveStars() {} },
  }
  return s
}
for (const [overview, paused] of [
  [false, false],
  [true, false],
  [true, true],
]) {
  test(`recall with globe=${overview} pause=${paused} follows the original command-22 movement`, t => {
    const s = fixture(overview, paused)
    const previous = globalThis.document
    globalThis.document = { querySelector: () => null }
    t.after(() => {
      if (previous === undefined) delete globalThis.document
      else globalThis.document = previous
    })
    cameraBookmark(s, 1, false)
    assert.equal(s.cameraMotion.active, 0)
    assert.deepEqual(s.sounds, [])
    cameraBookmark(s, 0, false)
    assert.deepEqual(s.sounds, [222])
    assert.equal(s.cameraMotion.active, 1)
    assert.equal(s.overviewActive, overview)
    let steps = 0
    while (s.cameraMotion.active && steps < 40) {
      updateCameraMotion(s, 1 / 24)
      steps++
    }
    assert.equal(steps, overview ? 1 : 24)
    assert.equal(s.cameraMotion.active, 0)
    assert.deepEqual(s.cameraPosition, { x: 5376, y: 55552, angle: 1442 })
    assert.deepEqual(s.viewPoint, browserPosition(s.cameraPosition))
    assert.equal(s.world.paused, paused)
    assert.equal(s.overviewActive, overview)
    assert.equal(s.world.drawMode, overview ? 2 : 0)
    assert.equal(query(s), Number(overview))
    assert.equal(s.overviewStage, null)
    if (overview) assert.deepEqual(s.globeMotion.position, { x: 5376, y: 55552 })
  })
}
test('interruption discards the globe mode along with the active camera', () => {
  const s = fixture(true)
  cancelOverview(s)
  assert.equal(s.overviewActive, false)
  assert.equal(s.world.drawMode, 0)
  assert.equal(query(s), 0)
})
