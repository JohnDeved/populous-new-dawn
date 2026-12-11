import test from 'node:test'
import { assignTimberRecipient, timberRecipients } from '../app/timber.ts'
import { restoreCapacityPolicy } from '../app/capacity-policy.ts'
import { releasePersonOrderReference } from '../app/person-orders.ts'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import {
  cancelInteraction,
  command,
  entrance,
  findPath,
  placeBuilding,
  selectUnit,
  tick,
} from '../app/model.ts'
import { buildingModel, buildingPose, buildingOutsidePoint } from '../app/building-shapes.ts'
import { entranceWood } from '../app/live-construction-runtime.ts'

function stagedHut(withWaypoint = false, io) {
  const store = createGameStore(io)
  store.startMission(10)
  const world = store.getWorld()
  const gatherer = world.units.find(u => u.id === 120)
  const target = world.trees.find(t => t.id === 109)
  for (const id of [108, 109]) {
    selectUnit(world, gatherer.id, false)
    assert.ok(
      command(
        world,
        world.trees.find(t => t.id === id),
        { ctrlKey: true }
      )
    )
  }
  if (withWaypoint) {
    selectUnit(world, gatherer.id, false)
    assert.ok(command(world, { x: 30, z: 11 }, { ctrlKey: true }))
  }
  cancelInteraction(world)
  const [first, second] = gatherer.native.commands.filter(Boolean)
  assert.ok(first && second && first !== second)
  const current = () => gatherer.native.commands[gatherer.native.commandCursor]
  while (world.turn < 350 && current() !== second) tick(world, 1 / 12)
  assert.equal(current(), second)
  assert.equal(gatherer.native.cargo, 100)
  const handoffTurn = world.turn
  selectUnit(world, 119, false)
  assert.ok(placeBuilding(world, 'hut', { x: 30, z: 11 }))
  const plan = world.buildings.at(-1),
    door = entrance(world, plan)
  assert.equal(plan.team, 'blue')
  assert.equal(buildingModel(plan), 1)
  assert.ok(plan.builders.includes(119))
  assert.ok(!plan.builders.includes(gatherer.id))
  assert.ok(findPath(world, gatherer, door).length)
  assert.deepEqual(buildingOutsidePoint(buildingPose(plan)), { x: 9984, y: 59776 })
  const p = gatherer.native,
    order = world.buildingOrders.records[second]
  const stock = target.logs
  const step = () => tick(world, 1 / 12)
  const until = condition => {
    while (world.turn < handoffTurn + 300 && !condition()) {
      assert.equal(current(), second)
      assert.equal(order.references, 1)
      step()
    }
    assert.ok(condition(), 'timed out waiting for queued delivery')
  }
  until(() => gatherer.tree === target.id && gatherer.harvest)
  return { store, world, gatherer, target, second, current, plan, p, order, stock, step, until }
}

test('stored sparse and future timber recipients are rejected without replacing the game or writing back', async () => {
  let saved
  const { store, second, order, until } = stagedHut(false, {
    write: async (key, value) => {
      assert.equal(key, 'latest')
      saved = structuredClone(value)
      return true
    },
  })
  until(() => order.timberRecipients?.length)
  assert.equal(await store.saveCheckpoint(), true)
  const [slot] = saved.world.buildingOrders.records[second].timberRecipients
  for (const bad of [Array(1), [{ ...slot, id: saved.world.nextId }]]) {
    const disk = structuredClone(saved)
    disk.world.buildingOrders.records[second].timberRecipients = bad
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
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(reader.getWorld(), active)
    assert.deepEqual(reader.getCompletedMissions(), [1])
    assert.equal(writes, 0)
    assert.deepEqual(disk, before)
  }
})

test('a third waypoint takes priority over a delivery to a nearby Hut', () => {
  const { world, plan, current, second, order, p, until } = stagedHut(true)
  const third = p.commands[p.commandCursor + 1]
  assert.ok(third)
  assert.equal(world.buildingOrders.records[third].model, 3)
  until(() => current() !== second)
  assert.equal(current(), third)
  assert.equal(order.references, 0)
  assert.equal(order.timberRecipients, undefined)
  assert.equal(p.cargo, 100)
  assert.equal(entranceWood(world, plan), 0)
})

test('the last queued harvest delivers one log to a player-placed Mission 10 Hut and leaves before releasing', () => {
  const { world, gatherer, target, second, current, plan, p, order, stock, step, until } =
    stagedHut()
  until(() => p.substate === 4)
  assert.ok(p.flags2 & 0x40000000)
  assert.equal(p.cargo, 100)
  assert.equal(order.timberRecipients, undefined)
  step()
  assert.equal(p.target, plan.id)
  assert.deepEqual([p.goalX, p.goalY], [9984, 59776])
  assert.ok(p.motionGroup)
  assert.deepEqual(
    order.timberRecipients?.map(({ id, assigned }) => [id, assigned]),
    [[plan.id, 1]]
  )
  const slots = order.timberRecipients
  for (const bad of [
    null,
    Array(17).fill(slots[0]),
    [{ ...slots[0], id: 0 }],
    [{ ...slots[0], quota: 3 }],
    [{ ...slots[0], assigned: -129 }],
  ]) {
    order.timberRecipients = bad
    assert.throws(() => restoreCapacityPolicy(world), /Invalid checkpoint timber recipients/)
  }
  order.timberRecipients = slots
  until(() => p.substate === 5)
  assert.equal(p.counter & 1, 0)
  assert.equal(p.cargo, 100)
  assert.ok(p.flags2 & 0x40000000)
  assert.equal(entranceWood(world, plan), 0)
  const trees = new Set(world.trees.map(t => t.id))
  const logs = () => world.trees.filter(t => !trees.has(t.id) && t.model === 11)
  step()
  assert.equal(p.cargo, 0)
  assert.equal(gatherer.cargo, 0)
  assert.deepEqual([p.goalX, p.goalY], [10496, 59776])
  assert.equal(entranceWood(world, plan), 100)
  assert.equal(current(), second)
  assert.equal(order.references, 1)
  assert.ok(p.motionGroup)
  assert.equal(logs().length, 1)
  const [log] = logs()
  assert.equal(log.logs, 1)
  until(() => current() !== second)
  assert.equal(p.counter & 1, 0)
  assert.equal(order.references, 0)
  assert.equal(order.timberRecipients, undefined)
  assert.equal(target.logs, stock)
  assert.equal(entranceWood(world, plan), 100)
  assert.deepEqual(logs(), [log])
})

test('one shared timber order matches all 54 original selections, including ties and repeat slots', () => {
  for (const [chain, deficits, expected] of [
    ['ABC', [300, 300, 300], 'ABCABC'],
    ['BAC', [300, 300, 300], 'BACBAC'],
    ['CAB', [200, 100, 300], 'BCAABC'],
    ['CBA', [100, 200, 300], 'ACBBAC'],
    ['CBA', [127, 128, 256], 'AABCBC'],
    ['ABC', [200, 200, 200], 'ABCABC'],
    ['ABC', [0, 200, 300], 'CBBCAB'],
    ['ABC', [0, 0, 0], 'ABCABC'],
    ['ABC', [300, 200, 0], 'ABAABA'],
  ]) {
    const slots = timberRecipients(
      [...chain].map(name => {
        const i = 'ABC'.indexOf(name)
        return {
          id: i + 1,
          distance: [3303, 3303, 8538][i],
          capacity: 300,
          credited: 300 - deficits[i],
        }
      })
    )
    const picks = Array.from({ length: 6 }, () => 'ABC'[assignTimberRecipient(slots) - 1])
    assert.equal(picks.join(''), expected)
  }
})

test('the delivery helper survives a shared cancellation and is freed with the final reference', () => {
  const sites = Array.from({ length: 65 }, (_, i) => ({
    id: i + 1,
    distance: 65 - i,
    capacity: 300,
    credited: 0,
  }))
  const order = { references: 2, timberRecipients: timberRecipients(sites) }
  const pool = { active: 1, scalable: true }
  assert.equal(order.timberRecipients.length, 16)
  assert.equal(assignTimberRecipient(order.timberRecipients), 64)
  assert.equal(releasePersonOrderReference(pool, order), false)
  assert.equal(assignTimberRecipient(order.timberRecipients), 63)
  assert.equal(releasePersonOrderReference(pool, order), true)
  assert.equal(order.timberRecipients, undefined)
  assert.equal(pool.active, 0)
})
