# Model deformation after a Blast

## Reproduction on a paused Mission 2

On 7046a568c2884931a662608df22a4a3a87fff68d, choose Mission 2 from
All missions, wait for the Shaman, select Blast in the HUD and click
the tree at authored slot 75. Press Space on the first visible impact.
On turn 94 the mesh stayed on phase 1 through five more draws including
a 100 ms delay. The largest absolute offset remained 9. The same issue
reproduced at turn 123 on bfde7bc53f8a11a0114e99e3eb27b2ffd8680c12.

The browser probe controls the camera focus and animation timestamps.
It uses the live spell card and pointer input. No tree, shot or impact
is injected. An initial run of the repair reached the impact on turn
121 and held that turn. A repeated timestamp preserved phase 1. The
next 25, 100, 25 and 25 ms draws produced phases 2, 3, 0 and 0, with
maximum offsets 4, 2, 0 and 0. Initial turn varies with startup.

## Original model visits

[0050b740](../generated/0050b740.c) writes 1 to byte +65 and the
origin to +61 on a qualifying first hit. The existing blast-wave probe
checks that producer separately. Both [004708d0](../generated/004708d0.c)
and [00471c40](../generated/00471c40.c) test the counter before projecting
model points. Neither test depends on a simulation turn.

The new probe runs 0047108c up to 004710ac and 0047240b up to 00472432
in D3D SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Each path calls [004762b0](../generated/004762b0.c) when +65 is nonzero.
A supplied initial hit, zero camera coordinates, packed origin 0404,
height 100 and three fresh vertices per visit reproduce the points in
`tests/model-wave-deformation.test.mjs`. Both paths write counters
2, 3, 4, 0, 0. The first point's displacement is 10, 5, 2, 0, 0,
the second's is 4, 2, 1, 0, 0 and the third stays outside the radius.
Object lookup, earlier transforms, visibility, time, terrain, projection
and drawing are outside those fragments.

## Browser clock

The stock [outer loop](../generated/004a4450.c) updates shared materials
before gameplay drawing. The [Temple clock comparison](temple-tile-clock.md)
establishes its deadline behavior. A visible model visit now increments
`modelFrame` at that same boundary. Buildings, Vaults and scenery share it.
The 24 Hz sprite clock, camera and damage calculations are unchanged.
This fixes paused progression and prevents skipped steps on a stalled
draw. It preserves the previous per-source start time across a mesh
replacement. The first visible effect still takes phase 1. The port
does not reproduce native culling, replay exact original wall time or
persist an intermediate draw counter in checkpoints. In particular it
can update a model outside the viewport. The audit covers the three
phases and retirement for continuously drawn objects.

## Reproduction commands

- `python -B scripts/check-native-wave-scenery.py EXE` and
  `python -B scripts/check-native-blast-wave.py EXE` in the oracle environment.
- `node --test tests/model-wave-deformation.test.mjs tests/live-native-vault-blast-deformation.test.mjs`
  for vertices, a live Vault cast and a supplied paused Vault hit.
- `POPULOUS_URL=http://127.0.0.1:4360 node scripts/check-browser-wave-scenery.mjs OUTPUT`
  for Mission 2. Supply an existing empty output folder.
- `POPULOUS_URL=http://127.0.0.1:4360 node scripts/check-browser-lightning-deformation.mjs`
  for the staged Mission 1 control. It supplies two Huts, the Shaman,
  a Lightning shot and the cast, removes other units and trees, and
  recreates the hit mesh during pause. It checks retained origin,
  actual GPU pixel change, unaffected neighbor and unchanged camera.
