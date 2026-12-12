# Building panel blink timing

[004a5590](../generated/004a5590.c) takes an offline command visit at
004a5946 before the inner loop. In the verified executable 0043e480
requires the matching command record from each active tribe. On success
0043e871 increments 0089d184 once, even when land bit 2 is set. Separately
[004ec6f0](../generated/004ec6f0.c) advances 0089d188 per unpaused
simulation visit. A delayed or missing command and an extra inner visit
distinguish the two counters.

At [004a470b](../generated/004a4450.c) the draw loop derives the bytes
00897987 and 00897989 from bits 1 and 2 of 0089d184. The separate draw
counter at 00897981 serves the portrait and population meter. The
[panel](../generated/00504bc0.c) alternates dismantle sprites 46 and 47
every two command visits. Missing timber and training warnings use four.

## Probe boundaries

Run `python -B scripts/check-native-building-panel-clock.py EXE` with
D3D SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The probe executes the offline loop and actual command reader with a
supplied clock, one active tribe and a matching or stale record. It
intercepts command effects, tribe and replay work, timer callbacks and
post-increment object processing. It then executes the draw bit producer.
All 204 combinations agree, including paused visits and unsigned wrap.

Run the training, construction and tower variants of
`scripts/check-native-<kind>-panel.py EXE` separately. They supply panel
state and intercept final draw consumers. Training invokes the bit
producer, construction and tower supply its outputs. The existing charge
overflow and unlinked two-row height exceptions remain unchanged.

## Player routes

Run `POPULOUS_URL=http://127.0.0.1:4362 node scripts/check-browser-building-panel-clock.mjs OUTPUT`
with an empty output directory. Both routes use All missions, a camera
adapter, normal controls, Space and controlled timestamps.

- In Mission 1, hover the authored Hut, click Dismantle, pause and
  sample the actual control canvas at 1/12 second intervals. Before
  repair at 3f38f278ecbd8210122243a3f7206ec97239ea3b all ten hashes were
  identical at turn 125. The repaired button alternates every two samples.
  Cancel dismantling and resume for one simulation turn.
- In Mission 2 the probe exhausts tree log counts, selects Braves and
  places a Warrior Training Hut through the buildings tab. It advances
  live simulation ticks until the builders encounter the shortage.
  The probe never sets the warning bit. On
  6d0eb99ab9d1d79c0875922795c1fd39d6a325a6 the ten plan canvas hashes
  were identical at turn 112. With the repair they alternate every four
  samples. Natural timber exhaustion has not been demonstrated.

Run `node --test tests/building-panel-identity.test.mjs tests/animation-cadence-audit.test.mjs`.
The existing browser adapter assumes one ready offline command per
ordinary turn at the selected game speed. It carries visible paused time
and the partial turn across resume without advancing saved simulation.
The extra phase is transient and restarts on a new Scene. Original boot
phase, wall time, network play, command stalls in the browser, pixel
equivalence to the original framebuffer and other command-counter
consumers remain outside the claim.
