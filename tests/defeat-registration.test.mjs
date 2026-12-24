import assert from 'node:assert/strict'
import test from 'node:test'
import { createGameStore } from '../app/game-store.ts'
import { placeBuilding } from '../app/live-command.ts'
import { stepLiveElectrocution, strikeLiveLightning } from '../app/live-people.ts'
import { objectsInCell } from '../app/object-cells.ts'
import { createWorld } from '../app/world-initialization.ts'
import { addUnit } from '../app/world-state.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'
import { tick } from '../app/world-turn.ts'

const victimId = 223
const site = { x: -24, z: -81 }

function advance(w, turn) {
  while (w.turn < turn) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
  assert.equal(w.status, 'playing')
}

test('grounded followers of models 2–6 leave together on the visit after state 3', () => {
  const w = createWorld()
  w.manaWorld.gameFlags = 32
  w.units = []
  w.buildings = []
  w.trees = []
  w.shrines = []
  w.terrain.fill(3)
  w.terrainVersion++
  addUnit(w, 'blue', 'shaman', { x: -12, z: -20 })
  addUnit(w, 'red', 'shaman', { x: 20, z: 20 })
  const people = ['brave', 'warrior', 'preacher', 'spy', 'firewarrior'].map((kind, i) =>
    addUnit(w, 'red', kind, { x: 10 * i - 20, z: 0 })
  )
  for (const u of people) strikeLiveLightning(w, nativePosition(w, u), 0)
  advance(w, 18)
  assert.equal(w.killCredits[0][1], 0)
  for (const [i, u] of people.entries()) {
    assert.equal(u.native.model, i + 2)
    assert.equal(u.native.state, 3)
    assert.equal(w.objectCells.objects.get(u.id), u.native)
    assert.ok(w.units.includes(u))
  }
  advance(w, 19)
  assert.equal(w.killCredits[0][1], people.length)
  for (const u of people) {
    assert.ok(!w.units.includes(u))
    assert.ok(!w.objectCells.objects.has(u.id))
  }
})

function struckBrave() {
  const store = createGameStore()
  store.startMission(13)
  const w = store.getWorld()
  advance(w, 29)
  const victim = w.units.find(u => u.id === victimId)
  strikeLiveLightning(w, nativePosition(w, victim), 0)
  advance(w, 46)
  assert.equal(victim.native.substate, 17)
  return { w, victim }
}

test('the last shock visit draws speed once and clears additional damage', () => {
  const { w, victim } = struckBrave()
  victim.hp = -10
  // Isolate this single person visit from all other random draws in the turn.
  w.randomState = 0x26f80001
  stepLiveElectrocution(w, victim)
  assert.equal(w.randomState, 0x4c030fc2)
  assert.equal(victim.native.life, 0)
  assert.equal(victim.hp, 0)
  assert.equal(victim.native.speed, 0)
  assert.equal(victim.native.timer, 0)
  assert.equal(victim.native.target, 0)
})

test('another strike can change the attacker while death stays locked in state 3', () => {
  const { w, victim } = struckBrave()
  advance(w, 47)
  assert.equal(victim.native.state, 3)
  assert.equal(victim.native.damageAttacker, 0)
  strikeLiveLightning(w, nativePosition(w, victim), 3)
  assert.equal(victim.native.state, 3)
  assert.equal(victim.native.damageAttacker, 3)
  advance(w, 48)
  assert.ok(!w.units.includes(victim))
  assert.equal(w.killCredits[0][2], 0)
  assert.equal(w.killCredits[3][2], 1)
  advance(w, 64)
  assert.equal(w.killCredits[3][2], 1)
})

// First state-44 visit, class-1 removal, first outcome with zero registered
// people. The original visits the outcome before people on the same turn.
// See scripts/check-native-defeat-registration.py for the original comparison.
for (const [first, removal, defeat] of [
  [29, 47, 48],
  [30, 48, 64],
  [31, 49, 64],
  [30, 48, null],
]) {
  const survivor = defeat === null
  test(`Mission 13: Lightning from visit ${first} with ${survivor ? 'a survivor' : 'one Yellow Brave'}`, async () => {
    let saved
    const io = {
      async write(key, value) {
        assert.equal(key, 'latest')
        saved = structuredClone(value)
        return true
      },
      read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    }
    const store = createGameStore(io)
    store.startMission(13)
    const w = store.getWorld()
    advance(w, 20)
    // Supply the remnant and the strike. No forced state transition,
    // removal, credit or objective flag on the victim.
    for (const u of w.units)
      if (u.team === 'yellow' && u.id !== victimId && !(survivor && u.id === 224)) u.hp = 0
    advance(w, first - 1)
    const victim = w.units.find(u => u.id === victimId)
    assert.equal(victim.kind, 'brave')
    assert.ok(victim.hp > 0)
    const bodies = world => world.effects.filter(f => f.corpse && f.unit?.team === 'yellow').length
    const initialBodies = bodies(w)
    strikeLiveLightning(w, nativePosition(w, victim), 0)
    assert.equal(victim.hp, 0)
    assert.equal(victim.native.state, 44)
    assert.equal(victim.native.substate, 0)

    function check(world) {
      const turn = world.turn
      const u = world.units.find(unit => unit.id === victimId)
      const removed = turn >= removal
      assert.equal(!!u, !removed, `registration at turn ${turn}`)
      assert.equal(world.objectCells.objects.has(victimId), !removed)
      if (u) {
        assert.equal(world.objectCells.objects.get(victimId), u.native)
        const cell = ((u.native.x >>> 8) & 254) | (u.native.y & 0xfe00)
        assert.ok([...objectsInCell(world.objectCells, cell)].includes(u.native))
        assert.equal(u.hp, 0)
        if (turn === removal - 1) {
          assert.equal(u.native.state, 3)
          assert.equal(u.native.previousState, 44)
          assert.equal(u.native.substate, 0)
          assert.equal(u.native.flags2 & 0x110000, 0x110000)
        } else {
          assert.equal(u.native.state, 44)
          assert.equal(u.native.substate, turn - first + 1)
        }
      }
      assert.equal(world.killCredits[0][2], Number(removed))
      assert.equal(bodies(world), initialBodies + Number(removed))
      const unlocked = !survivor && turn >= defeat
      assert.equal(
        world.manaTribes[2].defeatTimer,
        unlocked ? 1 + 16 * Math.floor((turn - defeat) / 16) : 0
      )
      assert.equal(world.outcome.defeatedCounts[0], Number(unlocked))
      assert.equal(world.unlockedBalloonHut, unlocked)
      assert.ok(world.units.some(unit => unit.team === 'green'))
    }

    const worlds = [w]
    for (const turn of [...new Set([32, removal - 2, removal - 1, removal, 48, 64, 80])].sort(
      (a, b) => a - b
    )) {
      for (const world of worlds) {
        advance(world, turn)
        check(world)
      }
      if (turn === removal - 2 || turn === removal - 1 || turn === removal) {
        assert.equal(await store.saveCheckpoint(false), true)
        const fresh = createGameStore(io)
        assert.equal(await fresh.restoreCheckpoint(), true)
        assert.equal(fresh.loadCheckpoint(), true)
        const loaded = fresh.getWorld()
        assert.equal(loaded.turn, turn)
        check(loaded)
        worlds.push(loaded)
      }
      if (turn === 48 || turn === 64)
        assert.equal(
          placeBuilding(structuredClone(w), 'balloonHut', site),
          !survivor && turn >= defeat
        )
    }
  })
}
