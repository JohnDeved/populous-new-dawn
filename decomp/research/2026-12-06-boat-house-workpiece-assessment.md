# Boat House prelaunch workpiece

Exact tested runtime `31277b5e195ee2025c24f5935610390b045e140a`. Scope for Missing: no separately submitted prelaunch boat workpiece for a working Boat House with two ordinary residents. Not a claim that the finished boat, progress UI, or all class 6 initialization is absent. Existing 00406600 is Partial for launch and explicitly excludes allocations. Do not separately count 004fa7f0's state 6 flag based on this evidence.

Original decomp/generated/00406600.c lines 120–167: at least two residents, a working resident, progress nonzero, no existing handle; pose used to request class 6/model 7 with workshop's vehicle descriptor. An allocated handle is saved at +0x84 (retired only later upon successful launch). Independently paired: authentic 00406600 CPU on supplied 0/1/2 occupied rows, work 0/1/100/599; only the two-worker nonzero rows request (6,7,2), no class 4 launch. Allocator is an observation boundary, not a joined successful allocation. Separate 004fa530 CPU with a supplied allocated header and actual context 1/3 runs the native state init/descriptor setter and produces state 6, neutral owner 255, draw 10, object 143/144, clears render bit 0x80; state flag 0x04000000 set. Terrain/spatial boundaries supplied by existing fixture. Original executable SHA 3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f. OBJS0-2 and SHAPES hashes e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d / ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849.

Port actual authored Mission 15, public commands to occupied Boat House #120; both Braves #71/#76 inside. Each prelaunch sample T135/136/234/733 (timer 1/2/100/599) has no vehicles/effects and zero vehicle meshes submitted by actual updateVehiclesFrame. No new world handle at first two samples. T734 does submit asset 143 on new finished class 4/model 1 boat #396. One-worker negative produces no such prelaunch frame and does launch #402 at T734; zero workers neither progresses nor launches. The selected frame/Three.js paths used texture fixture, no browser/GPU or native pixel claim. Timed ship model and gliding animator or world coordinates not claimed.

Run the original component oracle with `python scripts/check-native-workshop-marker.py <matching D3DPopTB.exe>` and its matching local objects directory. Below is a historical controlled port probe; retain as evidence, not a permanent regression assertion that the gap should remain. Save it temporarily in `tests/` to run with `node --test`.

```js
// P43: ordinary workshop commands, real vehicle-frame submission. No browser/GPU or native-process claim.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, tick, selectUnit, command, cancelInteraction } from '../app/model.ts'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'
import { makeVehicleScene } from './support/vehicle-scene.mjs'

test('Mission 15 has no separate Boat House workpiece before the finished Boat is submitted', async () => {
  await loadSceneFixture()
  const { skipIntroduction } = await import('../app/scene-camera-runtime.ts')
  for (const workers of [[], [71], [71, 76]]) {
    const w = createWorld(15), house = w.buildings.find(b => b.id === 120)
    assert.equal(house.kind, 'boatHouse')
    for (let n = 0; n < 82; n++) {
      tick(w, 1 / 12)
      if (w.flyby.flags & 1 && w.flyby.warmup > 0)
        skipIntroduction({ world: w, flybyCamera: { x: 0, y: 0, angle: 0, zoom: 0 }, onChange() {} })
    }
    for (const id of workers) {
      cancelInteraction(w); selectUnit(w, id)
      assert.ok(command(w, { ...house, id: house.id }))
    }
    const scene = await makeVehicleScene(w), samples = []
    try {
      while (w.turn < 734) {
        const previousId = w.nextId
        tick(w, 1 / 12)
        if (![135, 136, 234, 733, 734].includes(w.turn)) continue
        scene.render()
        const meshes = [...scene.scene.vehicleMeshes.values()].map(g => g.userData.vehicleMesh)
        samples.push([w.turn, house.timer, meshes])
        if (w.turn < 734) {
          assert.deepEqual(w.units.filter(u => u.inside === house.id).map(u => u.id), workers)
          assert.deepEqual(w.vehicles, [])
          assert.equal(w.effects.length, 0)
          if (workers.length && w.turn <= 136) assert.equal(w.nextId, previousId)
        }
      }
      assert.deepEqual(samples, [
        [135, workers.length ? 1 : 0, []], [136, workers.length ? 2 : 0, []],
        [234, workers.length ? 100 : 0, []], [733, workers.length ? 599 : 0, []],
        [734, 0, workers.length ? [143] : []],
      ])
      if (workers.length) assert.deepEqual(w.vehicles.map(v => [v.class, v.model]), [[4, 1]])
    } finally { scene.close() }
  }
})
```
