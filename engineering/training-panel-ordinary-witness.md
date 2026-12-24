# Mission 2 automatic training panel witness

This checks the #25 automatic panel through the public Mission 2 controls.
The [manual camp scenario](camp-inspection-witness.md) and
`scripts/local-render/training-panel-auto.mjs` share startup, placement near
(-99, -105), the nine-Brave construction, crew departure and cleanup. The
automatic scenario takes over once `campCompletion` confirms the empty building.
The observer follows the #290 contract originally exercised on #292.

## Finite episode

The existing 300-second overall, 60-second startup and 180-second construction
bounds remain. Construction leaves a 60-second minimum reserve; the training
tail has up to 12 seconds for ordinary entry/first four held visits and up to
35 seconds after Load for conversion/exit/release, all clipped to the original
overall deadline. Preparation, camera, public menus and screenshots consume that
same remaining budget. These bounds are admission limits, not a promise about
software-renderer wall time. Preserve a failed receipt; do not retry automatically.

After construction, clear selection, expose Blast, inspect the public Save control
once while training is inactive, resume and prepare the actual camp point. Move to
Blast and await empty record/latch/DOM/reservation ownership. Ordinary unmodified
`Select brave` chooses one person (`chooseFollowers` uses single mode). One trusted
camp click gives that Brave shared order model 8; immediately move to Blast.
Require the actual pointer-up snapshot's registered `entry.person` identity,
eight command slots, shared pool identity, model 8 target and reference count 1.

Capture the actual automatic callback synchronously before conversion. Require
new record -1/0/16, latch, exactly one reservation and no DOM yet. Observe four
real phase 1 visits at remaining 15 with pointer/control focus away. Save active
pre-conversion state through Pause game → Game settings → Save Game → Save
checkpoint. Match the typed publication against committed IndexedDB bytes.
Use Back → Load Game → Load checkpoint without resuming in between. Check that
Save retains the scene and record. Load must dispose of that scene, start with
empty record, latch and reservation ownership and retain the page session.
Require a new genuine callback, natural conversion, activity clearing, phase 2,
record removal and reservation/DOM release. Retain active and released composites.

## Why one trainee is feasible

The construction cohort remains nine Braves. Training all nine adds several
batches without improving the ownership claim. At zero existing Warriors,
`nativeTrainingCost(0,3,2,1)` is 3500. Eight idle Braves, one working Brave and the
Shaman generate floor((8×4+15+30)×320/256)=96 mana every four turns. The first
distribution pass gives the only training building 48; retaining a costly spell
charging prevents reliance on the more favorable second pass. Actual composed
`generateFollowerMana` and `distributeMana` bodies reach 3500 on turn 292, or
24.333 seconds at 12 turns/second, starting with zero available/stored mana.
This source test is not an ordinary game run. It does not bound walking, startup,
renderer throughput, interruptions or scene setup.

The live pre-order read records the actual roster, generated mana, tribe, cost,
storage and trained count. It requires at least nine living Braves, one Shaman,
zero Warriors, single cost 3500 and idle generation at least 82. Input requires one
actual selected Brave. Travel, changed roster or active-Save timing failure is an
unmet prerequisite, not permission to manufacture mana/activity or widen the run.

## Observer interface and evidence

The opt-in extension of `installHutTooltipLifecycle` requires these inputs.

- `scene.objectPanels.requestAutomaticTraining(id)`, invoked dynamically by the
  current World binding, and `automaticTrainingLatches: Set<number>`.
- Existing `buildingRecords` with automatic/phase/remaining/hold; existing
  building DOM map; `secondaryEffects.reservations` exact building-panel strings.
- Actual source building admission, training stats, mana state, `entry.person`,
  shared `buildingOrders` and registered `objectCells` person identity.

The callback wrapper forwards receiver, arguments, result and exception once and
copies pre/post state in its synchronous `finally`. It does not invoke callbacks,
ticks, rendering, clocks or commands. Existing scoped cleanup restores descriptors
and foreign-wrapper protection, including partial installation and original throws.
The construction snapshot deliberately continues to use builder.person/native;
the separate training snapshot reads entry.person/native.

`checkpointObservation` adds an opt-in typed training digest covering the target
camp, complete units, shared orders, mana tribes and stats. It does not normalize
these values. Reservation migration is excluded from that focused digest and is
checked separately; the complete typed checkpoint hash still verifies the exact
committed Save. Contracts reject changed activity, mana, queues and trained count.

Read just the current inputs, requests, held counts and frame while the clock
runs. Fetch the complete trace once at cleanup. Keep it in `camp-inspection.json`
with the active and released PNGs. The compact result points to that report.
`firstRequest`, `expiry` and `release` in the lifecycle summary are record
ordinals. Use each record's state for the simulation turn.

## Verification and limits

Use the [shared launch and review steps](camp-inspection-witness.md#bounds-and-launch)
with `training-panel-auto.mjs`. Inspect the active panel over the completed
building, its real trainee slot and the later absence of the panel. Match the
visible roster change to the original trainee and replacement in the trace.
After Load the camera can move, so a missing panel in a screenshot alone cannot
prove release. Check the controller, building, reservations and DOM.

Native timing, physical pool allocation, frontend input precedence, audio and
hardware performance remain outside this check. It covers one route in #25.

## Lifecycle acceptance

Both fresh requests require the clicked Brave as the target's sole living
occupant. Check every actual 3/16/3 visit,
including phase 2 remaining 2→1→0→retirement, unchanged record/building identity,
exactly one additional trained unit, retirement of the clicked Brave and exactly
one new living Blue Warrior. Natural births are allowed: replacement linkage
counts new Warriors, not every new person. Final camp occupancy/queue must be
clear with no record/latch/reservation/DOM leak.

Direct positive and 16 negative contracts exercise the lifecycle assertion.
The positive fixture calls the actual `stepTrainingConversion` producer and
`stepPersonPanel` function. Its geometry, order-pool bookkeeping, occupant-removal
leaf and allocation mechanism are supplied; the real conversion function decides
replacement model/count, retires the original ID and applies initialization flags.
No numeric relationship between old and replacement IDs is assumed. These helper
contracts still do not replace the actual caller or ordinary browser evidence.
