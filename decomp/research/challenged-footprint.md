# Friendly plans and buildings under challenge

[Audit P53](../../engineering/function-audit-p53.md) identified the missing input
to the command chooser. The ordinary canvas release in
`app/scene-input-runtime.ts` reaches `liveCommandContext` in
`app/live-command.ts` for both a picked model and a ground tile with registered
building ownership.

## Original decision

The supplied D3D executable has SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The [context producer](../generated/00437010.c) sets bit 0x10000 when
[0043d7d0](../generated/0043d7d0.c) finds an eligible occupant. The two calls
are at 004371aa and 004372b6. A completed building resolves the rotated shape
from its displayed object and anchor. A plan supplies the shape and corner.
[004b9d50](../generated/004b9d50.c) enumerates mask-bit-1 tiles, including
wrapped cells. Follow the head and next links of each tile. A person from a
different, non-neutral, non-allied tribe counts when on foot, model other than
8, flags2 bit 0x10000 and flags4 bit 0x1000 clear, and
[004de7b0](../generated/004de7b0.c) reports no friendly disguise.

Only friendly sites need this additional input to the current chooser.
For an ordinary Brave, a positive result changes build (6) or enter (8) to
the existing area response (19). The order encodes the clicked point with
zero extent. The building attack resolver excludes the player's buildings.
A direct click on a visible enemy retains the existing person priority.

## Reproduction

From All missions open Mission 10, dismiss opening messages and switch from
1× to 2×. Place Guard Tower plans at browser coordinates (9, 15) and (-5, 17).
The first plan gives the second one placement reach. Select a Brave in the
followers panel. Click clear ground near (-5.97, 17.67) inside the second
plan while Green Preacher 5 occupies cell 14721. Avoid the moving follower
nearby. A release on that person offers command 28 and is a different case.

Before the change the ground click chose construction and reported no land
route. With the change Brave 121 received command 19 at 0xe602 and the plan
kept its 260 hit points. Browser automation used camera focus and hit tests
to aim, then read the release, queue and linked occupants. No units, routes
or structures were inserted into this browser session. This establishes
order dispatch. It does not establish travel across the channel or combat
completion.

## Checks and boundaries

- `node --test tests/challenged-footprint.test.mjs` covers the Mission 10
  plan and checkpoint, Mission 5 multi-tile plan and allied control, and
  controlled Mission 1 completed Hut and Spy states. The simulation clicks
  (-5, 17), which packs to 0xe703 on the same tile.
- Run `python scripts/check-native-challenged-footprint.py "$POPULOUS_EXE"`
  in the documented oracle environment. The probe supplies bank-2 shapes,
  site records, alliance bytes and cell chains. All callees of 0043d7d0 run.
  Compare its result with the command offered to a Brave in 2,688 cases.
  The original pointer producer and full order execution are outside this
  probe. The separate `check-native-command-context.py` checks the chooser.
- No new claim about registration of unlinked people, manual commands,
  ghost-only selection or original Windows rendering.
