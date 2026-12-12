import test from 'node:test'
import assert from 'node:assert/strict'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

await loadSceneFixture()
const { pointerDown, pointerUp, updateDrag } = await import('../app/scene-input-runtime.ts')
const { createGameStore } = await import('../app/game-store.ts')
const { allocatePersonOrder, attachPersonOrder } = await import('../app/person-orders.ts')
const { orderEffects } = await import('../app/live-movement.ts')
const { browserPosition, command, cancelInteraction, tick } = await import('../app/model.ts')
const { prepareVehiclePanelFixture, advanceVehicleRoster } =
  await import('../scripts/browser-vehicle-fixture.mjs')

function boarded(model = 1) {
  const store = createGameStore({ write: async () => true })
  store.startMission(22)
  const world = store.getWorld()
  const v = world.vehicles.find(v => v.model === model)
  // Two supplied people on a valid coast. The campaign owns boarding and launch.
  const { roster, errors } = prepareVehiclePanelFixture(world, v)
  assert.deepEqual(errors, [])
  world.inputMask = 0
  world.selected = roster.map(p => p.id)
  assert.ok(command(world, { ...browserPosition(v), id: v.id }))
  const result = advanceVehicleRoster(world, v, roster, 'boarding')
  assert.deepEqual(result.errors, [])
  assert.equal(result.count, 2)
  cancelInteraction(world)
  assert.deepEqual(world.selected, [])
  const [driver, other] = v.passengers.map(id => world.units.find(u => u.id === id))
  const feedback = []
  const scene = {
    world,
    renderer: { domElement: { setPointerCapture() {} } },
    dragActive: { value: false },
    selectionOverlay: { visible: false },
    globeMotion: { dragging: false },
    view: { angle: 0 },
    pickUnit: () => null,
    pick: () => browserPosition(v),
    pickWorldObject: () => v,
    picking: { pickPerson: () => null, pick: () => v.id },
    updateDrag: event => updateDrag(scene, event),
    onChange() {},
    onSound: cue => feedback.push(['sound', cue]),
    acknowledgePointer: id => feedback.push(['target', id]),
  }
  const event = { pointerId: 6, button: 0, shiftKey: true, clientX: 821, clientY: 362 }
  const down = (extra = {}) => pointerDown(scene, { ...event, buttons: 1, ...extra })
  const up = (extra = {}) => pointerUp(scene, { ...event, buttons: 0, ...extra })
  return { scene, store, world, v, driver, other, feedback, down, up }
}

for (const model of [1, 3])
  test(`Shift release on model ${model} launches only the first seat and survives Load`, async () => {
    const { store, world, v, driver, other, feedback, down, up } = boarded(model)
    down()
    assert.equal(v.passengerCount, 2)
    assert.deepEqual(feedback, [])
    up()
    assert.deepEqual(feedback, [
      ['target', v.id],
      ['sound', 106],
    ])
    assert.equal(v.passengerCount, 1)
    assert.equal(v.passengers[0], other.id)
    assert.equal(driver.native.vehicle, 0)
    assert.equal(driver.flight, driver.native)
    assert.equal(driver.flight.velocity.y, 60)
    assert.equal(other.native.vehicle, v.id)
    assert.deepEqual(world.selected, [])
    up()
    assert.equal(v.passengerCount, 1)
    assert.ok(await store.saveCheckpoint())
    assert.ok(store.loadCheckpoint())
    const restored = store.getWorld()
    assert.notEqual(restored, world)
    for (const w of [world, restored]) {
      assert.equal(w.units.find(u => u.id === driver.id).flight.id, driver.id)
      for (let i = 0; i < 42; i++) tick(w, 1 / 12)
      const person = w.units.find(u => u.id === driver.id)
      assert.ok(person.hp > 0)
      assert.equal(person.flight, undefined)
      assert.equal(w.units.find(u => u.id === other.id).native.vehicle, v.id)
    }
    assert.equal(restored.randomState, world.randomState)
  })

test('failed exit acknowledges and clears only the first passenger’s orders and saved vehicle', () => {
  const { world, v, driver, other, feedback, down, up } = boarded()
  const pool = world.buildingOrders
  const index = allocatePersonOrder(pool)
  assert.ok(index)
  pool.records[index].model = 3
  for (const unit of [driver, other]) {
    assert.equal(unit.native.commands[7], 0)
    attachPersonOrder(pool, unit.native, index, 7, orderEffects(world))
  }
  assert.equal(pool.records[index].references, 2)
  world.land.flags.fill(4)
  driver.native.savedVehicle = other.native.savedVehicle = v.id
  down()
  up()
  assert.equal(v.passengerCount, 2)
  assert.equal(driver.native.vehicle, v.id)
  assert.equal(driver.native.savedVehicle, 0)
  assert.equal(other.native.savedVehicle, v.id)
  assert.equal(driver.native.commands[7], 0)
  assert.equal(other.native.commands[7], index)
  assert.equal(pool.records[index].references, 1)
  assert.deepEqual(feedback, [
    ['target', v.id],
    ['sound', 106],
  ])
})

test('Shift is sampled at release and a different pointer cannot take over', () => {
  const { v, feedback, down, up } = boarded()
  down({ shiftKey: false })
  up({ pointerId: 7 })
  assert.equal(v.passengerCount, 2)
  assert.deepEqual(feedback, [])
  up()
  assert.equal(v.passengerCount, 1)
  assert.deepEqual(feedback, [
    ['target', v.id],
    ['sound', 106],
  ])
})

test('other release gestures, a missed model, blocked inputs and hostile appearances keep both passengers', () => {
  const { scene, world, v, driver, feedback, down, up } = boarded()
  for (const extra of [
    { shiftKey: false },
    { ctrlKey: true },
    { metaKey: true },
    { altKey: true },
    { clientX: 900 },
  ]) {
    down()
    up(extra)
  }
  for (const [object, key, value] of [
    [v, 'apparentTribe', 1],
    [v, 'active', false],
    [v, 'passengerCount', 0],
    [world, 'inputMask', 1],
    [world, 'paused', true],
    [world, 'selected', [v.passengers[1]]],
    [driver.native, 'selectionFlags', driver.native.selectionFlags | 128],
    [scene.picking, 'pick', () => null],
    [scene.picking, 'pickPerson', () => driver.id],
    [scene, 'overviewStage', 'enter'],
  ]) {
    const original = object[key]
    down()
    object[key] = value
    up()
    object[key] = original
  }
  assert.deepEqual(feedback, [])
  assert.equal(v.passengerCount, 2)
  assert.equal(driver.native.vehicle, v.id)
})
