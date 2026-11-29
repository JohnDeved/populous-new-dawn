import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, command, tick } from '../app/model.ts'
import { migrateCheckpoint } from '../app/game-store.ts'
import { currentPersonOrder, emptyPersonOrder } from '../app/person-orders.ts'
import { startPersonOrders } from '../app/person-order-start.ts'

// Native person byte +0xab has one owner: order start (0x432df0 -> 0x5016f0)
// arms it with 8, and formation recruitment (0x5018c0) tests and decrements it.
const ids = [13, 14, 15, 16, 17, 18]
const movers = w => ids.map(id => w.units.find(u => u.id === id).native)
const delays = w => movers(w).map(p => p.formationDelay)

function orderedMission1() {
  const w = createWorld(1, 'scalable')
  w.selected = [...ids]
  assert.equal(command(w, { x: -20, z: 35 }), true)
  return w
}

test('M1 order start arms the countdown that live formation recruitment consumes', () => {
  const w = orderedMission1()
  for (const p of movers(w)) {
    assert.equal(currentPersonOrder(w.buildingOrders, p)?.model, 3)
    assert.equal(p.formationDelay, 8)
    assert.equal(Object.hasOwn(p, 'orderDelay'), false, 'no second copy of the native byte')
  }
  for (let turn = 1; turn <= 8; turn++) {
    tick(w, 1 / 12)
    assert.deepEqual(delays(w), ids.map(() => 8 - turn), `recruitment countdown at turn ${turn}`)
  }
  // On foot, the fresh route also reset recoveryCounter, whose > 23 gate still
  // holds recruitment here, so this countdown alone does not move these Braves.
  assert.equal(w.marching.length, 0)
  for (const p of movers(w)) assert.ok(p.recoveryCounter <= 23)
  while (w.turn < 24) tick(w, 1 / 12)
  assert.equal(w.marching.length, 1, 'recruitment still waits for the recovery gate')
  assert.deepEqual(w.marching[0].members.slice(0, 6), [13, 18, 15, 17, 16, 14])
  assert.equal(movers(w)[0].formationDelay, 24, 'the recruiting leader re-arms the same byte')
})

test('a replacement M1 order re-arms every mover, including the recruited leader', () => {
  const w = orderedMission1()
  while (w.turn < 30) tick(w, 1 / 12)
  assert.deepEqual(delays(w), [24, 0, 0, 0, 0, 0])
  w.selected = [...ids]
  assert.equal(command(w, { x: 9, z: 25 }), true)
  for (const p of movers(w)) assert.equal(currentPersonOrder(w.buildingOrders, p)?.model, 3)
  assert.deepEqual(delays(w), [8, 8, 8, 8, 8, 8])
  // In the port's tick order, leaving the old formation (0x501000) writes 24 to
  // the same byte before this turn's recruitment visit decrements it.
  tick(w, 1 / 12)
  assert.deepEqual(delays(w), [23, 23, 23, 23, 23, 23])
})

test('a saved countdown continues identically after checkpoint normalization', () => {
  const w = orderedMission1()
  for (let i = 0; i < 3; i++) tick(w, 1 / 12)
  assert.deepEqual(delays(w), [5, 5, 5, 5, 5, 5])
  const resumed = migrateCheckpoint(structuredClone(w))
  assert.deepEqual(delays(resumed), delays(w))
  const sample = v => [v.turn, v.randomState, delays(v), v.marching.map(g => [...g.members]),
    movers(v).map(p => [p.x, p.y, p.assignment & 32])]
  for (let i = 0; i < 40; i++) {
    tick(w, 1 / 12)
    tick(resumed, 1 / 12)
    assert.deepEqual(sample(resumed), sample(w))
  }
})

function suppliedStart(commands, orderFlags) {
  const p = {id:1,model:2,state:10,substate:0,x:0,y:0,flags2:0,flags3:0,flags4:0,assignment:0,
    selectionFlags:0,commands,commandCursor:0,immediateCommand:0,orderLocation:0,
    commandStatus:0,workTarget:0,tribe:0,previousState:14,physics:2,renderFlags:0,statusFlags:0,
    workFlags:0,stateObject:0,speed:0,timer:0,target:0,reservationNext:0,formationCell:0,cargo:0,
    animationMode:0,vehicle:0,angle:0,turnAngle:0,motionTimer:0,motionMode:0,destinationX:0,
    destinationY:0,savedVehicle:0,commandPhase:0,commandAux:0,formationDelay:5}
  const w = {randomState:1,instantFacing:false,levelFlags:0,
    orders:{records:Array.from({length:800},emptyPersonOrder),cursor:2,active:1},
    tribes:[{x:0,y:0,angle:0,selectedCount:0,flags:0,vehicleMode:0}]}
  Object.assign(w.orders.records[1], { model: 3, references: 1, a: 0x1000, b: 0x2000, flags: orderFlags })
  const unexpected = () => assert.fail('unexpected world consumer')
  startPersonOrders(w, p, {setAnimation:unexpected,setDestination:unexpected,commandPosition:unexpected,
    allowVehicleOrder:unexpected,initializeCommand:unexpected,adjacentBuilding:unexpected,
    canStayForTarget:unexpected,leaveBuilding:unexpected,resetVehicleMovement:unexpected,
    leaveSelectedVehicle:unexpected,initializeState:unexpected})
  return { p, w }
}

test('empty and cancelled order starts leave the countdown untouched', () => {
  const empty = suppliedStart([0, 0, 0, 0, 0, 0, 0, 0], 0)
  assert.equal(empty.p.formationDelay, 5)
  assert.equal(empty.w.randomState, 1, 'an empty queue returns before the speed draw')
  const cancelled = suppliedStart([1, 0, 0, 0, 0, 0, 0, 0], 1)
  assert.equal(cancelled.p.formationDelay, 5)
  assert.notEqual(cancelled.w.randomState, 1, 'a cancelled command still takes the speed draw')
  assert.equal(cancelled.p.commandStatus, 0)
})
