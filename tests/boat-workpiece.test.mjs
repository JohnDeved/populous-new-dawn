import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameStore } from '../app/game-store.ts'
import { command, tick, selectUnit, cancelInteraction } from '../app/model.ts'
import { stepBoatWorkpiece } from '../app/live-boat-workshop.ts'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { makePlanScene } from './support/plan-scene.mjs'

async function workshop(ids, io) {
  await loadSceneFixture()
  const { skipIntroduction } = await import('../app/scene-camera-runtime.ts')
  const store = createGameStore(io)
  store.startMission(15)
  const w = store.getWorld(),
    house = w.buildings.find(b => b.id === 120)
  while (w.turn < 82) {
    tick(w, 1 / 12)
    if (w.flyby.flags & 1 && w.flyby.warmup > 0)
      skipIntroduction({ world: w, flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 }, onChange() {} })
  }
  for (const id of ids) {
    cancelInteraction(w)
    selectUnit(w, id)
    assert.ok(command(w, { ...house, id: house.id }))
  }
  return { store, w, house }
}

test('Mission 15 builds a neutral boat in four stages, keeps its visit phase on Load and releases it on launch', async () => {
  let saved
  const { store, w, house } = await workshop([71, 76], {
    write: async (_key, value) => {
      saved = structuredClone(value)
      return true
    },
  })
  const { scene, render, close } = await makePlanScene(w)
  const model = () => scene.buildingMeshes.get(120).userData.boatWorkpiece
  let previous, restored
  const changes = [],
    disposed = []
  try {
    while (w.turn < 609) {
      tick(w, 1 / 12)
      if (restored) {
        tick(restored, 1 / 12)
        assert.deepEqual(
          restored.buildings.find(b => b.id === 120).boatWorkpiece,
          house.boatWorkpiece
        )
      }
      const piece = house.boatWorkpiece
      if (w.turn === 258) {
        assert.equal(house.boatTimber, 100)
        assert.equal(piece, null)
        assert.equal(w.nextId, 1101)
      }
      if (w.turn === 259) {
        assert.equal(w.nextId, 1101)
        assert.equal(w.boatWorkpieceSeed, 4)
      }
      if (w.turn === 375) {
        assert.deepEqual(piece, { counter: 119, stage: 1 })
        assert.equal(house.boatTimber, 200)
        assert.ok(await store.saveCheckpoint())
        const reader = createGameStore({
          read: async () => ({
            checkpoint: structuredClone(saved),
            completed: [],
            incompatible: false,
          }),
        })
        assert.ok(await reader.restoreCheckpoint())
        assert.ok(reader.loadCheckpoint())
        restored = reader.getWorld()
        assert.deepEqual(restored, w)
      }
      if (w.turn < 609) assert.equal(w.vehicles.length, 0)
      if (piece?.stage === previous?.userData.stage) continue
      render()
      if (previous) assert.equal(previous.parent, null)
      const group = model()
      previous = group
      if (!piece) {
        assert.equal(group, undefined)
        continue
      }
      const mesh = group.children[0]
      changes.push([
        w.turn,
        piece.counter,
        piece.stage,
        mesh.geometry.attributes.position.count / 3,
      ])
      assert.equal(mesh.userData.nativeModel, 143)
      assert.equal(mesh.userData.stage, piece.stage)
      assert.equal(group.userData.nativeHeading, 0)
      assert.deepEqual(group.position.toArray(), [-57, 70 / 128, -31])
      assert.equal(group.parent, scene.objects)
      for (const field of ['building', 'point', 'vehicle', 'shrine'])
        assert.equal(group.userData[field], undefined)
      mesh.geometry.addEventListener('dispose', () => disposed.push(mesh.userData.stage))
      render()
      assert.equal(model(), group)
    }
    assert.deepEqual(changes, [
      [259, 3, 0, 24],
      [264, 8, 1, 34],
      [376, 120, 2, 50],
      [496, 240, 3, 56],
    ])
    assert.deepEqual(disposed, [0, 1, 2, 3])
    assert.equal(house.boatWorkpiece, null)
    assert.equal(house.boatTimber, 0)
    assert.deepEqual(w.vehicles[0].passengers, [71])
    assert.equal(w.units.find(u => u.id === 76).inside, 120)
    assert.deepEqual(restored, w)
    store.restart()
    assert.equal(store.getWorld().buildings.find(b => b.id === 120).boatWorkpiece, null)
    assert.equal(store.getWorld().boatWorkpieceSeed, undefined)
  } finally {
    close()
  }
})

test('one Brave can fund and launch without a workpiece', async () => {
  const { w, house } = await workshop([76])
  while (w.turn < 1033) {
    tick(w, 1 / 12)
    assert.equal(house.boatWorkpiece, null)
  }
  assert.equal(w.boatWorkpieceSeed, undefined)
  assert.deepEqual(w.vehicles[0].passengers, [76])
})

test('reject malformed saves without writes and keep the boat until the empty dock disappears', async () => {
  let saved
  const { store, w, house } = await workshop([71, 76], {
    write: async (_key, value) => {
      saved = structuredClone(value)
      return true
    },
  })
  while (w.turn < 264) tick(w, 1 / 12)
  assert.ok(await store.saveCheckpoint())
  for (const damage of [
    b => delete b.boatWorkpiece,
    b => (b.boatWorkpiece.counter = 256),
    b => (b.boatWorkpiece.stage = 1.5),
    b => (b.boatWorkpiece.stage = 2),
    b => (b.boatTimber = 0),
    (_, world) => delete world.boatWorkpieceSeed,
    (_, world) => (world.boatWorkpieceSeed = -1),
    (_, world) => (world.buildings.find(b => b.kind === 'hut').boatWorkpiece = null),
  ]) {
    const disk = structuredClone(saved)
    damage(
      disk.world.buildings.find(b => b.id === 120),
      disk.world
    )
    const snapshot = structuredClone(disk)
    let writes = 0
    const reader = createGameStore({
      read: async () => ({ checkpoint: disk, completed: [], incompatible: false }),
      write: async () => {
        writes++
        return true
      },
    })
    const active = reader.getWorld()
    assert.equal(await reader.restoreCheckpoint(), false, String(damage))
    assert.equal(reader.getCheckpointReadStatus(), 'incompatible')
    assert.equal(reader.loadCheckpoint(), false)
    assert.equal(reader.getWorld(), active)
    assert.equal(writes, 0)
    assert.deepEqual(disk, snapshot)
  }
  for (const id of [71, 76]) {
    cancelInteraction(w)
    selectUnit(w, id)
    assert.ok(command(w, { x: -35, z: -25 }))
  }
  tick(w, 1 / 12)
  assert.equal(house.admission.inside, 0)
  assert.deepEqual(house.boatWorkpiece, { counter: 9, stage: 1 })
  // Controlled footprint loss and building removal after real allocation.
  const { scene, render, close } = await makePlanScene(w)
  try {
    render()
    const group = scene.buildingMeshes.get(120).userData.boatWorkpiece
    w.land.flags[1511] &= ~512
    for (let i = 0; i < 6; i++) stepBoatWorkpiece(w, house)
    assert.equal(house.boatWorkpiece.counter, 15)
    stepBoatWorkpiece(w, house)
    assert.equal(house.boatWorkpiece, null)
    w.buildings.splice(w.buildings.indexOf(house), 1)
    render()
    assert.equal(group.parent, null)
  } finally {
    close()
  }
})
