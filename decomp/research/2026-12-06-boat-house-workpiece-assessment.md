# Boat House prelaunch workpiece

## Joined Boat House probe and player route

This supersedes the missing assessment below for Boat Houses. The old timer
trace predates timber funding. Balloon Huts and other class 6 models stay outside
this assessment.

### Original

Run `python -B scripts/check-native-boat-workpiece.py D3DPopTB.exe` in the
[native environment](../../engineering/native-setup.md). The probe pins the
executable and data hashes, supplies the Mission 15 dock pose and two resident
records, flat terrain, a registered footprint, stock and visit order. It runs
00406600 through the allocator, 004fa530, 004fc200 and spatial insertion.
One resident, no stock or two people out fetching timber produce no workpiece.
Two residents including a worker and a nonzero stock produce a single class 6
model 7 handle at +84h. It survives the residents leaving.

The observed workpiece is neutral (255), state 6, object 143, descriptor 10,
heading zero, at (52992,5888,70) for dock 120 facing 1536. The work point is
512 units beyond the inside point along the building heading. 004fa8f0 dispatches
state 6 to 004fc090. Across 401 stock values and eight supplied counters per
value, only counters divisible by eight refresh the stage. For positive stock
the original divides (4 × stock − 1) by (capacity − 1), clamped to 0…3. For
capacity 400 the cutoffs are 100, 200 and 300. Stock zero selects stage zero.
The next such visit without a footprint retires the record. A successful launch
deletes the workpiece, clears the handle and boards one passenger during the
launch call.

0046ec80 calls 00471c40 and queues 24, 34, 50 and 56 type-6 triangles. The
building-gauge fixture supplies 0046de00 projection and 0040cd00 normals.
Triangle totals do not establish original pixels, winding, occlusion or lighting.

### Counter scope

00484a10 applies the signed owner check and skips class 6 model 9. The direct
class 6 records contributing to Mission 15 are models 6, 2 and 6. Four model 9
records are skipped. The direct contribution in Mission 9 is ten. To isolate
this count, use the level-record fixture in
`scripts/check-native-hut-smoke-initial-phase.py` with class 6 and 0096eac7
in place of class 7 and 0096eac8. Use levels 9 and 15 and read the authored
phase after their record loops, before the class 7 controls. Initialization and
post-processing are intercepted in that separate experiment. The joined probe
supplies counter 3 and checks that the allocator stores 3 and advances to 4.
The game tracks direct level records and subsequent workpieces. Other class 6
producers can shift the absolute phase. Full native allocation order, allocation
failure, orphan timing after building removal and the unassisted original route
remain open.

### Browser game

At `6c8dd9a2518f6046fc32e0b9765ce14d8be102d6`, All missions → Mission 15, selecting Braves
79 and 78 and clicking Boat House 120 at turn 27 produced no submitted model
143 at stock 100, 200 or 300. Only the launched boat appeared. The new
building-owned group has no pick identity or gameplay vehicle. It uses the
stage faces of the existing model, without rotating with the building. A new
Boat House starts with a null workpiece. A checkpoint with a Boat House
missing that field is incompatible. The read path leaves stored data intact.

Run `node --experimental-strip-types --test tests/boat-workpiece.test.mjs`.
The scalable game store orders Braves 71 and 76 at turn 82. First deposit
is at 258, model creation at 259, later stages at 264, 376 and 496, and
boarding at 609. Loading the turn 375 checkpoint preserves the pending
stage transition and the full world at launch. One Brave alone launches
at 1033 without a workpiece. The scene fixture supplies texture loading.
The separate destruction control removes the footprint after emptying the dock.

Run the local render harness with `--mission 15 --scenario scripts/local-render/mission15-workpiece.mjs`.
It uses camera-assisted pointer selection, a trusted command and the game menus
in a disposable profile. It checks submitted geometry, Save Game, Load Game and
the finished boat. Input timing and worker IDs may vary.

## Historical missing assessment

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
