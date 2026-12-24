import assert from 'node:assert/strict'
import test from 'node:test'
import { placementError } from '../app/construction-runtime.ts'
import { createGameStore } from '../app/game-store.ts'
import { createLivePerson } from '../app/live-people.ts'
import { addUnit } from '../app/model.ts'
import { placeBuilding } from '../app/live-command.ts'
import { tick } from '../app/world-turn.ts'

const site = { x: -24, z: -81 }

function advance(w, turn) {
  while (w.turn < turn) tick(w, 1 / 12)
  assert.equal(w.turn, turn)
}

function tryPlacement(w, unlocked) {
  assert.equal(w.status, 'playing')
  assert.equal(placementError(w, 'balloonHut', site), null)
  const count = w.buildings.length
  assert.equal(placeBuilding(w, 'balloonHut', site), unlocked, w.message)
  assert.equal(w.buildings.length, count + Number(unlocked))
  if (!unlocked) assert.equal(w.message, 'Your shaman must discover the Balloon Hut at the vault.')
}

for (const arm of ['defeated', 'ghost only', 'shaman only', 'untouched', 'multiplayer flag']) {
  test(`Mission 13 Balloon Hut objective with Yellow ${arm}, including checkpoint continuation`, async () => {
    let saved
    const io = {
      read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
      write: async (key, value) => {
        assert.equal(key, 'latest')
        saved = structuredClone(value)
        return true
      },
    }
    const restore = async () => {
      const fresh = createGameStore(io)
      assert.equal(await fresh.restoreCheckpoint(), true)
      assert.equal(fresh.loadCheckpoint(), true)
      return fresh
    }
    const original = createGameStore(io)
    original.startMission(13)
    const w = original.getWorld()
    const unlocked = arm === 'defeated' || arm === 'ghost only'
    advance(w, 20)
    const yellow = w.units.filter(unit => unit.team === 'yellow')
    assert.deepEqual(yellow.map(unit => unit.id).sort((a, b) => a - b), [222, 223, 224, 225, 226, 227, 228])
    const shaman = yellow.find(unit => unit.kind === 'shaman')
    assert.ok(shaman)
    if (arm !== 'untouched')
      for (const unit of yellow) if (arm !== 'shaman only' || unit !== shaman) unit.hp = 0
    let ghostId
    if (arm === 'ghost only') {
      const ghost = addUnit(w, 'yellow', 'brave', { x: shaman.x, z: shaman.z })
      ghost.ghost = true
      ghost.native = createLivePerson(w, ghost)
      ghostId = ghost.id
    }
    if (arm === 'multiplayer flag') w.land.landFlags |= 8

    advance(w, 31)
    assert.equal(w.unlockedBalloonHut, false)
    assert.equal(w.manaTribes[2].defeatTimer, 0)
    assert.equal(await original.saveCheckpoint(false), true)
    const resumed = await restore()
    assert.equal(resumed.getWorld().turn, 31)
    assert.equal(resumed.getWorld().unlockedBalloonHut, false)
    for (const world of [w, resumed.getWorld()]) {
      const credits = world.outcome.defeatedCounts[0]
      const redTimer = world.manaTribes[1].defeatTimer
      assert.ok(redTimer > 0, 'Red must already have been evaluated')
      if (arm === 'ghost only') {
        const survivors = world.units.filter(unit => unit.team === 'yellow' && unit.hp > 0)
        assert.deepEqual(survivors.map(unit => unit.id), [ghostId])
        assert.ok(survivors[0].native.flags4 & 0x800)
      }
      advance(world, 32)
      assert.ok(world.units.some(unit => unit.team === 'green'))
      if (arm !== 'multiplayer flag') {
        assert.equal(world.manaTribes[1].defeatTimer, redTimer)
        assert.equal(world.manaTribes[2].defeatTimer, unlocked ? 1 : 0)
        assert.equal(world.outcome.defeatedCounts[0], credits + Number(unlocked))
      }
      assert.equal(world.unlockedBalloonHut, unlocked)
      advance(world, 48)
      if (arm !== 'multiplayer flag') {
        assert.equal(world.manaTribes[2].defeatTimer, unlocked ? 17 : 0)
        assert.equal(world.outcome.defeatedCounts[0], credits + Number(unlocked))
      }
      tryPlacement(world, unlocked)
      assert.equal(world.unlockedBalloonHut, unlocked)
    }
    assert.equal(await resumed.saveCheckpoint(false), true)
    const reloaded = (await restore()).getWorld()
    assert.equal(reloaded.turn, 48)
    assert.equal(reloaded.unlockedBalloonHut, unlocked)
    assert.equal(reloaded.buildings.some(b => b.team === 'blue' && b.kind === 'balloonHut'), unlocked)
  })
}
