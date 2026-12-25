import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceGame } from '../app/game-clock.ts'
import { createGameStore } from '../app/game-store.ts'
import * as model from '../app/model.ts'
import { selectionBuilding } from '../app/selection-runtime.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'
import { playOrders, rescueOrders } from '../scripts/local-render/mission15-follower-rescue.mjs'

const target = { x: 105, z: -31 }
const shaman = w => w.units.find(unit => unit.id === 161)
const game = world => ({
  world,
  gameClock: { animationFrame: 0, animationTime: 0 },
  advanceGame,
  model,
})

function captive(w) {
  const player = shaman(w)
  const prison = w.buildings.find(b => b.id === 160)
  assert.deepEqual([player.inside, player.hp, prison.kind, prison.hp], [160, 100, 'prison', 260])
  assert.equal(selectionBuilding(w, nativePosition(w, player))?.model, 19)
  assert.equal(w.manaWorld.gameFlags & 32, 0)
  assert.deepEqual([w.shots.blast, w.shots.volcano ?? 0, w.stats.cast], [4, 0, 0])
  return prison
}

async function rescue(scene) {
  const w = scene.world
  const player = shaman(w)
  const prison = captive(w)
  assert.equal(w.turn, 4399)
  assert.equal(prison.damageState.damage, 21964)
  assert.equal(model.cast(w, 'blast', target), false)
  assert.equal(player.inside, 160)
  await playOrders({ orders: [], end: 4400 }, scene)
  assert.equal(w.campaignTimer, 1000)
  assert.equal(w.buildings.includes(prison), false)
  assert.equal(prison.hp, 0)
  assert.equal(shaman(w), player)
  assert.deepEqual([player.hp, player.inside, player.x, player.z], [100, null, 109, -27])
  assert.equal(selectionBuilding(w, nativePosition(w, player))?.model ?? 0, 0)
  assert.equal(w.shots.blast, 4)
  assert.equal(model.cast(w, 'blast', target), true)
  assert.deepEqual([w.shots.blast, w.stats.cast, player.casting.spell], [3, 1, 'blast'])
  assert.deepEqual(player.casting.point, target)
  await playOrders({ orders: [], end: 4415 }, scene)
  assert.equal(w.campaignTimer, null)
}

test('Mission 15 followers free the same Shaman for Blast, live and after loading the final captive turn', async () => {
  let saved
  const store = createGameStore({
    write: async (_, value) => {
      saved = value
      return true
    },
  })
  async function load() {
    const reader = createGameStore({
      read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    })
    assert.ok(await reader.restoreCheckpoint())
    assert.ok(reader.loadCheckpoint())
    reader.resumeLoadedCheckpoint()
    return game(reader.getWorld())
  }
  store.startMission(15)
  const scene = game(store.getWorld())
  const w = scene.world
  assert.equal(w.capacityPolicy.mode, 'scalable')
  captive(w)
  const orders = rescueOrders(true)
  const departure = await playOrders({ orders: orders.filter(([t]) => t < 2790), end: 2790 }, scene)
  assert.equal(departure.length, 36)
  assert.deepEqual(
    departure.filter(o => o.target.x === -125).flatMap(o => o.boats),
    [
      [1098, [1154, 1155, 1156, 1157, 1158]],
      [1183, [1167, 1168, 1169, 1170, 1171]],
      [1272, [1251, 1252, 1253, 1254, 1255]],
    ]
  )
  captive(w)
  assert.ok(await store.saveCheckpoint(false))
  const held = await load()
  assert.equal(held.world.turn, 2790)
  // Keep the landing order. Firewarriors can still fire on their own.
  const remaining = rescueOrders(false).filter(([t]) => t >= 2790)
  assert.deepEqual(
    remaining.map(([t]) => t),
    [2800]
  )
  await playOrders({ orders: remaining, end: 5400 }, held)
  assert.equal(held.world.campaignTimer, 0)
  assert.ok(captive(held.world).damageState.damage > 0)
  assert.equal(model.cast(held.world, 'blast', target), false)
  captive(held.world)

  const attack = await playOrders({ orders: orders.filter(([t]) => t >= 2790), end: 4399 }, scene)
  assert.deepEqual(
    attack.filter(o => o.target.id === 160).map(o => o.turn),
    [2790, 2834]
  )
  assert.ok(await store.saveCheckpoint(false))
  await rescue(scene)
  await rescue(await load())
})
