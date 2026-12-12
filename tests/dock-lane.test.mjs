import assert from 'node:assert/strict'
import test from 'node:test'
import { ensureBuildingDamage } from '../app/building-damage.ts'
import { createNativeTerrain } from '../app/native-terrain.ts'
import { requestDockLane, stepBuildingGroundResponse } from '../app/building-runtime.ts'
import { buildingOutsidePoint, buildingPosition, buildingPose } from '../app/building-shapes.ts'
import { stepDockLane, dockLaneClear } from '../app/building-terrain.ts'
import { createGameStore } from '../app/game-store.ts'
import { rightClickSpellCharging } from '../app/spell-charging.ts'
import { SPELLS } from '../app/world-rules.ts'
import { cast, placeBuilding, rotateBuildingPlan, tick } from '../app/model.ts'

const step = w => tick(w, 1 / 12)
const dock = w => w.buildings.find(b => b.id === 1023)
const heights = w => [901, 773, 902, 774, 775].map(i => w.land.heights[i])
const clear = w => dockLaneClear(w.land.heights, buildingPose(dock(w)))

function eastSite(io) {
  const store = createGameStore(io)
  store.startMission(20)
  const w = store.getWorld()
  w.mode = 'boatHouse'
  assert.ok(rotateBuildingPlan(w))
  assert.ok(placeBuilding(w, 'boatHouse', { x: -1, z: -25 }))
  return store
}

function eastShore(io) {
  const store = eastSite(io)
  const w = store.getWorld()
  while (w.turn < 456) step(w)
  assert.equal(dock(w).progress, 1)
  assert.deepEqual(heights(w), [1, 135, 23, 73, 11])
  assert.equal(clear(w), false)
  return store
}

test('Mission 20 east Boat House clears the five measured lane vertices and resumes mid-sweep', async () => {
  let disk
  const store = eastShore({
    write: async (_, value) => {
      disk = structuredClone(value)
      return true
    },
  })
  const w = store.getWorld()
  for (let i = 0; i < 5; i++) {
    step(w)
    assert.deepEqual(heights(w), [1, 135, 23, 73, 11])
  }
  step(w)
  assert.deepEqual(heights(w), [0, 127, 23, 73, 11])
  step(w)
  assert.deepEqual(heights(w), [0, 119, 7, 65, 11])
  assert.ok(await store.saveCheckpoint())
  const reader = createGameStore({
    read: async () => ({ checkpoint: disk, completed: [], incompatible: false }),
  })
  assert.ok(await reader.restoreCheckpoint())
  assert.ok(reader.loadCheckpoint())
  const resumed = reader.getWorld()
  assert.equal(resumed.turn, 463)
  while (w.turn < 490) {
    step(w)
    step(resumed)
    assert.deepEqual(heights(resumed), heights(w))
    assert.equal(clear(resumed), clear(w))
    assert.equal(clear(w), w.turn >= 478)
    if (w.turn === 464) assert.deepEqual(heights(w), [0, 111, 0, 57, 3])
    if (w.turn === 477) assert.deepEqual(heights(w), [0, 7, 0, 0, 0])
    if (w.turn >= 478) assert.deepEqual(heights(w), [0, 0, 0, 0, 0])
  }
  assert.equal(dock(w).dockLaneStart, null)
  assert.equal(dock(resumed).dockLaneStart, null)
  assert.deepEqual(
    w.sounds.filter(s => s.cue === 215).map(s => s.turn),
    [456]
  )
  reader.restart()
  assert.equal(dock(reader.getWorld()), undefined)
})

test('missing or malformed dock clocks never replace the active game or write back', async () => {
  let saved
  const store = eastShore({
    write: async (_, v) => {
      saved = structuredClone(v)
      return true
    },
  })
  assert.ok(await store.saveCheckpoint())
  assert.equal(dock(saved.world).dockLaneStart, 456)
  for (const start of [undefined, -1, 456.5, 457, '456', 2 ** 32]) {
    const disk = structuredClone(saved)
    if (start === undefined) delete dock(disk.world).dockLaneStart
    else dock(disk.world).dockLaneStart = start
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
    assert.equal(writes, 0)
    assert.deepEqual(disk, before)
  }
})

test('all four dock orientations revisit the center and clear the native cliff override', () => {
  for (const [direction, rock] of [8640, 8259, 16000, 125].entries()) {
    const land = createNativeTerrain(new Int16Array(16384))
    const anchor = direction < 2 ? 32768 : 0
    const pose = { object: 83, angle: direction * 512, anchorX: anchor, anchorY: anchor }
    land.heights[rock] = 128
    land.flags[rock] = 0x4000000
    land.cliffs[rock] = 17
    const heights = [],
      changes = [],
      finish = []
    for (let visit = 1; visit <= 12; visit++) {
      const done = stepDockLane(
        land,
        pose,
        42,
        visit,
        i => changes.push(i),
        ids => finish.push(ids)
      )
      heights.push(land.heights[rock])
      if (done) break
    }
    assert.deepEqual(heights, [...Array(direction ? 6 : 5).fill(128), 104, 80, 56, 32, 8, 0])
    assert.deepEqual(changes, Array(16).fill(rock))
    assert.deepEqual(finish, [[]])
    assert.equal(land.flags[rock] & 0x4000000, 0)
    assert.equal(land.cliffs[rock], 0)
    assert.ok(land.landFlags & 128)
  }
})

test('terrain response suppresses a duplicate dock request and retires a lost footprint', () => {
  const w = eastShore().getWorld()
  const b = dock(w)
  step(w)
  requestDockLane(w, b)
  assert.equal(b.dockLaneStart, 456)
  const position = buildingPosition(buildingPose(b))
  w.land.buildingIds[(position.y >>> 9) * 128 + (position.x >>> 9)] = 0
  stepBuildingGroundResponse(w, b)
  assert.equal(b.dockLaneStart, null)
  assert.deepEqual(heights(w), [1, 135, 23, 73, 11])
})

test('nearby building suppresses height notifications and receives a single final inspection', () => {
  const land = createNativeTerrain(new Int16Array(16384))
  const pose = { object: 83, angle: 0, anchorX: 32768, anchorY: 32768 }
  land.heights[8640] = 128
  land.buildingIds[66 * 128 + 61] = 43
  const finish = []
  for (let visit = 1; visit <= 11; visit++)
    assert.equal(
      stepDockLane(
        land,
        pose,
        42,
        visit,
        () => assert.fail('unexpected height notification'),
        ids => finish.push(ids)
      ),
      visit === 11
    )
  assert.deepEqual(finish, [[43]])
  assert.equal(land.heights[8640], 0)
})

test('a final repair delivery starts clearance only if the Boat House re-enters state 2', () => {
  for (const collapsing of [false, true]) {
    const w = eastSite().getWorld()
    while (w.turn < 455) step(w)
    const b = dock(w)
    assert.equal(b.progress, 0.8)
    // Supply the damage record immediately before the authored final delivery.
    const state = ensureBuildingDamage(b)
    if (collapsing) state.flags2 |= 0x100000
    assert.equal(state.plan.remaining, 400)
    const built = w.stats.built
    step(w)
    assert.equal(state.plan.remaining, 500)
    assert.equal(state.state, collapsing ? 1 : 2)
    assert.equal(b.dockLaneStart, collapsing ? null : 456)
    assert.equal(w.stats.built, built)
    assert.equal(
      w.sounds.some(sound => sound.cue === 215),
      false
    )
    while (w.turn < 478) step(w)
    assert.equal(clear(w), !collapsing)
  }
})

test('the first foreign footprint checks the neighbor door only after the final refresh', () => {
  for (const category of [0, 1]) {
    const w = eastShore().getWorld()
    const b = dock(w),
      neighbor = w.buildings.find(o => o.id === 324)
    assert.equal(neighbor.kind, 'boatHouse')
    assert.ok(dockLaneClear(w.land.heights, buildingPose(neighbor)))
    requestDockLane(w, neighbor)
    assert.equal(neighbor.dockLaneStart, null)
    // Supply a side contact and two outside categories. Visit only the dock
    // so unrelated building updates cannot consume the damage before inspection.
    w.land.buildingIds[5 * 128 + 5] = neighbor.id
    const door = buildingOutsidePoint(buildingPose(neighbor))
    w.land.categories[(door.y >>> 9) * 128 + (door.x >>> 9)] = category
    for (let i = 1; i <= 22; i++) {
      assert.equal(neighbor.damageState, null)
      w.turn++
      stepBuildingGroundResponse(w, b)
    }
    assert.equal(clear(w), true)
    if (category === 0) assert.equal(neighbor.damageState, null)
    else {
      assert.equal(neighbor.damageState.buildingFlags & 64, 64)
      assert.equal(neighbor.damageState.damage, 1872)
    }
  }
})

test('Mission 20 Boat House keeps the plan height and survives clearance after Convert Wild', () => {
  const store = createGameStore()
  store.startMission(20)
  const w = store.getWorld()
  w.mode = 'boatHouse'
  assert.ok(placeBuilding(w, 'boatHouse', { x: -18, z: -38 }))
  const b = dock(w)
  const foundation = b.preparation.height
  assert.equal(foundation, 1)
  step(w)
  assert.ok(
    rightClickSpellCharging(
      w,
      SPELLS.find(s => s.id === 'convertWild'),
      { ctrlKey: true, shiftKey: false }
    )
  )
  while (w.turn < 400) step(w)
  assert.equal(b.progress, 0)
  assert.ok(cast(w, 'convertWild', { x: -17, z: -41 }))
  while (w.turn < 752) step(w)
  assert.equal(b.progress, 1)
  const completed = w.turn
  for (let visit = 0; visit <= 200; visit++) {
    assert.ok(w.buildings.includes(b), 'missing Boat House at turn ' + w.turn)
    assert.equal(b.progress, 1)
    assert.equal(clear(w), visit >= 6)
    assert.deepEqual([w.land.heights[2301], w.land.heights[2302]], visit >= 6 ? [0, 0] : [1, 2])
    if (visit < 200) step(w)
  }
  assert.equal(w.turn, completed + 200)
  assert.equal(b.foundation * 45, foundation)
})
