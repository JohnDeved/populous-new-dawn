import assert from 'node:assert/strict'
import test from 'node:test'
import { selectFirewarriorTarget } from '../app/combat-targets.ts'
import { advanceGame } from '../app/game-clock.ts'
import { createGameStore } from '../app/game-store.ts'
import { browserPosition, cancelInteraction, command, selectUnit } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'

const clock = () => ({ animationFrame: 0, animationTime: 0 })
const crew = [1156, 1157, 1158, 1159, 1160]
const unit = (world, id) => world.units.find(person => person.id === id)
const boat = (world, id) => world.vehicles.find(vehicle => vehicle.id === id && vehicle.active)

function advance(world, time, turn) {
  for (let t = world.turn; t < turn; t++) advanceGame(world, time, 1 / 12)
  assert.equal(world.turn, turn)
  assert.equal(world.status, 'playing')
}

function issue(world, ids, target) {
  assert.equal(world.inputMask, 0)
  cancelInteraction(world)
  ids.forEach((id, i) => selectUnit(world, id, i !== 0))
  assert.deepEqual(world.selected.toSorted(), ids.toSorted())
  const { id, x, z } = target
  assert.ok(command(world, id === undefined ? { x, z } : { id, x, z }))
}

// Stock Mission 15 and the accepted player orders from #1714. The first
// crossing draws the defenders while the next two crews train and embark.
function crossing(world, time) {
  function send(turn, ids, target) {
    advance(world, time, turn)
    issue(world, ids, target)
  }
  function trainAt(turn, ids, building) {
    send(
      turn,
      ids,
      world.buildings.find(b => b.id === building)
    )
  }
  function sail(start, step, departure, id, ids) {
    ids.forEach((person, i) => {
      advance(world, time, start + step * i)
      issue(world, [person], { ...browserPosition(boat(world, id)), id })
    })
    advance(world, time, departure)
    assert.deepEqual(boat(world, id).passengers, ids)
    issue(world, [ids[0]], { x: -125, z: -27 })
  }

  const priests = [1141, 1142, 1143, 1144, 1145]
  const last = [1247, 1248, 1249, 1250, 1251]
  trainAt(40, [61, 62, 63, 64, 65, 66, 67, 68, 69, 70], 115)
  trainAt(52, [71, 72, 73, 74], 120)
  trainAt(64, [76, 77, 78, 79, 80], 116)
  send(708, [71], { x: -59, z: -23 })
  send(770, priests, { x: -57, z: -25 })
  send(830, [71], { x: -57, z: -25 })
  sail(982, 15, 1094, 1088, priests)
  send(1174, crew, { x: -57, z: -25 })
  send(1306, [74], { x: -59, z: -23 })
  send(1432, [74], { x: -57, z: -25 })
  sail(1474, 10, 1554, 1172, crew)
  send(1574, last, { x: -57, z: -25 })
  // Yellow Preacher 4 preaches on its marker at 125,-27 (#1059). Pass north of it, so
  // that a Yellow Warrior still waits on the shore for the second crossing.
  send(1664, priests, { x: 127, z: -31 })
  send(1906, [72], { x: -59, z: -23 })
  send(2032, [72], { x: -57, z: -25 })
  sail(2074, 10, 2144, 1261, last)
  advance(world, time, 2294)
  assert.deepEqual(boat(world, 1172).passengers, crew)
  assert.ok(crew.every(id => unit(world, id).kind === 'firewarrior'))
}

function volley(world, time) {
  advance(world, time, 2312)
  const p = unit(world, 1159).native
  assert.deepEqual(boat(world, 1172).passengers, crew)
  assert.equal(p.vehicle, 1172)
  assert.equal(currentPersonOrder(world.buildingOrders, p).model, 21)
  assert.deepEqual([p.substate, p.workTarget, p.animationMode], [10, 1518, 44])
  const shots = world.effects.map(e => e.firewarriorShot).filter(shot => shot?.source === 1159)
  assert.deepEqual(
    shots.map(shot => [shot.target, shot.impact]),
    [
      [1518, false],
      [1518, true],
    ]
  )
  advance(world, time, 2320)
  assert.equal(currentPersonOrder(world.buildingOrders, p).model, 3)
  assert.deepEqual(boat(world, 1172).passengers, crew)
  advance(world, time, 2336)
  assert.equal(boat(world, 1172).passengerCount, 0)
  assert.ok(crew.every(id => unit(world, id).native.vehicle === 0))
  assert.equal(unit(world, 161).inside, 160)
}

test('Mission 15 Firewarriors fire aboard the boat, resume the move and disembark after Load', async () => {
  let saved
  const io = {
    write: async (_, value) => {
      saved = value
      return true
    },
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
  }
  async function load() {
    const next = createGameStore(io)
    assert.ok(await next.restoreCheckpoint())
    assert.ok(next.loadCheckpoint())
    next.resumeLoadedCheckpoint()
    return next.getWorld()
  }
  const store = createGameStore(io)
  store.startMission(15)
  const world = store.getWorld()
  const time = clock()
  crossing(world, time)
  assert.ok(await store.saveCheckpoint(false))
  const held = await load()
  advance(held, clock(), 2600)
  assert.deepEqual(boat(held, 1172).passengers, crew)
  assert.equal(unit(held, 161).inside, 160)

  issue(world, crew, { x: 127, z: -27 })
  advance(world, time, 2311)
  assert.ok(await store.saveCheckpoint(false))
  const restored = await load()
  assert.equal(restored.turn, 2311)
  volley(world, time)
  volley(restored, clock())
})

const combatant = (id, model, tribe, offset) => ({
  id,
  model,
  tribe,
  class: 1,
  x: 8704 + offset,
  y: 9216,
  h: 128,
  state: 17,
  life: 1000,
  flags2: 0,
  flags4: 0,
  vehicle: 0,
  group: 0,
  disguise: 0,
  reactionTimer: 0,
  reactionDuration: 0,
})

// Controlled counterparts of scripts/check-native-passenger-combat.py. A
// reserved specialist and an unreserved Warrior separate the first search
// aboard a boat from land selection and the unrestricted local fallback.
test('Firewarrior passenger scan keeps nearby people and narrows only the priority lists', () => {
  const order = { model: 21, flags: 32, a: 0x2422, b: 0x0606 }
  function search(distance, scan, model) {
    const source = combatant(1, 6, 0, 0)
    source.vehicle = scan === 'passenger' ? 3 : 0
    const warrior = combatant(2, 3, 2, distance)
    const targets = [warrior]
    if (model) {
      const specialist = combatant(4, model, 2, -1450)
      specialist.flags4 = 0x200000
      targets.push(specialist)
    }
    const arena = {
      gameFlags: 0,
      alliances: [0, 0, 0, 0],
      cellObjects: cell => targets.filter(t => (t.x >> 9) + (t.y >> 9) * 128 === cell),
    }
    const selected = selectFirewarriorTarget(arena, source, order, () => true, scan)
    const reserved = targets.filter(t => t.reactionDuration === 48).map(t => t.id)
    return [selected?.target.id, reserved]
  }

  assert.deepEqual(search(1152, 'passenger'), [2, [2]])
  assert.deepEqual(search(1153, 'passenger'), [undefined, []])
  assert.deepEqual(search(1153, 'attack'), [2, [2]])
  assert.deepEqual(search(1153, 'detect'), [2, []])
  for (const specialist of [6, 7, 8]) {
    assert.deepEqual(search(1400, 'passenger', specialist), [4, [4]])
    assert.deepEqual(search(1400, 'attack', specialist), [2, [2]])
  }
})
