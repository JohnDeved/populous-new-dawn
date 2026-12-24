import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { createLivePerson, registerLivePerson } from '../app/live-people.ts'
import { boardLiveVehicle } from '../app/live-vehicles.ts'
import { addUnit, beginCast, browserPosition, command, createWorld, tick } from '../app/model.ts'
import { stepOutcome } from '../app/tribe-turns.ts'
import { retainFixtureUnits } from './level-start-fixture.mjs'

function advance(w, turn) {
  for (let i = w.turn; i < turn; i++) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
}

function suppliedGhost(w, team, kind, point) {
  const unit = addUnit(w, team, kind, point)
  unit.ghost = true
  unit.native = createLivePerson(w, unit)
  registerLivePerson(w, unit.native)
  return unit
}

function checkRemoved(w, ids) {
  for (const id of ids) {
    assert.ok(!w.units.some(unit => unit.id === id), `retired person ${id} still in roster`)
    assert.ok(!w.objectCells.objects.has(id))
    assert.ok(!w.pathfinding.people.has(id))
    assert.ok(!w.selected.includes(id))
  }
}

for (const keepShaman of [false, true]) {
  const roster = keepShaman ? 'ghosts and Shaman' : 'ghosts alone'
  test(`Mission 13 Yellow ${roster} through the defeat turn and two Loads`, async () => {
    let saved
    const io = {
      write: async (_, value) => {
        saved = structuredClone(value)
        return true
      },
      read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    }
    async function reload(store) {
      assert.ok(await store.saveCheckpoint(false))
      const next = createGameStore(io)
      assert.ok(await next.restoreCheckpoint())
      assert.ok(next.loadCheckpoint())
      return next
    }

    const store = createGameStore(io)
    store.startMission(13)
    const w = store.getWorld()
    advance(w, 4)
    // Supply spell stock, target and final roster. Run actual casting and object turns.
    const yellow = w.units.filter(u => u.team === 'yellow')
    const shaman = yellow.find(u => u.kind === 'shaman')
    w.manaWorld.loadFlags |= 0x200
    w.manaWorld.spells[2].stocks[9] = 1
    beginCast(w, shaman, 'ghostArmy', { x: shaman.x + 4, z: shaman.z })
    advance(w, 16)
    w.manaWorld.loadFlags &= ~0x200
    const ghosts = w.units.filter(u => u.team === 'yellow' && u.ghost)
    assert.equal(ghosts.length, 6)
    const ids = ghosts.map(u => u.id)
    advance(w, 20)
    for (const unit of yellow) if (!keepShaman || unit !== shaman) unit.hp = 0
    advance(w, 31)
    const kills = structuredClone(w.killCredits)
    const resumed = await reload(store)
    const verify = (world, turn) => {
      assert.equal(world.turn, turn)
      const defeated = turn >= 32 && !keepShaman
      assert.equal(world.manaTribes[2].defeatTimer, defeated ? turn - 31 : 0)
      assert.equal(world.outcome.defeatedCounts[0], Number(defeated))
      assert.equal(world.unlockedBalloonHut, defeated)
      assert.deepEqual(world.killCredits, kills)
      assert.equal(world.status, 'playing')
      if (defeated) checkRemoved(world, ids)
      else
        for (const id of ids) {
          const ghost = world.units.find(u => u.id === id)
          assert.ok(ghost?.hp > 0 && ghost.native.flags4 & 0x800)
          assert.equal(world.objectCells.objects.get(id), ghost.native)
        }
    }
    for (const world of [w, resumed.getWorld()]) {
      verify(world, 31)
      advance(world, 32)
      verify(world, 32)
      advance(world, 48)
      verify(world, 48)
    }
    verify((await reload(resumed)).getWorld(), 48)
  })
}

test('defeat immediately releases only the losing ghosts and their orders', () => {
  const w = createWorld(13)
  advance(w, 31)
  retainFixtureUnits(w, u => u.team !== 'yellow')
  const blue = w.units.find(u => u.kind === 'shaman' && u.team === 'blue')
  const survivor = suppliedGhost(w, 'blue', 'warrior', blue)
  const ordered = suppliedGhost(w, 'yellow', 'warrior', blue)
  const nativeOnly = suppliedGhost(w, 'yellow', 'brave', blue)
  nativeOnly.ghost = false
  const fallback = addUnit(w, 'yellow', 'brave', blue)
  fallback.ghost = true
  assert.ok(!fallback.native)
  // Supply selections directly to exercise both tribes' order owners.
  w.selected = [survivor.id]
  assert.ok(command(w, { x: blue.x - 4, z: blue.z }))
  const orders = [...survivor.native.commands]
  assert.ok(orders.some(Boolean))
  const before = w.buildingOrders.active
  w.selected = [ordered.id]
  assert.ok(command(w, { x: blue.x + 5, z: blue.z }))
  const owner = ordered.native
  assert.ok(owner.commands.some(Boolean))
  assert.ok(w.buildingOrders.active > before)
  w.selected = [ordered.id, survivor.id]
  w.turn = 32
  stepOutcome(w)
  checkRemoved(w, [ordered.id, nativeOnly.id, fallback.id])
  assert.deepEqual(w.selected, [survivor.id])
  assert.deepEqual(survivor.native.commands, orders)
  assert.equal(w.objectCells.objects.get(survivor.id), survivor.native)
  assert.ok(w.units.includes(survivor))
  assert.ok(!owner.commands.some(Boolean))
  assert.equal(w.buildingOrders.active, before)
})

test('the defeated passenger leaves the Mission 22 Balloon on the same turn', () => {
  const w = createWorld(22)
  advance(w, 31)
  retainFixtureUnits(w, u => u.team !== 'yellow')
  const balloon = w.vehicles.find(v => v.model === 3 && v.team === 'yellow')
  const ghost = suppliedGhost(w, 'yellow', 'warrior', browserPosition(balloon))
  w.pathfinding.people.set(ghost.id, ghost.native)
  assert.ok(boardLiveVehicle(w, ghost.native, balloon))
  assert.equal(balloon.passengers[0], ghost.id)
  advance(w, 32)
  assert.equal(w.manaTribes[2].defeatTimer, 1)
  checkRemoved(w, [ghost.id])
  assert.ok(w.vehicles.includes(balloon))
  assert.equal(balloon.passengerCount, 0)
  assert.ok(!balloon.passengers.includes(ghost.id))
})

test('multiplayer defeat keeps the winning ghosts in the celebration', () => {
  const w = createWorld(13)
  advance(w, 31)
  retainFixtureUnits(w, u => u.team === 'blue')
  const blue = w.units.find(u => u.kind === 'shaman')
  const winner = suppliedGhost(w, 'blue', 'brave', blue)
  const loser = suppliedGhost(w, 'yellow', 'warrior', blue)
  w.land.landFlags |= 8
  w.turn = 32
  stepOutcome(w)
  checkRemoved(w, [loser.id])
  assert.ok(w.units.includes(winner))
  assert.equal(winner.native.state, 41)
  assert.equal(blue.native.state, 41)
  assert.ok(w.land.landFlags & 0x2000000)
  assert.equal(w.outcome.defeatedCounts[0], 0)
  assert.equal(w.unlockedBalloonHut, false)
})

test('forced player loss damages the full roster before removing flagged people', () => {
  const w = createWorld(13)
  advance(w, 31)
  const blue = w.units.find(u => u.team === 'blue' && u.kind === 'shaman')
  const ghost = suppliedGhost(w, 'blue', 'warrior', blue)
  const unflagged = suppliedGhost(w, 'blue', 'brave', blue)
  unflagged.native.flags4 &= ~0x800
  w.castingTribes[0].flags |= 0x20000
  w.turn = 32
  stepOutcome(w)
  assert.ok(w.land.landFlags & 0x4000000)
  assert.equal(blue.hp, 0)
  assert.equal(ghost.hp, 0)
  assert.equal(unflagged.hp, 0)
  checkRemoved(w, [ghost.id])
  assert.ok(w.units.includes(unflagged))
  assert.ok(w.units.includes(blue))
})
