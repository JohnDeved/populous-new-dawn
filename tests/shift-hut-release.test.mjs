import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

await loadSceneFixture()
const { pointerDown, pointerMove, pointerUp, updateDrag } =
  await import('../app/scene-input-runtime.ts')
const { createGameStore } = await import('../app/game-store.ts')
const { tick, setSelection } = await import('../app/model.ts')

const { skipIntroduction } = await import('../app/scene-camera-runtime.ts')
function campaign(level, turn, id, redHousing = true) {
  const store = createGameStore({ write: async () => true })
  store.startMission(level)
  const world = store.getWorld()
  if (redHousing) tick(world, 160 / 12)
  else {
    tick(world, 1 / 12)
    world.ai.states &= ~8
    tick(world, 159 / 12)
  }
  skipIntroduction({ world, flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 }, onChange() {} })
  tick(world, (turn - 160) / 12)
  assert.equal(world.turn, turn)
  assert.equal(world.inputMask, 0)
  setSelection(world, [])
  const b = world.buildings.find(o => o.id === id)
  const feedback = []
  // Supply the pick only. The campaign owns occupancy, person records and orders.
  const scene = {
    world,
    renderer: { domElement: { setPointerCapture() {} } },
    globeMotion: { dragging: false },
    dragActive: { value: false },
    selectionOverlay: { visible: false },
    view: { angle: 0 },
    pickUnit: () => null,
    pick: () => b,
    pickWorldObject: () => b,
    picking: { pickPerson: () => undefined },
    onSound: cue => feedback.push(['sound', cue]),
    acknowledgePointer: id => feedback.push(['target', id]),
    onChange() {},
    updateDrag: event => updateDrag(scene, event),
  }
  const event = { button: 0, buttons: 1, pointerId: 6, shiftKey: true, clientX: 820, clientY: 413 }
  const down = (extra = {}) => pointerDown(scene, { ...event, ...extra })
  const up = () => pointerUp(scene, { ...event, buttons: 0 })
  return { scene, world, store, b, feedback, down, up }
}

test('Mission 2 Shift press releases the actual resident and resumes after a save', async () => {
  const { scene, world, store, b, down, up, feedback } = campaign(2, 430, 72)
  const brave = world.units.find(u => u.id === 2200)
  const p = brave.resident.person
  assert.equal(brave.inside, 72)
  assert.equal(b.admission.inside, 1)
  down()
  assert.equal(scene.drag, null)
  assert.equal(brave.inside, null)
  assert.equal(brave.work, null)
  assert.equal(brave.resident, undefined)
  assert.equal(brave.native, p)
  assert.equal(world.objectCells.objects.get(2200), p)
  assert.equal(p.flags2 & 0x804010, 16)
  assert.equal(b.admission.entryDelay, 12)
  assert.equal(b.admission.inside, 0)
  assert.deepEqual(b.admission.occupants, [0, 0, 0, 0, 0, 0])
  up()
  assert.equal(scene.pointerGesture, null)
  assert.deepEqual(world.selected, [])
  assert.deepEqual(feedback, [
    ['target', 72],
    ['sound', 106],
  ])
  assert.ok(await store.saveCheckpoint())
  assert.ok(store.loadCheckpoint())
  const loaded = store.getWorld()
  assert.notEqual(loaded, world)
  for (const w of [world, loaded]) {
    const u = w.units.find(o => o.id === 2200)
    assert.equal(w.objectCells.objects.get(2200), u.native)
    tick(w, 37 / 12)
    assert.equal(u.inside, null)
    assert.equal(u.native.state, 17)
    tick(w, 480 / 12)
    assert.equal(w.turn, 947)
    assert.ok(u.hp > 0)
  }
  assert.equal(loaded.randomState, world.randomState)
  assert.deepEqual(loaded.buildings.find(o => o.id === 72).admission, b.admission)
})

for (const [redHousing, slots] of [
  [true, [2173, 2235, 2283, 0, 0, 0]],
  [false, [2173, 2230, 2280, 0, 0, 0]],
]) {
  test(
    'Mission 1 releases exactly one slot per press and skips empty slots with Red housing ' +
      (redHousing ? 'on' : 'off'),
    () => {
      const { b, down, up, feedback } = campaign(1, 2560, 36, redHousing)
      assert.deepEqual(b.admission.occupants, slots)
      for (let i = 0; i < 3; i++) {
        down()
        const remaining = [...slots].fill(0, 0, i + 1)
        assert.deepEqual(b.admission.occupants, remaining)
        up()
        assert.deepEqual(b.admission.occupants, remaining)
        assert.equal(b.admission.inside, 2 - i)
      }
      down()
      up()
      assert.equal(b.admission.inside, 0)
      assert.deepEqual(
        feedback,
        Array(4)
          .fill([
            ['target', 36],
            ['sound', 106],
          ])
          .flat()
      )
    }
  )
}

test('other gestures and non-neutral modes do not release an occupant', () => {
  const { scene, world, b, down, feedback } = campaign(2, 430, 72)
  const slots = [...b.admission.occupants]
  for (const event of [
    { shiftKey: false },
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { button: 2, buttons: 2 },
  ])
    down(event)
  for (const key of ['inputMask', 'mode', 'paused']) {
    const was = world[key]
    world[key] = key === 'mode' ? 'hut' : 1
    down()
    world[key] = was
  }
  for (const key of ['overviewStage', 'overviewActive', 'messageModal', 'modalSuspended']) {
    scene[key] = true
    down()
    scene[key] = false
  }
  setSelection(world, [54])
  down()
  assert.deepEqual(world.selected, [54])
  assert.deepEqual(b.admission.occupants, slots)
  assert.deepEqual(feedback, [])
})

test('an occupied enemy Hut does not accept a resident release', () => {
  const { b, down, feedback } = campaign(2, 430, 71)
  const slots = [19, 13, 2158, 0, 0, 0]
  assert.deepEqual(b.admission.occupants, slots)
  down()
  assert.deepEqual(b.admission.occupants, slots)
  assert.deepEqual(feedback, [])
})

test('switching buttons over a pressed Hut without motion leaves the camera still', () => {
  for (const buttons of [2, 4]) {
    const { scene, down } = campaign(2, 430, 72)
    const start = { x: 12000, y: 12000, angle: 0 }
    Object.assign(scene, {
      cameraPosition: { ...start },
      cameraVelocity: { turn: 0, side: 0, forward: 0 },
      cameraMotion: { active: 0 },
      dragLast: { x: 0, y: 0 },
      tooltip: { draw: 0 },
      captureCamera() {},
      updateView() {},
    })
    down()
    for (const mask of [1 | buttons, buttons])
      pointerMove(scene, { pointerId: 6, buttons: mask, clientX: 820, clientY: 413 })
    assert.deepEqual(scene.cameraPosition, start)
    assert.deepEqual(scene.cameraVelocity, { turn: 0, side: 0, forward: 0 })
  }
})
