import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { command, tick, selectUnit, cancelInteraction } from '../app/model.ts'
import { currentPersonOrder } from '../app/person-orders.ts'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

async function staff(io) {
  await loadSceneFixture()
  const { skipIntroduction } = await import('../app/scene-camera-runtime.ts')
  const store = createGameStore(io)
  store.startMission(15)
  const w = store.getWorld()
  const house = w.buildings.find(b => b.id === 120)
  const worker = w.units.find(u => u.id === 76)
  assert.equal(house.boatTimber, 0)
  for (let i = 0; i < 82; i++) {
    tick(w, 1 / 12)
    if (w.flyby.flags & 1 && w.flyby.warmup > 0)
      skipIntroduction({ world: w, flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 }, onChange() {} })
  }
  cancelInteraction(w)
  selectUnit(w, worker.id)
  assert.ok(command(w, { ...house, id: house.id }))
  const until = predicate => {
    while (!predicate() && w.turn < 2400) tick(w, 1 / 12)
    assert.ok(predicate(), 'workshop did not reach ' + predicate)
  }
  until(() => worker.inside === house.id)
  return { store, w, house, worker, until }
}

test('Mission 15 admits a Boat worker one visit before setting support and the dock approach', async () => {
  const { w, worker } = await staff()
  const entry = worker.entry
  const p = entry.person
  assert.equal(w.turn, 140)
  assert.equal(p.substate, 10)
  assert.equal(entry.workshop, undefined)
  assert.equal(p.supportHeight, 0)
  assert.equal(p.timer, 256)
  assert.deepEqual([p.goalX, p.goalY], [53504, 5888])

  tick(w, 1 / 12)
  assert.equal(p.substate, 11)
  assert.equal(p.commandAux, 0)
  assert.equal(p.timer, 0)
  assert.equal(p.assignment & 0x110, 0)
  assert.equal(entry.workshop.phase, 47)
  assert.equal(entry.workshop.fetching, false)
  assert.equal(p.supportHeight, 70)
  assert.equal(worker.supportHeight, 70)
  const dock = [52992, 5888]
  assert.deepEqual([p.goalX, p.goalY], dock)
  assert.deepEqual([p.destinationX, p.destinationY], dock)
  assert.deepEqual([p.turnAngle, p.turnY], dock)

  tick(w, 1 / 12)
  assert.equal(entry.workshop.phase, 48)
  assert.equal(p.assignment & 0x110, 16)
  assert.equal(p.supportHeight, 70)
})

test('Mission 15 collects four loads with one worker, including a durable mid-trip checkpoint', async () => {
  let disk
  const { store, w, house, worker } = await staff({
    write: async (key, value) => {
      assert.equal(key, 'latest')
      disk = structuredClone(value)
      return true
    },
  })
  const entry = worker.entry,
    p = entry.person
  const order = currentPersonOrder(w.buildingOrders, p)
  assert.equal(order.model, 8)
  const pickups = [],
    deposits = []
  let restored
  while (!w.vehicles.length && w.turn < 2400) {
    const target = w.trees.find(t => t.id === p.target)
    const stock = target?.logs,
      cargo = p.cargo,
      held = house.boatTimber
    tick(w, 1 / 12)
    if (restored) {
      tick(restored, 1 / 12)
      if (w.vehicles.length || p.cargo !== cargo || house.boatTimber !== held)
        assert.deepEqual(restored, w)
    }
    if (w.vehicles.length) break
    assert.equal(worker.entry, entry)
    assert.equal(worker.inside, 120)
    assert.equal(house.logs, 5)
    assert.equal(house.timer, 0)
    if (p.cargo > cargo) {
      assert.equal(p.cargo - cargo, 100)
      // A trip takes exactly 100. Every 16th tree visit (0x4a6f40) also regrows
      // the same tree; the second pickup shares that turn since #1059's RNG shift.
      const regrown = target.counter & 15 ? 0 : target.growth
      assert.equal(Math.round(target.logs * 100),
        stock < 2 ? 0 : Math.round(stock * 100) - 100 + regrown)
      assert.equal(house.boatTimber, held)
      pickups.push(target.id)
    }
    if (house.boatTimber > held) {
      assert.equal(cargo - p.cargo, 100)
      deposits.push(house.boatTimber)
    }
    if (!restored && held === 100 && p.cargo === 100 && p.motionGroup) {
      assert.ok(await store.saveCheckpoint())
      const next = createGameStore({
        read: async () => ({
          checkpoint: structuredClone(disk),
          completed: [],
          incompatible: false,
        }),
      })
      assert.ok(await next.restoreCheckpoint())
      assert.ok(next.loadCheckpoint())
      restored = next.getWorld()
      assert.deepEqual(restored, w)
    }
  }
  assert.ok(restored)
  assert.equal(pickups.length, 4)
  assert.deepEqual(deposits, [100, 200, 300, 400])
  assert.equal(house.boatTimber, 0)
  assert.deepEqual(w.vehicles[0]?.passengers, [76])
  assert.equal(worker.inside, null)
  assert.equal(worker.native.supportHeight, 0)
  assert.equal(order.references, 0)
  store.restart()
  assert.equal(store.getWorld().buildings.find(b => b.id === 120).boatTimber, 0)
})

test('elapsed time cannot launch a staffed Boat House without timber', async () => {
  const { w, house, worker, until } = await staff()
  // Explicit no-supply control, after real admission. No replenishment.
  w.trees.length = 0
  until(() => w.turn >= 1500)
  assert.equal(worker.inside, house.id)
  assert.equal(house.boatTimber, 0)
  assert.equal(house.woodUnavailable, true)
  assert.equal(house.logs, 5)
  assert.equal(w.vehicles.length, 0)
})

test('redirecting a worker with a load leaves deposited stock at the workshop', async () => {
  const { w, house, worker, until } = await staff()
  until(() => house.boatTimber === 100 && worker.entry?.person.cargo === 100)
  const order = currentPersonOrder(w.buildingOrders, worker.entry.person)
  cancelInteraction(w)
  selectUnit(w, worker.id)
  assert.ok(command(w, { x: -35, z: -25 }))
  tick(w, 1 / 12)
  assert.equal(worker.inside, null)
  assert.equal(worker.entry, undefined)
  assert.equal(worker.cargo, 1)
  assert.equal(order.references, 0)
  assert.equal(house.boatTimber, 100)
  assert.equal(house.admission.inside, 0)
  assert.equal(w.vehicles.length, 0)
})

async function rejectCorrupt(predicate, damages) {
  let saved
  const { store, house, worker, until } = await staff({
    write: async (_key, value) => {
      saved = structuredClone(value)
      return true
    },
  })
  until(() => predicate(house, worker))
  assert.ok(await store.saveCheckpoint())
  for (const damage of damages) {
    const disk = structuredClone(saved)
    damage(
      disk.world.buildings.find(b => b.id === 120),
      disk.world.units.find(u => u.id === 76)
    )
    const before = structuredClone(disk)
    let writes = 0
    const reader = createGameStore({
      read: async () => ({ checkpoint: disk, completed: [1], incompatible: false }),
      write: async () => {
        writes++
        return true
      },
    })
    const active = reader.getWorld()
    assert.equal(await reader.restoreCheckpoint(), false, String(damage))
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(reader.getWorld(), active)
    assert.deepEqual(reader.getCompletedMissions(), [1])
    assert.equal(writes, 0)
    assert.deepEqual(disk, before)
  }
}

test('reject invalid Boat House stock or worker state without modifying a stored checkpoint', async () => {
  await rejectCorrupt(
    (b, u) => b.boatTimber === 100 && u.entry?.person.cargo === 100,
    [
      (b, u) => delete u.entry,
      b => delete b.boatTimber,
      b => (b.boatTimber = -1),
      b => (b.boatTimber = 401),
      b => (b.boatTimber = 1.5),
      (b, u) => (u.entry.workshop.phase = 99),
      (b, u) => (u.entry.workshop.fetching = false),
      (b, u) => (u.entry.person.workTarget = b.id + 1),
      (b, u) => delete u.entry.workshop,
    ]
  )
})

test('reject a broken dock work clock before it can strand the worker', async () => {
  await rejectCorrupt(
    (b, u) => u.entry?.workshop?.phase === 49 && u.entry.workshop.remaining > 0,
    [
      (b, u) => delete u.entry.person.timer,
      (b, u) => (u.entry.person.model = 0),
      (b, u) => (u.cargo = '0'),
      (b, u) => (u.entry.person.timer = '1'),
      (b, u) => (u.entry.person.timer = NaN),
      (b, u) => (u.entry.person.timer = -32769),
      (b, u) => (u.entry.person.timer = 32768),
      (b, u) => (u.entry.workshop.remaining = 0),
      (b, u) => delete u.entry.workshop,
      (b, u) => (b.admission.occupants[b.admission.occupants.indexOf(u.id)] = 0),
    ]
  )
})

test('current Mission 15 checkpoints resume dock work, both handoffs and a funded launch', async () => {
  let disk
  const { store, w, house, worker } = await staff({
    write: async (_key, value) => {
      disk = structuredClone(value)
      return true
    },
  })
  const pending = new Map([
    ['working', t => t.phase === 49 && t.remaining > 0],
    ['outbound', (t, p) => t.phase === 31 && t.fetching && p.assignment & 256],
    ['approach', t => t.phase === 24],
    ['returning', (t, p) => t.phase === 5 && !t.fetching && p.assignment & 256],
    ['funded', () => house.boatTimber === 400],
  ])
  while (!w.vehicles.length && w.turn < 2400) {
    const task = worker.entry?.workshop
    let restored
    if (task) {
      for (const [name, reached] of pending) {
        if (!reached(task, worker.entry.person)) continue
        pending.delete(name)
        assert.ok(await store.saveCheckpoint(), name)
        const next = createGameStore({
          read: async () => ({
            checkpoint: structuredClone(disk),
            completed: [],
            incompatible: false,
          }),
        })
        assert.ok(await next.restoreCheckpoint(), name)
        assert.ok(next.loadCheckpoint(), name)
        restored = next.getWorld()
        assert.deepEqual(restored, w)
      }
    }
    tick(w, 1 / 12)
    if (restored) {
      tick(restored, 1 / 12)
      assert.deepEqual(restored, w)
    }
  }
  assert.deepEqual([...pending.keys()], [])
  assert.deepEqual(w.vehicles[0]?.passengers, [76])
})

test('a second worker can keep working through the signed dock timer boundary and reload', async () => {
  let disk
  const { store, w, house, worker, until } = await staff({
    write: async (_key, value) => {
      disk = structuredClone(value)
      return true
    },
  })
  const other = w.units.find(u => u.id === 71)
  w.trees.length = 0
  cancelInteraction(w)
  selectUnit(w, other.id)
  assert.ok(command(w, { ...house, id: house.id }))
  const pair = [worker, other]
  until(
    () =>
      pair.some(u => u.entry?.workshop?.fetching) &&
      pair.some(u => u.entry?.workshop?.phase === 49 && u.entry.workshop.remaining > 1)
  )
  assert.equal(house.admission.inside, 2)
  const working = pair.find(u => u.entry.workshop.phase === 49)
  // Supply only the clock boundary. Native 004da5b0 increments a signed word at +0x70.
  working.entry.person.timer = 32767
  tick(w, 1 / 12)
  assert.equal(working.entry.person.timer, -32768)
  assert.ok(await store.saveCheckpoint())
  const next = createGameStore({
    read: async () => ({ checkpoint: structuredClone(disk), completed: [], incompatible: false }),
  })
  assert.ok(await next.restoreCheckpoint())
  assert.ok(next.loadCheckpoint())
  const restored = next.getWorld()
  assert.deepEqual(restored, w)
  tick(w, 1 / 12)
  tick(restored, 1 / 12)
  assert.equal(working.entry.person.timer, -32767)
  assert.deepEqual(restored, w)
})

test('Mission 15 transfers the first timber load on deposit visit eight', async () => {
  const { w, house, worker, until } = await staff()
  const entry = worker.entry
  const p = entry.person
  until(() => entry.workshop?.fetching && entry.workshop.phase === 5 &&
    (p.assignment & 16) !== 0 && p.cargo === 100)
  assert.equal(house.boatTimber, 0)
  assert.equal(w.vehicles.length, 0)

  for (let visit = 1; visit <= 7; visit++) {
    tick(w, 1 / 12)
    assert.deepEqual(
      [entry.workshop.phase, entry.workshop.fetching, p.assignment & 16,
        p.timer, p.cargo, house.boatTimber, w.vehicles.length],
      [5, true, 0, 8 - visit, 100, 0, 0],
      `deposit visit ${visit}`,
    )
  }

  tick(w, 1 / 12)
  assert.deepEqual(
    [entry.workshop.phase, entry.workshop.fetching, p.assignment & 0x100,
      p.timer, p.cargo, house.boatTimber, w.vehicles.length],
    [5, false, 0x100, 0, 0, 100, 0],
    'first complete deposit, before work resumes or a boat launches',
  )
})
