import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { createLivePerson, registerLivePerson } from '../app/live-people.ts'
import { boardLiveVehicle, syncLiveVehiclePassengers } from '../app/live-vehicles.ts'
import { unloadLiveVehicle } from '../app/vehicle-panel-runtime.ts'
import { tick } from '../app/model.ts'
import { unitPosition } from '../app/unit-motion.ts'
import { stepDrowningPerson } from '../app/person-update.ts'

// Supplied seating avoids combat here. The ordinary two-Blast route is
// separately exercised from the Mission 22 menu in Chromium.
function launch(shiftInput) {
  const store = createGameStore({ write: async () => true })
  store.startMission(22)
  const w = store.getWorld()
  const boat = w.vehicles.find(v => v.id === 95)
  const u = w.units.find(unit => unit.id === 89)
  w.manaWorld.gameFlags = 32
  w.selected = []
  u.hp = 58
  const p = createLivePerson(w, u)
  u.native = p
  p.state = 30
  w.pathfinding.people.set(p.id, p)
  registerLivePerson(w, p)
  assert.equal(boardLiveVehicle(w, p, boat), true)
  syncLiveVehiclePassengers(w, boat)
  if (shiftInput) {
    const { down, up, feedback } = shiftInput(w, boat)
    down()
    assert.equal(boat.passengerCount, 1)
    assert.equal(p.vehicle, boat.id)
    assert.deepEqual(feedback, [])
    up()
    assert.deepEqual(feedback, [
      ['target', boat.id],
      ['sound', 106],
    ])
    assert.equal(boat.passengerCount, 0)
    assert.deepEqual(w.selected, [])
  } else assert.equal(unloadLiveVehicle(w, boat), true)
  assert.deepEqual([p.x, p.y, p.h, p.vehicle], [10330, 6177, 48, 0])
  assert.deepEqual(p.velocity, { x: -118, y: 60, z: -109 })
  return store
}

function visit(w) {
  const u = w.units.find(unit => unit.id === 89)
  const p = u.flight
  tick(w, 1 / 12)
  if (p.state === 2) {
    assert.equal(u.flight, p)
    assert.equal(u.native, p)
    assert.equal(w.objectCells.objects.get(89), p)
    assert.equal(unitPosition(w, u).y, p.h / 128)
    assert.equal(u.hp, 58)
    assert.equal(p.flags2 & 0x100002, 0x100002)
  }
  return [p.x, p.y, p.h, p.state, p.life, w.units.includes(u)]
}

test('Mission 22 pier keeps the same Shaman until the sixteenth unsupported visit across save and load', async () => {
  const store = launch()
  const w = store.getWorld()
  for (let i = 1; i < 4; i++) visit(w)
  assert.deepEqual(visit(w), [9878, 5761, 0, 2, 1160, true])
  assert.equal(w.sounds.filter(event => event.cue === 17 && event.owner === 89).length, 1)
  assert.equal(w.effects.filter(f => f.kind === 'splash').length, 1)
  for (let i = 1; i <= 8; i++)
    assert.deepEqual(visit(w), [9878 + 28 * i, 5761 + 28 * i, -16 * i, 2, 1160, true])
  assert.equal(await store.saveCheckpoint(), true)
  const finish = world => Array.from({ length: 8 }, () => visit(world))
  const expected = finish(w)
  assert.deepEqual(expected.at(-2), [10274, 6197, -240, 2, 1160, true])
  assert.deepEqual(expected.at(-1), [10290, 6233, -256, 3, 0, false])
  assert.equal(w.effects.filter(f => f.kind === 'splash').length, 0)
  assert.equal(w.respawn, 0, 'Mission 22 starts with no other Blue survivor')
  assert.ok(store.loadCheckpoint())
  store.resumeLoadedCheckpoint()
  const restored = store.getWorld()
  assert.deepEqual(finish(restored), expected)
  assert.equal(restored.respawn, w.respawn)
  store.restart()
  assert.equal(store.getWorld().units.find(u => u.id === 89).flight, undefined)
})

test('Mission 22 Shift release matches panel unload across a mid-descent reload', async () => {
  const { shiftVehicleInput } = await import('./support/shift-vehicle-input.mjs')
  const expectedSamples = new Map([
    [4, [9878, 5761, 0, 2, 1160, true]],
    [12, [10102, 5985, -128, 2, 1160, true]],
    [19, [10274, 6197, -240, 2, 1160, true]],
    [20, [10290, 6233, -256, 3, 0, false]],
  ])
  const panel = launch().getWorld()
  const shift = launch(shiftVehicleInput)
  for (let turn = 1; turn <= 20; turn++) {
    const world = shift.getWorld()
    const sample = visit(world)
    assert.deepEqual(sample, visit(panel), `unload paths differ at visit ${turn}`)
    if (expectedSamples.has(turn)) assert.deepEqual(sample, expectedSamples.get(turn))
    if (turn === 4)
      assert.equal(world.sounds.filter(sound => sound.cue === 17 && sound.owner === 89).length, 1)
    if (turn === 12) {
      assert.equal(await shift.saveCheckpoint(), true)
      assert.equal(shift.loadCheckpoint(), true)
      shift.resumeLoadedCheckpoint()
      assert.notEqual(shift.getWorld(), world)
    }
  }
})

test('new support on the threshold visit recovers before the depth check', () => {
  const w = launch().getWorld()
  for (let i = 1; i < 20; i++) visit(w)
  const u = w.units.find(unit => unit.id === 89),
    p = u.flight
  w.land.categories[(p.y >> 9) * 128 + (p.x >> 9)] = 0
  // The world epilogue grounds the recovered browser-owned person.
  assert.deepEqual(visit(w), [10290, 6233, 0, 10, 1160, true])
  assert.equal(u.flight, undefined)
  assert.equal(p.flags2 & 0x100002, 0)
  tick(w, 1 / 12)
  assert.ok(w.units.includes(u))
  assert.equal(u.hp, 58)
})

test('a wrapped 40-unit step checks the destination, including special battle recovery', () => {
  const categories = new Uint8Array(16384)
  categories[127] = 1
  const p = { x: 65520, y: 80, h: -240, model: 7, turnAngle: 1536 }
  assert.equal(
    stepDrowningPerson({ categories }, p, 2, to => Object.assign(p, to)),
    39
  )
  assert.deepEqual([p.x, p.y, p.h], [24, 80, -240])
})
