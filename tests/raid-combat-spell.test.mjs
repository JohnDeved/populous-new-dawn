import assert from 'node:assert/strict'
import test from 'node:test'
import { withCampaignTribe } from '../app/campaign-runtime.ts'
import { stepComputerTasks } from '../app/computer-runtime.ts'
import { createGameStore, migrateCheckpoint } from '../app/game-store.ts'
import { createLivePerson, registerLivePerson } from '../app/live-people.ts'
import { missionData } from '../app/mission-data.ts'
import { addUnit, createWorld, tick } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { nativeCellPoint } from '../app/world-coordinates.ts'

const raid = w => w.campaignAIs[2].tasks.find(t => t.flags & 1 && t.type === 20)
const bolts = w => w.projectiles.filter(p => p.spell === 'lightning')

function advance(w, turn) {
  for (let t = w.turn; t < turn; t++) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
}

test('Mission 7 keeps Lightning until combat and spends it once on a new crowd after Load', async () => {
  let saved
  const io = {
    write: async (_, value) => {
      saved = structuredClone(value)
      return true
    },
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
  }
  const store = createGameStore(io)
  store.startMission(7)
  const w = store.getWorld()
  const shaman = w.units.find(u => u.team === 'yellow' && u.kind === 'shaman')
  const point = nativeCellPoint(missionData(7).level.markers[4])
  // Supply trained followers, a marker incursion, mana and the opening clock.
  // The actual script recruits, stages and sends the raid into combat.
  for (let i = 0; i < 8; i++) {
    addUnit(w, 'yellow', 'warrior', shaman)
    addUnit(w, 'yellow', 'preacher', shaman)
  }
  for (let i = 0; i < 6; i++) addUnit(w, 'blue', 'brave', point)
  w.turn = 922
  w.manaTribes[2].mana = 1000000
  advance(w, 1189)
  assert.equal(raid(w).phase, 6)
  assert.equal(raid(w).spellMarker, -1)
  advance(w, 1298)
  const task = raid(w)
  assert.equal(task.phase, 16)
  assert.equal(task.attackVisits, 127)
  assert.ok(task.members.includes(shaman.id))
  assert.equal(w.objectCells.objects.get(shaman.id).computerAssignment, 1)
  assert.deepEqual(task.spells, [3, 0, 0])
  assert.equal(w.spellCasts[2][3], 0)

  // The first group dispersed. Supply a fresh target before the fourth visit.
  const dispersed = migrateCheckpoint(structuredClone(w))
  const fresh = Array.from({ length: 6 }, () => addUnit(w, 'blue', 'brave', point).id)
  const {
    2: { mana },
  } = w.manaTribes
  const reload = async () => {
    assert.ok(await store.saveCheckpoint(false))
    const restored = createGameStore(io)
    assert.ok(await restored.restoreCheckpoint())
    assert.ok(restored.loadCheckpoint())
    return restored.getWorld()
  }

  advance(dispersed, 1299)
  assert.equal(raid(dispersed).attackVisits, 128)
  assert.equal(dispersed.spellCasts[2][3], 0)
  assert.equal(dispersed.manaTribes[2].mana, mana)
  assert.deepEqual(raid(dispersed).spells, [3, 0, 0])
  const before = await reload()
  for (const world of [w, before]) {
    assert.equal(world.turn, 1298)
    advance(world, 1299)
  }
  const windup = await reload()
  for (const world of [w, before, windup]) {
    const owner = () => world.objectCells.objects.get(shaman.id)
    assert.equal(world.turn, 1299)
    assert.equal(raid(world).attackVisits, 128)
    assert.equal(owner().computerAssignment, 1)
    assert.ok(raid(world).members.includes(shaman.id))
    assert.equal(world.spellCasts[2][3], 1)
    assert.deepEqual(raid(world).spells, [0, 0, 0])
    assert.equal(mana - world.manaTribes[2].mana, 80000)
    assert.deepEqual(
      bolts(world).map(p => [p.caster, p.phase]),
      [[shaman.id, 'windup']]
    )
    advance(world, 1304)
    assert.equal(raid(world).attackVisits, 129)
    assert.equal(owner().computerAssignment, 0)
    assert.ok(!raid(world).members.includes(shaman.id))
    const { model, a, b } = currentPersonOrder(world.buildingOrders, owner())
    assert.deepEqual([model, a, b], [3, 0x2000, 0x1a00])
    advance(world, 1309)
    for (const id of fresh) assert.ok(world.units.find(u => u.id === id).hp < 50)
    advance(world, 1325)
    assert.equal(world.spellCasts[2][3], 1)
  }
})

// Isolate one combat visit using the supplied member, counter and payload
// from the 0x4cb400 → 0x4ce2c0 comparison in #1756.
function visit({
  spells = [3, 0, 0],
  assignment = 1,
  state = 17,
  mana = 80000,
  count = 128,
  flags2 = 0,
  flags7f = 0,
  stock = 0,
  blocked = false,
  retreat = 0,
  phase = 16,
  prepare,
  dx = -2,
  shift = 0,
} = {}) {
  const w = createWorld(7)
  const { 2: ai } = w.campaignAIs
  const shaman = w.units.find(u => u.team === 'yellow' && u.kind === 'shaman')
  const { 4: target } = missionData(7).level.markers
  const center = offset => {
    const { x, z } = nativeCellPoint(target + offset)
    return { x: x + 1, z: z - 1 }
  }
  Object.assign(shaman, center(dx))
  for (let i = 0; i < 6; i++) addUnit(w, 'blue', 'brave', center(shift))
  ai.tasks.forEach(t => (t.flags = 0))
  const [task] = ai.tasks
  Object.assign(task, {
    flags: 1,
    type: 20,
    phase,
    target,
    origin: target,
    spells,
    spellMarker: phase === 6 ? 4 : -1,
    attackVisits: count === null ? undefined : count - 1,
    elapsed: 31,
    fallback: 18,
    requested: 7,
    extra: 100,
    retreatPercent: retreat,
    members: [shaman.id],
  })
  ai.cursor = 0
  w.manaTribes[2].mana = mana
  w.manaWorld.spells[2].stocks[3] = stock
  shaman.native = createLivePerson(w, shaman)
  Object.assign(shaman.native, { state, computerAssignment: assignment, flags2 })
  shaman.nativeFlags7f = flags7f
  registerLivePerson(w, shaman.native)
  prepare?.(w, shaman.native)
  if (blocked) {
    ai.flags |= 0x40000
    w.castingTribes[2].spells[3].used = 255
  }
  const {
    2: { available },
  } = w.manaTribes
  withCampaignTribe(w, 2, () => stepComputerTasks(w, 2))
  assert.equal(task.attackVisits, count ?? undefined)
  return {
    w,
    shaman,
    task,
    cost: available - w.manaTribes[2].available,
    stock: w.manaWorld.spells[2].stocks[3],
    casts: w.projectiles.map(p => [p.spell, p.target]),
  }
}

test('only an eligible assigned Shaman casts on a fourth combat visit before retreat', () => {
  for (const control of [
    { assignment: 0 },
    { assignment: 2 },
    { flags2: 1, mana: 0 },
    { flags7f: 1, mana: 0 },
    { state: 22 },
    { count: 127 },
    { count: null },
  ]) {
    const { task, cost, casts } = visit(control)
    assert.deepEqual([cost, casts, task.spells], [0, [], [3, 0, 0]], JSON.stringify(control))
  }
  for (const state of [17, 25, 29]) {
    const { task, cost, casts } = visit({ state, flags7f: 128 })
    assert.equal(task.elapsed, 31)
    assert.deepEqual(casts, [['lightning', { x: state === 17 ? 71 : 69, z: -107 }]])
    assert.equal(cost, 80000)
  }
})

test('lack of funds drops only the first selected combat slot before readiness or cadence', () => {
  for (const control of [{ count: 127 }, { state: 22 }, { flags2: 2 }]) {
    const { task, cost, casts } = visit({ ...control, mana: 79999, spells: [3, 2, 3] })
    assert.deepEqual([cost, casts, task.spells], [0, [], [0, 2, 3]])
  }
  const staging = visit({ phase: 6, mana: 79999 })
  assert.deepEqual(staging.task.spells, [3, 0, 0])
  const free = visit({ mana: 0, stock: 1 })
  assert.deepEqual(
    [free.cost, free.stock, free.task.spells, free.casts.length],
    [0, 0, [0, 0, 0], 1]
  )
  for (const [spells, blocked, remaining, price] of [
    [[3, 3, 2], false, [0, 3, 2], 80000],
    [[6, 19, 3], false, [6, 19, 0], 80000],
    [[3, 2, 0], true, [3, 0, 0], 10000],
  ]) {
    const { task, cost, casts } = visit({ spells, blocked })
    assert.deepEqual([cost, casts.length, task.spells], [price, 1, remaining])
  }
})

test('a range miss redirects the raid only if the original center was in range', () => {
  // At these three heights the original checks the marker, then the
  // selected Blast cell four coordinate units east if the marker is in range.
  for (const [dx, target, price] of [
    [-14, 25166, 0],
    [-10, 25170, 0],
    [-8, 25166, 10000],
  ]) {
    const { task, cost, casts } = visit({ spells: [2, 0, 0], dx, shift: 4 })
    assert.equal(task.phase, 16)
    assert.equal(task.target, target)
    assert.equal(cost, price)
    assert.deepEqual(task.spells, [price ? 0 : 2, 0, 0])
    assert.deepEqual(casts, price ? [['blast', { x: 75, z: -107 }]] : [])
  }
})

test('a Shaman without a permitted spell returns home even off cadence', () => {
  for (const control of [
    { spells: [0, 0, 0] },
    { spells: [6, 19, 0] },
    { spells: [3, 0, 0], blocked: true },
  ]) {
    const initial = [...control.spells]
    const { w, shaman, task } = visit({ ...control, count: 127, state: 22 })
    assert.equal(task.phase, 16)
    assert.deepEqual(task.spells, initial)
    assert.deepEqual(task.members, [])
    assert.equal(shaman.native.computerAssignment, 0)
    assert.equal(shaman.native.state, 22)
    assert.equal(currentPersonOrder(w.buildingOrders, shaman.native).model, 3)
  }
  for (const control of [{ assignment: 2 }, { flags7f: 1 }, { flags2: 1 }, { count: null }]) {
    const { task, shaman } = visit({ ...control, spells: [0, 0, 0] })
    assert.deepEqual(task.members, [shaman.id])
    assert.equal(shaman.native.computerAssignment, control.assignment ?? 1)
  }
})

test('a spent or unaffordable slot only affects release on the next visit', () => {
  for (const [control, retained] of [
    [{ mana: 79999, count: 7 }, false],
    [{ spells: [3, 2, 0], blocked: true }, false],
    [{ spells: [3, 3, 0] }, true],
  ]) {
    const { w, task, shaman } = visit(control)
    const { attackVisits } = task
    assert.equal(shaman.native.computerAssignment, 1)
    withCampaignTribe(w, 2, () => stepComputerTasks(w, 2))
    assert.equal(task.attackVisits, attackVisits + 1)
    assert.equal(shaman.native.computerAssignment, Number(retained))
    assert.equal(task.members.includes(shaman.id), retained)
  }
})

function queuedReturn(full) {
  return (world, p) => {
    world.campaignAIs[2].constructionBase = 0xf204
    p.flags3 |= 0x2200
    p.flags4 |= 0x200
    const pool = world.buildingOrders
    pool.scalable = false
    pool.cursor = 2
    pool.active = full ? 799 : 1
    for (let i = 1; i <= pool.active; i++)
      Object.assign(pool.records[i], { model: 3, references: 1 })
    p.commands[0] = 1
  }
}

test('a retreat during the casting visit queues home without restarting the Shaman', () => {
  for (const [control, state, paid] of [
    [{}, 22, true],
    [{ state: 22 }, 22, false],
    [{ mana: 79999 }, 17, false],
    [{ count: 127 }, 17, false],
  ]) {
    const { w, task, shaman, cost } = visit({ ...control, retreat: 100 })
    assert.deepEqual([task.phase, task.fallback], [6, 23])
    assert.equal(cost, paid ? 80000 : 0)
    if (paid) assert.deepEqual(task.spells, [0, 0, 0])
    const p = shaman.native
    assert.equal(p.state, state)
    assert.equal(p.computerAssignment, 1)
    assert.deepEqual(task.members, [shaman.id])
    const { model, a, b } = currentPersonOrder(w.buildingOrders, p)
    assert.deepEqual([model, a, b], [3, 0x2000, 0x1a00])
  }
  const { shaman, cost } = visit({ retreat: 100, prepare: queuedReturn(true) })
  assert.equal(cost, 80000)
  assert.equal(shaman.native.state, 22)
  assert.equal(shaman.native.computerAssignment, 1)
  assert.equal(shaman.native.commands[0], 1)
})

test('a casting Shaman and the other retreating members both receive their moves', () => {
  const { w, shaman, task } = visit({
    retreat: 100,
    prepare(world) {
      const warrior = addUnit(world, 'yellow', 'warrior', nativeCellPoint(25168))
      warrior.native = createLivePerson(world, warrior)
      warrior.native.state = 17
      warrior.native.computerAssignment = 1
      registerLivePerson(world, warrior.native)
      world.campaignAIs[2].tasks[0].members.push(warrior.id)
    },
  })
  assert.equal(task.members.length, 2)
  assert.equal(shaman.native.state, 22)
  for (const id of task.members) {
    const p = w.objectCells.objects.get(id)
    assert.equal(p.computerAssignment, 1)
    const { model, references } = currentPersonOrder(w.buildingOrders, p)
    assert.deepEqual([model, references], [3, 1])
  }
})

test('the return order needs a free slot but releasing a raid assignment does not', () => {
  for (const full of [false, true]) {
    const { w, shaman, task } = visit({
      spells: [0, 0, 0],
      flags7f: 128,
      prepare: queuedReturn(full),
    })
    const p = shaman.native
    assert.equal(p.computerAssignment, 0)
    assert.deepEqual(task.members, [])
    assert.equal(shaman.nativeFlags7f, 128)
    assert.equal(p.flags3 & 0x2200, 0x200)
    assert.equal(p.flags4 & 0x200, full ? 0x200 : 0)
    assert.equal(p.commands[0], full ? 1 : 2)
    assert.equal(w.buildingOrders.records[1].references, full ? 1 : 0)
    if (!full) {
      const { model, a, b } = currentPersonOrder(w.buildingOrders, p)
      assert.deepEqual([model, a, b], [3, 0x400, 0xf200])
    }
  }
})

// A 1071 raid can have both a cached entity and spell slots. Keep the
// spell center, selected cell and tracked person independent.
function trackBrave(w) {
  const brave = w.units.at(-1)
  assert.equal(brave.team, 'blue')
  w.campaignAIs[2].tasks[0].entity = brave.id
  return brave
}

test('tracking a live person cannot restart the Shaman or replace her pending order', () => {
  for (const [control, state, paid] of [
    [{}, 22, true],
    [{ state: 22 }, 22, false],
    [{ count: 127 }, 17, false],
    [{ mana: 79999 }, 17, false],
  ]) {
    const { shaman, cost, task } = visit({ ...control, prepare: trackBrave })
    assert.equal(task.phase, 16)
    assert.equal(cost, paid ? 80000 : 0)
    assert.equal(shaman.native.state, state)
    assert.equal(shaman.native.commands[0], 0)
  }
})

test('the approach precedes spell selection and a cached person cannot undo a redirect', () => {
  for (const [dx, state, approach, target, cost] of [
    [-4, 17, false, 25166, 10000],
    [-6, 17, true, 25166, 10000],
    [-10, 17, true, 25170, 0],
    [-10, 22, false, 25166, 0],
  ]) {
    const result = visit({
      spells: [2, 0, 0],
      dx,
      state,
      shift: 4,
      prepare(w) {
        trackBrave(w).x -= 2
      },
    })
    const { w, task, shaman } = result
    assert.equal(task.target, target)
    assert.equal(result.cost, cost)
    assert.equal(shaman.native.state, cost ? 22 : state)
    if (approach) {
      const { model, a, b } = currentPersonOrder(w.buildingOrders, shaman.native)
      assert.deepEqual([model, a, b], [3, 0x4e00, 0x6200])
    } else assert.equal(shaman.native.commands[0], 0)
  }
})

test('a Warrior can still attack the cached target while the assigned Shaman casts', () => {
  const { w, shaman, task } = visit({
    spells: [3, 2, 0],
    prepare(world) {
      trackBrave(world)
      const warrior = addUnit(world, 'yellow', 'warrior', nativeCellPoint(25168))
      warrior.native = createLivePerson(world, warrior)
      warrior.native.state = 17
      warrior.native.computerAssignment = 1
      registerLivePerson(world, warrior.native)
      world.campaignAIs[2].tasks[0].members.push(warrior.id)
    },
  })
  const warrior = w.objectCells.objects.get(task.members[1])
  const order = currentPersonOrder(w.buildingOrders, warrior)
  assert.deepEqual([order.model, order.a, order.references], [19, 25166, 1])
  assert.equal(shaman.native.state, 22)
  const { cursor } = w.buildingOrders
  withCampaignTribe(w, 2, () => stepComputerTasks(w, 2))
  assert.equal(task.attackVisits, 129)
  assert.equal(w.buildingOrders.cursor, cursor)
  assert.equal(shaman.native.state, 22)
})
