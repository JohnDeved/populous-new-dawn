import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addUnit,
  browserPosition,
  cancelInteraction,
  command,
  createWorld,
  disguiseSelectedSpies,
  selectUnit,
  tick,
} from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { createLivePerson, registerLivePerson } from '../app/live-people.ts'
import { stepLiveOrderQueue, startLiveOrders } from '../app/live-movement.ts'
import { buildLiveRecoveryRoute, stepLiveRoute } from '../app/live-pathfinding.ts'
import {
  attachPersonRoute,
  motionRouteReferences,
  releasePersonRoute,
  reusablePersonRoute,
} from '../app/person-routes.ts'
import { unitRenderAnimationSource } from '../app/unit-animation-source.ts'
import { boardLiveVehicle } from '../app/live-vehicles.ts'
import { liveCommandContext } from '../app/live-command.ts'
import { currentPersonOrder, emptyPersonOrder } from '../app/person-orders.ts'
import { spyTreeInCell } from '../app/spy-tree-sabotage.ts'
import { requestTreeFire, stepScenery } from '../app/world-effects.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

const turn = w => tick(w, 1 / 12)
const current = (w, u) => u.native && currentPersonOrder(w.buildingOrders, u.native)
function click(w, u, target, model) {
  cancelInteraction(w)
  selectUnit(w, u.id, false)
  const point = { x: target.x, z: target.z, ...(target.id == null ? {} : { id: target.id }) }
  const context = liveCommandContext(w, point)
  assert.equal(context.model, model)
  assert.equal(context.enabled, true)
  assert.equal(command(w, point), true)
}
function stockTraining(w = createWorld(15, 'scalable')) {
  const school = w.buildings.find(b => b.id === 112)
  const brave = w.units.find(u => u.id === 61)
  const tree = w.trees.find(t => t.authoredSlot === 92)
  assert.equal(w.units.filter(u => u.kind === 'spy' && u.team === 'blue').length, 0)
  assert.ok(brave.kind === 'brave' && school.kind === 'spyHut')
  assert.deepEqual([tree.id, tree.model, tree.logs], [90, 1, 4])
  click(w, brave, school, 8)
  for (let i = 0; i < 300; i++) {
    turn(w)
    const spy = w.units.find(
      u => u.kind === 'spy' && u.team === 'blue' && u.inside === null && !u.entry && u.work === null
    )
    if (spy) return { w, spy, tree }
  }
  assert.fail('stock M15 training did not yield an available Blue Spy')
}

test('ordinary M15: a trained Spy approaches the order point, latches the tree, and starts its fire only after animation', () => {
  const { w, spy, tree } = stockTraining()
  click(w, spy, tree, 13)
  const order = current(w, spy)
  assert.equal(order.model, 13)
  const at = nativePosition(w, tree)
  // 0x438730: a point order, not a click-side copy of the object ID.
  assert.deepEqual([order.a, order.b], [(at.x & 0xff00) + 128, (at.y & 0xff00) + 128])
  assert.equal(spy.native.workTarget, 0)
  let selected = false,
    arrived = false,
    animating = false
  for (let i = 0; i < 180 && !tree.burn; i++) {
    if (current(w, spy)?.model === 13 && spy.native.substate >= 2) {
      selected = true
      assert.equal(spy.native.workTarget, tree.id)
      if (spy.native.substate === 3) {
        arrived = true
        if (spy.native.timer > 0) {
          animating = true
          assert.equal(unitRenderAnimationSource(spy), spy.native)
        }
      }
    }
    assert.equal(tree.logs, 4)
    turn(w)
  }
  assert.ok(selected && arrived && animating)
  assert.equal(tree.burn?.replantOnExpiry, true)
  assert.notEqual(current(w, spy)?.model, 13)
  assert.equal(spy.tree, null)
  for (let i = 0; i < 90 && tree.logs > 0; i++) turn(w)
  assert.equal(tree.logs, 0)
  assert.ok(w.replants.some(r => r.x === at.x && r.y === at.y && r.model === tree.model))
})

test('same Spy, unpointed ground at the identical coordinates: ordinary movement, no arson', () => {
  const { w, spy, tree } = stockTraining()
  click(w, spy, { x: tree.x, z: tree.z }, 3)
  assert.equal(current(w, spy).model, 3)
  for (let i = 0; i < 180; i++) turn(w)
  assert.ok(Math.hypot(spy.x - tree.x, spy.z - tree.z) < 1)
  assert.equal(tree.burn, undefined)
  assert.equal(tree.logs, 4)
})

test('same cell and pointed tree, Brave still harvests and sheds loose timber', () => {
  const { w, tree } = stockTraining()
  const b = w.units.find(
    u => u.kind === 'brave' && u.team === 'blue' && u.hp > 0 && u.inside === null
  )
  click(w, b, tree, 7)
  const existing = new Set(w.trees.filter(t => t.model === 11).map(t => t.id))
  for (let i = 0; i < 180; i++) turn(w)
  assert.ok(tree.logs < 4)
  assert.equal(tree.burn, undefined)
  assert.ok(w.trees.some(t => t.model === 11 && !existing.has(t.id)))
})

test('the same Spy still receives building sabotage 15 on an enemy building', () => {
  const { w, spy, tree } = stockTraining()
  const enemy = w.buildings.find(b => b.kind === 'hut' && b.team === 'yellow')
  click(w, spy, enemy, 15)
  assert.equal(current(w, spy).model, 15)
  assert.equal(spy.target, enemy.id)
  assert.equal(tree.burn, undefined)
})

test('cell lookup: actor-nearest log precedes a tree, chain order breaks ties, no neighboring cell fallback', () => {
  // Focused adapter fixture, not an ordinary-play claim.
  const w = createWorld(15, 'scalable')
  const source = w.trees.find(t => t.authoredSlot === 92)
  const tree = (id, model, dx = 0, logs = 1) => ({ ...source, id, model, x: source.x + dx, logs })
  const point = nativePosition(w, source),
    order = { ...emptyPersonOrder(), model: 13, a: point.x, b: point.y }
  const a = tree(2001, 1),
    b = tree(2002, 2),
    left = tree(2003, 11, -0.5),
    right = tree(2004, 11, 0.5)
  const wrongCell = tree(2005, 11, 3),
    dead = tree(2006, 11, 0, 0),
    ineligible = tree(2007, 12)
  w.trees = [a, b, left, right, wrongCell, dead, ineligible]
  assert.equal(spyTreeInCell(w, nativePosition(w, left), order), left)
  assert.equal(spyTreeInCell(w, point, order), right)
  left.logs = right.logs = 0
  assert.equal(spyTreeInCell(w, point, order), b)
  b.logs = 0
  assert.equal(spyTreeInCell(w, point, order), a)
  a.logs = 0
  assert.equal(spyTreeInCell(w, point, order), undefined)
})

test('target retired during approach: no stale-ID ignition, and empty cell finishes the order', () => {
  const { w, spy, tree } = stockTraining()
  click(w, spy, tree, 13)
  for (let i = 0; i < 100 && spy.native.workTarget !== tree.id; i++) turn(w)
  assert.equal(spy.native.workTarget, tree.id)
  // Deliberately invalidate the selected object to distinguish reacquisition from
  // a click-time object pointer. The ordinary positive arm never modifies world state.
  tree.logs = 0
  for (let i = 0; i < 100 && current(w, spy)?.model === 13; i++) turn(w)
  assert.notEqual(current(w, spy)?.model, 13)
  assert.equal(tree.burn, undefined)
})

test('an arson request preserves an existing fire; unlike normal expiry it re-enables replanting', () => {
  for (const arson of [false, true]) {
    const w = createWorld(15, 'scalable'),
      tree = w.trees.find(t => t.authoredSlot === 92)
    requestTreeFire(tree)
    // Keep enough wood to decide from the timer-expiry branch, not depletion.
    Object.assign(tree.burn, { started: true, remaining: 0 })
    const before = tree.burn
    if (arson) requestTreeFire(tree, true)
    assert.equal(tree.burn, before)
    assert.equal(tree.burn.remaining, 0)
    stepScenery(w)
    assert.equal(tree.logs, 0)
    const p = nativePosition(w, tree)
    assert.equal(
      w.replants.some(r => r.x === p.x && r.y === p.y),
      arson
    )
  }
})

test('ground-only admission: tree input cannot detach a seated Spy; a mixed selection can still order the grounded Spy', () => {
  // Focused transport boundary: the stock M22 boat is real. Only the test Spies
  // are added; the seat and person owner are registered by the normal vehicle logic.
  const w = createWorld(22, 'scalable')
  const boat = w.vehicles.find(v => v.id === 95)
  assert.ok(boat.active && boat.passengerCount === 0)
  const tree = w.trees.find(t => t.id === 19 && t.logs > 0 && t.model === 6)
  const passenger = addUnit(w, 'blue', 'spy', browserPosition(boat))
  const p = createLivePerson(w, passenger)
  passenger.native = p
  registerLivePerson(w, p)
  assert.ok(boardLiveVehicle(w, p, boat))
  const originalSeats = [...boat.passengers],
    originalCount = boat.passengerCount
  const verifySeat = () => {
    assert.equal(passenger.native, p)
    assert.equal(w.objectCells.objects.get(passenger.id), p)
    assert.deepEqual(boat.passengers, originalSeats)
    assert.equal(boat.passengerCount, originalCount)
    assert.equal(p.vehicle, boat.id)
  }
  selectUnit(w, passenger.id, false)
  const before = [...p.commands]
  assert.equal(liveCommandContext(w, tree).model, 13)
  assert.equal(liveCommandContext(w, tree).enabled, false)
  assert.equal(command(w, tree), false)
  assert.deepEqual(p.commands, before)
  verifySeat()

  const grounded = addUnit(w, 'blue', 'spy', { x: tree.x, z: tree.z })
  selectUnit(w, grounded.id, true)
  assert.equal(liveCommandContext(w, tree).enabled, true)
  assert.ok(command(w, tree))
  assert.equal(current(w, grounded).model, 13)
  assert.deepEqual(p.commands, before)
  verifySeat()

  // A subsequent ordinary dry Move still owns the original passenger.
  selectUnit(w, passenger.id, false)
  const dry = { x: tree.x, z: tree.z }
  assert.equal(liveCommandContext(w, dry).model, 3)
  assert.ok(command(w, dry))
  assert.equal(current(w, passenger).model, 3)
  verifySeat()
})

test('current-format Save/Load during an ordinary Spy animation keeps its live target and ignition tick', async () => {
  let envelope
  const io = {
    read: async () => ({
      checkpoint: structuredClone(envelope),
      completed: [],
      incompatible: false,
    }),
    write: async (key, value) => {
      assert.equal(key, 'latest')
      envelope = structuredClone(value)
      return true
    },
  }
  const original = createGameStore(io)
  original.startMission(15)
  const { w, spy, tree } = stockTraining(original.getWorld())
  click(w, spy, tree, 13)
  for (let i = 0; i < 100 && !(spy.native?.substate === 3 && spy.native.timer > 0); i++) turn(w)
  assert.equal(current(w, spy)?.model, 13)
  assert.ok(spy.native.substate === 3 && spy.native.timer > 0 && !tree.burn)
  assert.equal(spy.native.workTarget, tree.id)
  assert.ok(await original.saveCheckpoint())
  // Fresh store, current-format envelope in memory (not a browser/IndexedDB claim).
  const restored = createGameStore(io)
  assert.ok(await restored.restoreCheckpoint())
  assert.ok(restored.loadCheckpoint())
  const copy = restored.getWorld(),
    cp = copy.units.find(u => u.id === spy.id),
    ct = copy.trees.find(t => t.id === tree.id)
  assert.equal(copy.objectCells.objects.get(cp.id), cp.native)
  assert.equal(ct.id, cp.native.workTarget)
  function state(v, s, t) {
    return [
      v.turn,
      current(v, s)?.model,
      s.native?.substate,
      s.native?.timer,
      s.native?.workTarget,
      s.native?.x,
      s.native?.y,
      t.logs,
      t.burn?.started,
      t.burn?.remaining,
      t.burn?.replantOnExpiry,
      v.replants.filter(r => r.model === t.model).map(r => [r.x, r.y, r.remaining]),
    ]
  }
  let fires = 0
  for (let i = 0; i < 110; i++) {
    assert.deepEqual(state(copy, cp, ct), state(w, spy, tree))
    if (!tree.burn) {
      turn(w)
      if (tree.burn) fires++
    } else turn(w)
    turn(copy)
  }
  assert.equal(fires, 1)
  assert.equal(ct.logs, 0)
})

test('replacing tree sabotage with a dry Move keeps the original live Spy and its earned disguise', () => {
  for (const treeOrder of [false, true]) {
    const { w, spy, tree } = stockTraining()
    cancelInteraction(w)
    selectUnit(w, spy.id, false)
    assert.ok(disguiseSelectedSpies(w, 2))
    for (let i = 0; i < 200 && !(spy.native?.disguise === 128 && !current(w, spy)); i++) turn(w)
    const p = spy.native
    assert.equal(p.disguise, 128)
    assert.equal(w.objectCells.objects.get(spy.id), p)
    if (treeOrder) {
      click(w, spy, tree, 13)
      assert.equal(current(w, spy).model, 13)
      assert.equal(spy.native, p)
      assert.equal(p.disguise, 128)
    }
    click(w, spy, { x: tree.x, z: tree.z }, 3)
    assert.equal(current(w, spy).model, 3)
    assert.equal(spy.native, p)
    assert.equal(w.objectCells.objects.get(spy.id), p)
    assert.equal(p.disguise, 128)
    for (let i = 0; i < 130; i++) turn(w)
    assert.equal(tree.burn, undefined)
    assert.equal(tree.logs, 4)
  }
})

test('staged 22 → rejected 13 → valid Move: the original queue, seat and owner survive', () => {
  const w = createWorld(22, 'scalable'),
    boat = w.vehicles.find(v => v.id === 95),
    t = w.trees.find(t => t.id === 50)
  const spy = addUnit(w, 'blue', 'spy', { x: 30, z: -30 })
  selectUnit(w, spy.id, false)
  assert.ok(command(w, { ...browserPosition(boat), id: boat.id }, { ctrlKey: true }))
  const p = spy.native,
    board = p.commands[0],
    before = [...p.commands],
    active = w.buildingOrders.active
  assert.equal(w.buildingOrders.records[board].model, 22)
  assert.equal(liveCommandContext(w, t).enabled, false)
  assert.equal(command(w, t, { ctrlKey: true }), false)
  assert.deepEqual(p.commands, before)
  assert.equal(w.buildingOrders.records[board].references, 1)
  assert.equal(w.buildingOrders.active, active)
  assert.equal(w.orderCursor, 1)
  assert.ok(command(w, { x: 31, z: -31 }))
  const move = p.commands[1],
    disguise = p.disguise
  assert.equal(w.buildingOrders.records[move].model, 3)
  for (let i = 0; i < 32 && !p.vehicle; i++) turn(w)
  assert.equal(spy.native, p)
  assert.equal(w.objectCells.objects.get(spy.id), p)
  assert.equal(p.vehicle, boat.id)
  assert.equal(boat.passengerCount, 1)
  assert.equal(boat.passengers[0], spy.id)
  assert.equal(p.disguise, disguise)
  assert.equal(p.commands[p.commandCursor], move)
  assert.equal(w.buildingOrders.records[move].references, 1)
  assert.notEqual(current(w, spy)?.model, 13)
  assert.equal(t.burn, undefined)
})

test('queued promotion rechecks a newly seated owner and releases only the no-longer-supported tree order', () => {
  // Controlled interleaving: prepare three real input packets on land, then board
  // through the real seat owner before completing the first order in the queue.
  const w = createWorld(22, 'scalable'),
    boat = w.vehicles.find(v => v.id === 95),
    t = w.trees.find(t => t.id === 50)
  const spy = addUnit(w, 'blue', 'spy', { x: 30, z: -30 })
  selectUnit(w, spy.id, false)
  for (const click of [{ x: 27, z: -29 }, t, { x: 31, z: -31 }])
    assert.ok(command(w, click, { ctrlKey: true }))
  const p = spy.native,
    [first, tree, last] = p.commands,
    rows = w.buildingOrders.records
  assert.deepEqual(
    [first, tree, last].map(id => rows[id].model),
    [3, 13, 3]
  )
  assert.ok(boardLiveVehicle(w, p, boat))
  const disguise = p.disguise
  stepLiveOrderQueue(w, spy, p, { 3: () => 1 })
  assert.deepEqual(
    [first, tree, last].map(id => rows[id].references),
    [0, 0, 1]
  )
  assert.equal(p.commands[p.commandCursor], last)
  assert.equal(p.commandStatus, 3)
  assert.equal(spy.native, p)
  assert.equal(w.objectCells.objects.get(p.id), p)
  assert.equal(p.disguise, disguise)
  assert.equal(p.vehicle, boat.id)
  assert.equal(boat.passengers[0], p.id)
  assert.equal(t.burn, undefined)
})

test('a seated current 13 cannot enter order configuration or alter the occupied boat', () => {
  // Supplied exceptional interleaving, not an ordinary player route.
  const w = createWorld(22, 'scalable'),
    boat = w.vehicles.find(v => v.id === 95),
    t = w.trees.find(t => t.id === 50)
  const spy = addUnit(w, 'blue', 'spy', { x: 30, z: -30 })
  click(w, spy, t, 13)
  const p = spy.native
  assert.ok(boardLiveVehicle(w, p, boat))
  const before = structuredClone({ speed: boat.speed, rng: w.randomState, person: p, boat })
  startLiveOrders(w, p, w)
  assert.deepEqual({ speed: boat.speed, rng: w.randomState, person: p, boat }, before)
})

test('ground-only routing: the same search enables boats for an ordinary Move but not for 13; failed tree routes do not pollute the shared cache', () => {
  for (const target of [50, 19]) {
    for (const treeOrder of [false, true]) {
      const w = createWorld(22, 'scalable'),
        s = addUnit(w, 'blue', 'spy', { x: 30, z: -30 }),
        t = w.trees.find(t => t.id === target)
      const before = w.motionRoutes.failedSearches.slice()
      click(w, s, treeOrder ? t : { x: t.x, z: t.z }, treeOrder ? 13 : 3)
      assert.equal(w.pathfinding.state.vehicles, treeOrder ? 0 : 1)
      if (treeOrder) assert.deepEqual(w.motionRoutes.failedSearches, before)
      if (target === 50) {
        assert.ok(s.native.motionGroup > 0)
        assert.ok(buildLiveRecoveryRoute(w, s, s.native, 0) > 0)
        assert.equal(w.pathfinding.state.vehicles, treeOrder ? 0 : 1)
      } else assert.ok(s.native.flags4 & 0x10000000)
    }
  }
})

test('exact mixed-route cache and stale intermediate/final boat legs cannot attach or board a grounded Spy', () => {
  for (const flag of [1, 2]) {
    const w = createWorld(22, 'scalable'),
      r = w.motionRoutes,
      t = w.trees.find(t => t.id === 50)
    const s = addUnit(w, 'blue', 'spy', { x: 30, z: -30 }),
      from = { x: 38, y: 22 },
      to = { x: 31, y: 13 }
    click(w, s, t, 13)
    const p = s.native,
      v = w.vehicles.find(v => v.id === 95),
      other = { motionGroup: 0, motionIndex: 0 }
    releasePersonRoute(r, p)
    // An independently owned record at exactly the requested endpoints, with
    // either a mixed intermediate leg (flag 1) or final boat target (flag 2).
    const id = 15,
      a = id * 109
    r.records[a + 2] = flag
    r.records[a + 4] = from.x
    r.records[a + 5] = from.y
    r.records[a + 8] = to.x
    r.records[a + 9] = to.y
    attachPersonRoute(r, other, id)
    assert.equal(reusablePersonRoute(r, p, from, to), id)
    assert.equal(reusablePersonRoute(r, p, from, to, true), 0)
    attachPersonRoute(r, p, id, true)
    assert.equal(reusablePersonRoute(r, p, from, to), id)
    assert.equal(reusablePersonRoute(r, p, from, to, true), 0)
    const before = [...v.passengers]
    stepLiveRoute(w, s)
    assert.equal(p.motionGroup, 0)
    assert.equal(other.motionGroup, id)
    assert.equal(motionRouteReferences(r, id), 1)
    assert.deepEqual(v.passengers, before)
    assert.equal(p.vehicle, 0)
  }
})
