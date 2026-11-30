import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
await loadSceneFixture()

const { createGameStore, migrateCheckpoint } = await import('../app/game-store.ts')
const { skipIntroduction } = await import('../app/scene-camera-runtime.ts')
const { advanceGame } = await import('../app/game-clock.ts')
const { cancelInteraction, command, setSelection } = await import('../app/model.ts')
const { currentPersonOrder } = await import('../app/person-orders.ts')
const { browserPosition } = await import('../app/world-coordinates.ts')
const { dismantleBuilding } = await import('../app/live-building-entry.ts')
const { liveCommandContext } = await import('../app/live-command.ts')

const clock = () => ({ animationTime: 0, animationFrame: 0 })
function openMission(mission) {
  const store = createGameStore()
  store.startMission(mission)
  const w = store.getWorld(), c = clock()
  for (let i = 0; i < 110; i++) {
    advanceGame(w, c, 1 / 12)
    if (w.flyby.flags & 1)
      skipIntroduction({ world: w, flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 }, onChange() {} })
    if (w.turn >= 20 && !w.inputMask && w.levelStart.every(site => site.phase === 4)) break
  }
  assert.equal(w.inputMask, 0)
  return { w, c }
}

let opened
function scenario() {
  opened ??= openMission(1)
  const { w, c } = structuredClone(opened)
  const hut = w.buildings.find(b => b.id === 36),
    braves = [16, 14].map(id => w.units.find(u => u.id === id)),
    shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
  assert.deepEqual([hut.team, hut.kind, hut.progress, hut.logs], ['blue', 'hut', 1, 3])
  assert.ok(braves.every(u => u.kind === 'brave' && u.inside === null && u.work === null))
  // Same model action the shipped building panel calls. No occupied fixture,
  // actor replacement, terrain edits, scripted HP or selection bypass.
  dismantleBuilding(w, hut)
  assert.ok(hut.admission.activity & 0x8000)
  assert.deepEqual(hut.admission.occupants, [0, 0, 0, 0, 0, 0])
  return { w, c, hut, braves, shaman, turn: () => advanceGame(w, c, 1 / 12) }
}

const body = u => u.entry?.person ?? u.native
const order = (w, u) => body(u) && currentPersonOrder(w.buildingOrders, body(u))
function assign({ w, hut, braves }, modifiers = {}, peers = []) {
  setSelection(w, [...braves, ...peers].map(u => u.id))
  assert.equal(liveCommandContext(w, hut, modifiers).model, 10)
  assert.equal(command(w, hut, modifiers), true)
}
function shared({ w, hut, braves }, flags) {
  const id = body(braves[0]).commands[0]
  assert.ok(id, 'the click must own a shared model10 before the next visit')
  assert.ok(braves.every(u => body(u).commands[0] === id && order(w, u) === w.buildingOrders.records[id]))
  assert.deepEqual(w.buildingOrders.records[id],
    { model: 10, flags, references: 2, object: 0, a: hut.id, b: 53764 })
  return id
}
function assertReleased(w, braves, hut, id) {
  if (id) assert.equal(w.buildingOrders.records[id].references, 0)
  assert.equal(hut.admission.activity & 0x8000, 0)
  assert.ok(braves.every(u => !order(w, u) && u.work === null && u.inside === null && !u.cargo))
}

test('ordinary plain Dismantle owns one native queue record for both selected workers at input', () => {
  const s = scenario(), { w, braves, turn, hut } = s
  const baseline = w.buildingOrders.active
  assign(s)
  const id = shared(s, 0)
  assert.equal(w.buildingOrders.active, baseline + 1)
  turn()
  shared(s, 0)
  // A plain movement click for one worker does not drop the peer's order.
  setSelection(w, [braves[0].id])
  assert.equal(command(w, { x: 9, z: 32 }), true)
  assert.equal(order(w, braves[0]).model, 3)
  assert.equal(order(w, braves[1]), w.buildingOrders.records[id])
  assert.equal(w.buildingOrders.records[id].references, 1)
  for (let i = 0; i < 400 && hut.hp; i++) turn()
  assert.equal(hut.hp, 0)
  assert.ok(hut.dismantled)
})

test('canceling the plain command before the next visit leaves both Braves out of the Hut', () => {
  const s = scenario(), { w, c, hut, braves, turn } = s
  const originalTurn = w.turn
  assign(s)
  const id = body(braves[0])?.commands[0]
  const saved = migrateCheckpoint(structuredClone(w))
  const savedHut = saved.buildings.find(b => b.id === hut.id)
  const savedBraves = braves.map(u => saved.units.find(b => b.id === u.id))
  dismantleBuilding(w, hut)
  dismantleBuilding(saved, savedHut)
  assert.equal(w.turn, originalTurn, 'cancel is received before either person visit')
  const savedClock = { ...c }
  for (let i = 0; i < 140; i++) {
    turn()
    advanceGame(saved, savedClock, 1 / 12)
  }
  assert.equal(hut.hp, 170)
  assert.equal(hut.logs, 3)
  assertReleased(w, braves, hut, id)
  assertReleased(saved, savedBraves, savedHut, id)
  assert.ok(braves.every(u => !hut.admission.occupants.includes(u.id)),
    'canceling Dismantle must not become an unsolicited Enter Hut order')
  assert.ok(id)
})

test('staged Ctrl Dismantle still owns flag128 and cancels without creating entry', () => {
  const s = scenario(), { w, hut, braves, turn } = s
  assign(s, { ctrlKey: true })
  const id = shared(s, 128)
  cancelInteraction(w)
  dismantleBuilding(w, hut)
  shared(s, 129)
  turn()
  assertReleased(w, braves, hut, id)
})

test('a no-selection click creates no dismantle owner', () => {
  const { w, hut, braves } = scenario()
  const starting = w.buildingOrders.active
  setSelection(w, [])
  command(w, hut)
  assert.equal(w.buildingOrders.active, starting)
  assert.ok(braves.every(u => u.work === null && !order(w, u)))
})

test('a mixed selection keeps the exact Shaman and admits only the two Braves', () => {
  const s = scenario(), { shaman } = s
  const actor = body(shaman), original = actor?.commands.slice(), x = shaman.x, z = shaman.z
  assign(s, {}, [shaman])
  assert.equal(shaman.x, x)
  assert.equal(shaman.z, z)
  assert.equal(shaman.work, null)
  assert.equal(body(shaman), actor)
  assert.deepEqual(actor?.commands, original)
  shared(s, 0)
})

test('a real mixed Boat and foot selection does not enter the new on-foot queue path', () => {
  const { w, c } = openMission(10)
  const boat = w.vehicles.find(v => v.id === 62),
    aboard = w.units.find(u => u.id === 122),
    ground = w.units.find(u => u.id === 120),
    hut = w.buildings.find(b => b.id === 56)
  setSelection(w, [aboard.id])
  assert.equal(command(w, { ...browserPosition(boat), id: boat.id }), true)
  for (let i = 0; i < 780 && !boat.passengers.includes(aboard.id); i++)
    advanceGame(w, c, 1 / 12)
  assert.equal(aboard.native.vehicle, boat.id)
  assert.deepEqual(boat.passengers, [aboard.id])
  assert.deepEqual([ground.work, ground.inside, ground.native?.vehicle ?? 0], [null, null, 0])
  dismantleBuilding(w, hut)
  setSelection(w, [aboard.id, ground.id])
  assert.equal(liveCommandContext(w, hut).model, 10)
  const before = w.buildingOrders.active
  assert.equal(command(w, hut), true)
  assert.equal(w.buildingOrders.active, before)
  assert.notEqual(order(w, aboard)?.model, 10)
  assert.notEqual(order(w, ground)?.model, 10)
  assert.deepEqual(boat.passengers, [aboard.id])
})
