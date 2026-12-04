import assert from 'node:assert/strict'
import test from 'node:test'
import { restoreCapacityPolicy } from '../app/capacity-policy.ts'
import { joinBattle } from '../app/combat-runtime.ts'
import { createGameStore } from '../app/game-store.ts'
import { command } from '../app/live-command.ts'
import { acceptLivePath } from '../app/live-pathfinding.ts'
import { registerLivePerson } from '../app/live-people.ts'
import { selectUnit, tick } from '../app/model.ts'

const until = (world, turn) => {
  while (world.turn < turn) tick(world, 1 / 12)
  assert.equal(world.turn, turn)
}

const unit = (world, id) => world.units.find(person => person.id === id)
const ownershipError = /Invalid scalable checkpoint person-order ownership count/
const handleError = /Invalid scalable checkpoint person-order handle/

function startBattle(attack = true) {
  const store = createGameStore()
  store.startMission(23)
  const world = store.getWorld()
  until(world, 5)
  selectUnit(world, 216)
  const target = unit(world, 40)
  if (attack) assert.ok(command(world, { id: target.id, x: target.x, z: target.z }))
  return { store, world }
}

function approachingEncounter() {
  const { store, world } = startBattle()
  until(world, 736)
  const target = unit(world, 40)
  const worker = unit(world, 37)
  const abandoned = target.builder.person
  const retained = worker.builder.person
  const id = abandoned.commands[0]
  assert.ok(id)
  assert.equal(retained.commands[0], id)
  assert.deepEqual(world.buildingOrders.records[id], {
    model: 6, flags: 0, references: 2, object: 0, a: 1019, b: 58946,
  })
  assert.doesNotThrow(() => restoreCapacityPolicy(world))
  return { store, world, target, worker, abandoned, retained, id }
}

async function roundtrip(store) {
  // Standard Node test process: exercise real Save/Load but never persist a save.
  assert.equal(typeof globalThis.indexedDB, 'undefined')
  const before = store.getWorld()
  assert.equal(await store.saveCheckpoint(), false)
  assert.equal(store.hasCheckpoint(), true)
  assert.equal(store.loadCheckpoint(), true)
  const restored = store.getWorld()
  assert.notEqual(restored, before)
  assert.equal(restored.turn, before.turn)
  return restored
}

function assertReleased({ world, target, worker, abandoned, retained, id }) {
  assert.equal(target.builder, undefined)
  assert.notEqual(target.fight.motion, abandoned)
  assert.equal(target.fight.motion.state, 29)
  assert.equal(world.objectCells.objects.get(40), target.fight.motion)
  assert.deepEqual(abandoned.commands, Array(8).fill(0))
  assert.equal(abandoned.immediateCommand, 0)
  assert.equal(worker.builder.person, retained)
  assert.equal(retained.commands[0], id)
  assert.equal(world.buildingOrders.records[id].references, 1)
  assert.doesNotThrow(() => restoreCapacityPolicy(world))
}

function assertRestored(world, id) {
  assert.equal(world.buildingOrders.records[id].references, 1)
  assert.equal(unit(world, 37).builder.person.commands[0], id)
  assert.equal(unit(world, 40).fight.motion, world.objectCells.objects.get(40))
}

test('ordinary encounter releases only the abandoned builder’s shared construction slot', async () => {
  const setup = approachingEncounter()
  const { store, world, id } = setup
  until(world, 737)
  assertReleased(setup)
  const restored = await roundtrip(store)
  assertRestored(restored, id)

  // Keep the ranges and active-record total valid to reach the actual ownership
  // checks. Exceptions must not overwrite the valid in-session checkpoint.
  for (const [corrupt, error] of [
    [world => { unit(world, 37).builder.person.commands[1] = id }, ownershipError],
    [world => { world.buildingOrders.records[id].references++ }, ownershipError],
    [
      world => {
        unit(world, 37).builder.person.commands[0] = world.buildingOrders.records.length
      },
      handleError,
    ],
  ]) {
    const current = store.getWorld()
    assert.equal(unit(current, 37).builder.person.commands[1], 0)
    corrupt(current)
    await assert.rejects(() => store.saveCheckpoint(), error)
    assert.equal(store.getWorld(), current)
    assert.equal(store.loadCheckpoint(), true)
    assertRestored(store.getWorld(), id)
  }

  until(store.getWorld(), 800)
  assert.doesNotThrow(() => restoreCapacityPolicy(store.getWorld()))
})

test('encounter retires a detached builder still temporarily indexed in a cell', async () => {
  const setup = approachingEncounter()
  const { store, world, target, abandoned, id } = setup
  // Specified alias control at the genuine T736 handoff; use the production
  // registration path, not artificial queue/reference or actor edits.
  assert.notEqual(target.native, abandoned)
  assert.notEqual(world.pathfinding.people.get(40), abandoned)
  registerLivePerson(world, abandoned)
  assert.equal(world.objectCells.objects.get(40), abandoned)
  assert.ok(abandoned.flags2 & 0x20000)
  assert.doesNotThrow(() => restoreCapacityPolicy(world))

  until(world, 737)
  assertReleased(setup)
  assert.equal(abandoned.flags2 & 0x20000, 0)
  assert.ok(target.fight.motion.flags2 & 0x20000)
  assertRestored(await roundtrip(store), id)
})

test('combat adopting the same indexed builder keeps its physical order', async () => {
  const { store, world, target, worker, abandoned, retained, id } = approachingEncounter()
  target.native = abandoned
  registerLivePerson(world, abandoned)
  assert.doesNotThrow(() => restoreCapacityPolicy(world))

  // Enter the exact handoff owner directly for this controlled alias; an
  // intervening construction tick can legitimately relinquish native first.
  joinBattle(world, unit(world, 216), target)
  assert.equal(target.builder, undefined)
  assert.equal(target.fight.motion, abandoned)
  assert.equal(world.objectCells.objects.get(40), abandoned)
  assert.equal(abandoned.commands[0], id)
  assert.equal(worker.builder.person, retained)
  assert.equal(retained.commands[0], id)
  assert.equal(world.buildingOrders.records[id].references, 2)
  const restored = await roundtrip(store)
  assert.equal(unit(restored, 40).fight.motion, restored.objectCells.objects.get(40))
  assert.equal(unit(restored, 40).fight.motion.commands[0], id)
  assert.equal(restored.buildingOrders.records[id].references, 2)
})

test('ordinary path retirement still releases a former builder’s separate path alias', () => {
  const setup = approachingEncounter()
  const { world, abandoned } = setup
  assert.equal(abandoned.motionGroup, 0)
  acceptLivePath(world, setup.target, abandoned)
  assert.equal(world.pathfinding.people.get(40), abandoned)
  assert.doesNotThrow(() => restoreCapacityPolicy(world))

  until(world, 737)
  assert.equal(world.pathfinding.people.has(40), false)
  assertReleased(setup)
})

test('without the encounter both authored workers keep their construction credits', async () => {
  const { store, world } = startBattle(false)
  until(world, 744)
  const workers = [unit(world, 37), unit(world, 40)]
  assert.ok(workers.every(worker => !worker.fight))
  const id = workers[0].builder.person.commands[0]
  assert.ok(id)
  assert.equal(workers[1].builder.person.commands[0], id)
  assert.equal(world.buildingOrders.records[id].model, 6)
  assert.equal(world.buildingOrders.records[id].references, 2)
  const restored = await roundtrip(store)
  assert.equal(restored.buildingOrders.records[id].references, 2)
  assert.ok([37, 40].every(actor => unit(restored, actor).builder.person.commands[0] === id))
})
