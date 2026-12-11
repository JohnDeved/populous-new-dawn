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
import { buildingModel, buildingPose } from '../app/building-shapes.ts'
import { entranceWood } from '../app/live-construction-runtime.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

// Construct a reachable recipient through normal Mission 10 commands for the original delivery search.
const store = createGameStore()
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
function snapshot() {
  const route = findPath(world, gatherer, door)
  assert.ok(route.length, 'Expected a route from the Brave to the new Hut')
  return {
    turn: world.turn,
    gatherer: gatherer.id,
    cargo: gatherer.native.cargo,
    order: current(),
    orderReferences: world.buildingOrders.records[second].references,
    source: { id: target.id, position: nativePosition(world, target), stock: target.logs },
    plan: {
      id: plan.id,
      team: plan.team,
      model: buildingModel(plan),
      pose: buildingPose(plan),
      position: nativePosition(world, plan),
      door: nativePosition(world, door),
      creditedWork: plan.preparation?.work,
      progress: plan.progress,
      entranceWood: entranceWood(world, plan),
    },
    waypoints: route,
    delivery: gatherer.delivery ?? null,
  }
}
const placed = snapshot()
let workTurn
while (world.turn < handoffTurn + 250 && current() === second) {
  tick(world, 1 / 12)
  if (gatherer.harvest && gatherer.tree === target.id) workTurn ??= world.turn
}
assert.ok(workTurn && current() !== second)
const released = snapshot()
assert.equal(released.cargo, 100)
assert.equal(released.source.stock, placed.source.stock)
assert.ok(released.plan.progress < 1 && released.plan.entranceWood === 0)
console.log(JSON.stringify({ handoffTurn, workTurn, placed, released }, null, 2))
