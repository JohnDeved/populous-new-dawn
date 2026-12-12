import test from 'node:test'
import assert from 'node:assert/strict'
import { command, tick, select } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { finishLevelStart } from './level-start-fixture.mjs'
import { currentPersonOrder } from '../app/person-orders.ts'
import { vaultShapePose } from '../app/vault-geometry.ts'
import { buildingFootprintCells, buildingShapeCells } from '../app/building-shapes.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'
import { liveBuildingModel } from '../app/live-building-shapes.ts'

function start(io) {
  const store = createGameStore(io)
  store.startMission(3)
  const world = finishLevelStart(store.getWorld())
  const vault = world.shrines.find(h => h.kind === 'vault' && h.reward === 'temple')
  assert.equal(vault.id, 92)
  return { store, world, vault }
}
const step = w => tick(w, 1 / 12)

test('Mission 3 keeps an untouched Vault, its nine blocking cells and the unearned reward', () => {
  const { world, vault } = start()
  const mask = buildingFootprintCells(vaultShapePose(vault))
  while (world.turn < 1661) step(world)
  assert.equal(world.unlockedTemple, false)
  assert.equal(vault.active, true)
  assert.equal(vault.uses, 0)
  assert.equal(vault.model, 154)
  assert.equal(vault.morph, null)
  assert.equal(vault.descent, undefined)
  assert.equal(mask.length, 9)
  assert.ok(
    mask.every(i => world.land.flags[i] & 512 && (world.land.buildingIds[i] & 1023) === vault.id)
  )
})

test('Mission 3 faces the Vault throughout prayer and stops on the first closing visit', async () => {
  let saved
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = structuredClone(value)
      return true
    },
  }
  const { store, world: w, vault } = start(io)
  const shaman = world => world.units.find(u => u.kind === 'shaman' && u.team === 'blue')
  const u = shaman(w)
  select(w, 'shaman')
  assert.equal(command(w, vault), true)
  const mask = buildingFootprintCells(vaultShapePose(vault))
  const transitions = []
  const walkSpeeds = []
  let prayer = 0,
    closing = 0,
    exitPosition,
    restored
  while (w.turn < 1140) {
    step(w)
    if (restored) step(restored)
    const p = u.native
    if (currentPersonOrder(w.buildingOrders, p)?.model !== 33) break
    if (p.commandPhase !== transitions.at(-1)?.[0]) transitions.push([p.commandPhase, w.turn])
    if (w.turn === 988 || w.turn === 1055) walkSpeeds.push(p.speed)
    if (mask.includes((p.y >>> 9) * 128 + (p.x >>> 9))) assert.equal(vault.model, 153)
    if (p.commandPhase === 2 || vault.morph?.to === 155) {
      const praying = p.commandPhase === 2
      assert.equal(p.speed, 0)
      assert.equal(p.object, praying ? 744 : 424)
      assert.deepEqual([p.heading, p.angle, p.turnAngle, p.flags2 & 128], [0, 0, 0, 128])
      assert.equal(u.heading, Math.PI)
      assert.equal(p.motionGroup, 0)
      assert.equal(w.pathfinding.people.has(u.id), false)
      if (praying) {
        if (++prayer === 18) {
          assert.equal(await store.saveCheckpoint(), true)
          const reader = createGameStore(io)
          assert.equal(await reader.restoreCheckpoint(), true)
          assert.equal(reader.loadCheckpoint(), true)
          restored = reader.getWorld()
        }
      } else {
        closing++
        exitPosition ??= [p.x, p.y]
        assert.deepEqual([p.x, p.y], exitPosition)
      }
    }
    if (restored) {
      const loaded = shaman(restored).native
      const pose = person => [person.commandPhase, person.angle, person.object, person.x, person.y]
      assert.deepEqual(pose(loaded), pose(p))
    }
  }
  assert.deepEqual(transitions, [
    [1, 74],
    [2, 536],
    [3, 932],
    [4, 972],
    [5, 988],
    [6, 1012],
    [7, 1036],
    [8, 1055],
    [9, 1095],
  ])
  assert.deepEqual(walkSpeeds, [68, 63])
  assert.equal(prayer, 396)
  assert.equal(closing, 40)
  assert.equal(w.unlockedTemple, true)
  assert.equal(currentPersonOrder(w.buildingOrders, u.native), undefined)
  assert.deepEqual(shaman(restored), u)
})

test('Mission 3 command 33 closes, marks the full shape, descends and releases only the spent building across Load', async () => {
  const { store, world: w, vault: v } = start()
  const mask = buildingFootprintCells(vaultShapePose(v)),
    shape = buildingShapeCells(vaultShapePose(v))
  assert.equal(shape.length, 25)
  const shaman = w.units.find(u => u.kind === 'shaman' && u.team === 'blue')
  select(w, 'shaman')
  assert.equal(command(w, v), true)
  assert.equal(currentPersonOrder(w.buildingOrders, shaman.native).model, 33)
  while (w.turn < 1300 && v.morph?.to !== 155) step(w)
  assert.equal(w.turn, 1056)
  const startTurn = w.turn
  assert.equal(nativePosition(w, v).h, 229)
  assert.equal(v.active, false)
  assert.equal(v.uses, 1)
  assert.equal(v.model, 152)
  assert.deepEqual(v.morph, { from: 153, to: 155, started: startTurn, duration: 40 })
  const cues = []
  let restored
  for (let i = 1; i <= 360; i++) {
    step(w)
    if (restored) {
      step(restored)
      assert.deepEqual(
        restored.shrines.find(s => s.id === v.id),
        v
      )
      assert.equal(restored.randomState, w.randomState)
      assert.equal(restored.unlockedTemple, w.unlockedTemple)
      assert.deepEqual(restored.land.buildingIds, w.land.buildingIds)
      assert.deepEqual(restored.land.flags, w.land.flags)
    }
    if (w.sounds.some(e => e.cue === 159 && e.turn === w.turn && e.x === v.x && e.z === v.z))
      cues.push(w.turn)
    if (i < 40) {
      assert.equal(v.model, 152)
      assert.equal(v.morph.to, 155)
    } else if (i < 276) {
      assert.equal(v.model, 155)
      assert.equal(v.morph, null)
      assert.deepEqual(v.descent, {
        height: 229 - 6 * Math.max(0, i - 104),
        wait: Math.max(0, 104 - i),
      })
    } else {
      assert.equal(v.model, 0)
      assert.equal(v.morph, null)
      assert.equal(v.descent, undefined)
    }
    if (i >= 40) assert.equal(w.unlockedTemple, true)
    assert.equal(v.uses, 1)
    assert.equal(v.active, false)
    assert.equal(w.buildingFootprints.has(v.id), i < 276)
    assert.equal(liveBuildingModel(w, v.id), i < 276 ? 18 : 0)
    for (const c of mask) {
      assert.equal(!!(w.land.flags[c] & 512), i < 276)
      assert.equal(w.land.buildingIds[c] & 1023, i < 276 ? v.id : 0)
    }
    for (const { index } of shape) assert.equal(!!(w.land.flags[index] & 0x100000), i >= 104)
    if ([24, 64, 126, 275, 276].includes(i)) {
      await store.saveCheckpoint()
      assert.equal(store.loadCheckpoint(), true)
      restored = store.getWorld()
      assert.equal(restored.turn, w.turn)
      assert.deepEqual(
        restored.shrines.find(s => s.id === v.id),
        v
      )
      assert.deepEqual(restored.land.buildingIds, w.land.buildingIds)
      assert.deepEqual(restored.land.flags, w.land.flags)
    }
  }
  assert.deepEqual(cues, [1184, 1216, 1248, 1280, 1312])
  store.restart()
  const fresh = store.getWorld()
  assert.equal(fresh.unlockedTemple, false)
  assert.equal(fresh.shrines.find(s => s.id === v.id).model, 154)
  assert.equal(fresh.buildingFootprints.has(v.id), true)
})

test('reopening validates spent Vault state without altering a rejected checkpoint', async () => {
  let saved,
    writes = 0
  const io = {
    read: async () => ({ checkpoint: structuredClone(saved), completed: [] }),
    write: async (_, value) => {
      saved = value
      writes++
      return true
    },
  }
  const store = createGameStore(io)
  store.startMission(3)
  const w = finishLevelStart(store.getWorld())
  const v = w.shrines.find(h => h.kind === 'vault')
  select(w, 'shaman')
  assert.equal(command(w, v), true)
  while (!v.descent && w.turn < 1300) step(w)
  assert.equal(w.turn, 1096)
  assert.equal(await store.saveCheckpoint(), true)
  const fresh = createGameStore(io)
  assert.equal(await fresh.restoreCheckpoint(), true)
  assert.equal(fresh.loadCheckpoint(), true)
  const loaded = fresh.getWorld()
  for (let n = 0; n < 240; n++) {
    step(loaded)
    step(w)
  }
  assert.deepEqual(loaded.shrines, w.shrines)
  assert.deepEqual(loaded.land.buildingIds, w.land.buildingIds)
  assert.equal(loaded.buildingFootprints.has(v.id), false)
  const row = saved.world.shrines.find(h => h.id === v.id)
  for (const bad of [
    undefined,
    null,
    { height: -800, wait: 0 },
    { height: 229, wait: -1 },
    { height: 229, wait: 65 },
    { height: 229.1, wait: 12 },
    { height: 229, wait: 0.5 },
  ]) {
    row.descent = bad
    const reader = createGameStore(io)
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.deepEqual(row.descent, bad)
    assert.equal(writes, 1)
  }
  // Earlier builds held the closing morph forever, even once the
  // registered building and its footprint should have been removed.
  delete row.descent
  row.model = 152
  row.morph = { from: 153, to: 155, started: 1056, duration: 40 }
  const old = createGameStore(io)
  assert.equal(await old.restoreCheckpoint(), false)
  assert.equal(old.getCheckpointReadStatus(), 'incompatible')
  assert.equal(old.loadCheckpoint(), false)
  assert.equal(writes, 1)
  assert.equal(row.model, 152)
  assert.equal(row.morph.started, 1056)
  const closing = { from: 153, to: 155, started: saved.world.turn - 1, duration: 40 }
  for (const invalid of [
    { duration: 0 },
    { duration: 41 },
    { from: 154 },
    { to: 153 },
    { started: closing.started + 0.5 },
    { started: closing.started + 2 ** 32 },
  ]) {
    row.morph = { ...closing, ...invalid }
    const reader = createGameStore(io)
    assert.equal(await reader.restoreCheckpoint(), false)
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.deepEqual(row.morph, { ...closing, ...invalid })
    assert.equal(writes, 1)
  }
  row.morph = closing
  assert.equal(await createGameStore(io).restoreCheckpoint(), true)
})
