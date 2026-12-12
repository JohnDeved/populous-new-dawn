# Mission 1 Red housing

Issue #8, following the producer 5 finding in [audit P52](../../engineering/function-audit-p52.md).
The entry point is the ordinary Mission 1 campaign. Leave Red alone. The opening
flyby advances the simulation, so use the first request in the model tests and
the second request for the rendered checkpoint.

## Original comparison

Use D3DPopTB.exe with SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Run `python -B scripts/check-native-m1-type3.py path/to/d3dpoptb.exe`.
The probe supplies the physical slots, selected fields from the port's turn 62
roster, Hut and training building, state mask 0x12066b, cursor, turn values,
animation counts and random seed. It executes the original functions in
Unicorn without intercepts. The clock labels identify supplied opportunities.
There is no original campaign or intervening person and building simulation.

- [List reconstruction](../generated/004ee300.c) prepends physical records.
  [Counter rebuild](../generated/004ecac0.c) prepends active people again.
  The supplied Red slots yield 32, 33, 34, 35, 38. After the response producer
  takes slot 0, [the scheduler](../generated/004625e0.c) tries 1, 0, 3, 4 and 5.
  [004e5950](../generated/004e5950.c) calls [004627f0](../generated/004627f0.c)
  and 004f8cb0. Type 3 needs bit 3, no duplicate and at least five free slots.
  Warrior 34 qualifies before Brave 35. Game flag 16 restricts the choice to Braves.
- [004623e0](../generated/004623e0.c) dispatches 004c81a0. The destination
  search at 004f8b30 uses signed occupancy and wrapped squared distance.
  Of the small and medium Huts within ten cells, the last with one free place
  wins, then the nearest with ties going to the later Hut. The last eligible
  Hut is the fallback. Red's large Hut 1 qualifies by that fallback.
- On the supplied two-task schedule the phase after turns 63, 65, 67, 69,
  71 and 73 is respectively 0, 4, 5, 6, 7 and 3. Selection calls
  [004d2740](../generated/004d2740.c) through 004ed640. With seed 2291033406
  this gives state 14 and seed 1190084180. The original publishes order 8
  through [004359b0](../generated/004359b0.c), references 1, target 1,
  on Warrior 34 only. Twelve producer cases, eleven Hut choices and six
  task lifecycles separately test the predicates, boundaries and cleanup.

## Campaign and changed schedules

On `180d2612fbfc44000d4f81758b4a4d778a7b5581` the browser reached the
second producer 5 attempt at 127 with no type 3. Only newborn 2169 occupied
Hut 1 at 189. The trial first changed the simulation seed at 69. The
additional request shares the existing task queue, selection, movement and
Hut admission. Warrior 34 enters at 96. The Hut timer first differs at 100.
The browser's second request selects Brave 35 at 133. Use
`node scripts/check-browser-m1-type3.mjs OUTPUT` against POPULOUS_URL.
This enters through the mission selector, advances the stock simulation in
controlled steps, saves through the menu under the selection lock and loads
the checkpoint. The order releases the lock at 137. At 189 the occupants
are 34, 35 and 2169 in Scalable mode. Classic allocates 1184 for the newborn.

The first wider trial failed eight assertions in five suites. Preserve the
previous schedule in each with Red's housing bit disabled after initialization,
and verify the following stock schedule independently.

| Observation | Housing off | Ordinary Mission 1 |
| --- | --- | --- |
| First births | All three at 108 | Red at 104, both Blue Huts at 108 |
| Hut 36 at 2560, Scalable | 2171, 2179, 2191 | 2171, 2184, 2194 |
| Construction search and first reservation | 152, then 18 at 161 | 168, then 2171 at 177 |
| Bridge standing slot, first sample and grant | 176, 180, 288 | 174, 176, 284 |

Both schedules require the same tree 25 or closed-tree alternative 22,
Hut upgrade, standing slot, single award and departure. Save/load checks
cross the birth and timber boundaries. A separate injected Spy school test removed Red followers after the opening,
by which time selection had already changed the discovery roll. The test
now disables housing before the first producer opportunity to retain the
ignition and next-turn discovery assertions. The times and IDs record browser
simulation regressions. Original travel, population, shared RNG history,
player construction and worship timing remain unverified. The runtime
covers Mission 1 Red's first pass over ordinary available people. It leaves
already housed fallback selection, competing controllers and other missions
open. No save format, assets or parity baseline changed.

The wider fixture run also exercises Hypnotise expiry, Tower dismantling,
patrol release, Spy discovery and Firewarrior volleys. These tests replace
the starting population with controlled actors. The affected cases use
`startWithoutRedHousing` before removing their actors. This preserves
the exact 19 to 8 transition, demolition at 473, partial progress at 452,
both patrol arrivals, discovery RNG and impact requirements. The ordinary
opening remains the default. The separate rendered worship test dismisses
the opening notice, selects the original seven Blue people and requires one
real Bridge award across pending and delivered stock. The isolated three
sprite test then starts with zero Bridge stock for its own single grant.
