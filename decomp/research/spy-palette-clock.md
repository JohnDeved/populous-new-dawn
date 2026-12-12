# Battlefield Spy disguise palette

The ordinary battlefield path in [004673b0](../generated/004673b0.c)
selects an owner at 00468c37–00468d08. The Spy initializer at 004d23d0
sets flag 0x20. While the low six bits of the disguise byte are nonzero,
00468ca8 tests bit 1 of 0089d188. The real owner appears when set.
Otherwise the target tribe supplies the color. With no remaining delay,
the target stays visible. The globe path in
[0041e5b0](../generated/0041e5b0.c) is separate. Its opponent branch
uses 004de720. This change only touches the battlefield sprite path.

At ordinary 1× speed the simulation runs at 12 turns per second.
A cycle takes four turns, or three cycles per second. The old renderer
used four presentation frames, or six cycles per second. Two visits
within one turn must agree even if the animation frame changes.

## Reproduce

Run `python -B scripts/check-native-spy-palette.py EXE` with D3D
SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The original Spy initializer runs with the generic init_person supplied.
The separate render probe supplies the person slot, flags, camera and
counters. It executes 1,920 owner choices with all four real and target
tribes, a cleared-flag control, six countdown samples and ten turns.
Command and draw counters have opposite bit 1. The probe stops at the
owner store before layer lookup. For logical visits and the disguise
command see [animation cadence](animation-cadence.md) and
[Mission 12](mission12-spy-sabotage.md).

Run `node --test tests/animation-source-render-view.test.mjs tests/animation-cadence-audit.test.mjs`.
With a rendered server run
`POPULOUS_URL=http://127.0.0.1:4363 node scripts/check-browser-spy-palette.mjs OUTPUT`
with an empty directory.

The browser opens Mission 17 via All missions. It focuses the camera
on authored Spy Training Hut 398, selects Braves, clicks the school and
supplies simulation ticks until a trained Spy emerges. It clicks Select
spy and the Followers tab's Dakini disguise button. No Spy, charge,
disguise value or turn number is injected. The loop then controls
timestamps, reads the mesh and checks visible owner-specific layers.
Blue uses the base piece. Dakini adds the choice-1 layer.

Before repair on d70e3b5d81f1415d0199af5ab33c832eae665ea0 the Spy
returned to Dakini on turn 1367 and to blue on 1368. The original owner
lookup requires blue on 1367 and Dakini on 1368. The repaired route also
checks Space and completion through four consecutive turns. Opening
phase and identifiers may vary. Unassisted wall time, original pixels,
combat, discovery, sabotage and globe behavior remain unverified here.
