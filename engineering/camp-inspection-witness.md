# Mission 2 completed camp ordinary witness

This scenario checks a newly built, empty Blue Warrior Training Hut through
Mission 2's controls and ordinary animation frames. For the one-Brave training
continuation see [the automatic panel witness](training-panel-ordinary-witness.md).

## Reuse and scope

The shared observer and reference path originated in QA
`6aa6c58267fad359d85afbe34d5e52cab141b564`. The current Mission 1 control
(`hut-tooltip.mjs`) uses the live DAT42 hut, imported string 908 and DAT20 tree.
Check the actual Blast HUD tooltip and string 814 before the world targets.
A transition frame can still belong to the HUD. Inspect the later cell visits
before attributing any hidden frame to blank ground.

Observe every controller tick, including catch-up ticks within one animation
frame. Preserve pointer deduplication and separate world, tooltip and HUD paint
boundaries. While the open pause dialog suspends rendering, check the dialog
and paused state directly. Keep the composite as evidence of the overlay.

The generic runtime interface is `objectPanels.buildingRecords`,
`buildingInspected`, `buildingHeldPointer`, with data-only records
`{phase, remaining, hold, automatic}`. `updateTooltipController`,
`acquireForcedTooltip`, `tooltipController`, `tooltipInput`,
`tooltipInspectionInputs` and the existing inspection outcome strings are unchanged.

## Public inputs and prerequisites

1. Install observation before selecting All missions → Mission 2. Use the actual
   optional Skip and shipped Shaman readiness. Resolve the live Shaman and at
   least eight eligible Blue Braves after the startup conversions, rather than
   carrying Wildman IDs. Startup has no Blue camp and must expose unlocked Camp.
2. Use the existing `createMission1VaultInput` minimap `view` and `settle`, with
   the actual M2 Shaman ID, near (-99, -105). The helper name does not make these
   camera inputs Mission 1-specific. Its action guard requires the Shaman alive,
   not selected. Prepare one rendered camp placement, testing at most 312 radial
   candidates. `placementError`/`buildingPlanPose` receive a detached World;
   diagnostic picking is followed by a later natural render.
3. Shift-click `Select brave`, click `buildings B`, then the exact
   `Warrior Training Hut, 8 wood` button. The actual eligible selection and camp
   mode must be present. Issue one physical canvas placement. No camera or tab
   input intervenes after selecting the plan.
4. At the real pointer-up boundary, require one new Blue camp at the prepared
   anchor and actual selected Brave recipients with its model-6 construction
   order, `work` ownership and builder slots. A new plan without workers fails
   this prerequisite. Eight wood is fetched by those workers, not debited from
   an invented starting balance. Authored M2 has 36 trees/144 initial logs.
5. Wait only on shipped RAF/simulation updates. Require the same camp lifetime,
   progress 1, no preparation, empty builder slots and no unit owning construction
   or occupying it. Admission occupancy, occupants and entry queue must be empty,
   with activity 128 and dismantling clear. Activity 8 and unrelated admission
   counters/timers are valid. Construction completion alone is insufficient while
   the original workers are still leaving.
6. Use the single observed Escape to deselect, then the `spells` tab for the actual
   Blast destination. Hover Blast, then the same camp through the accepted current
   5×5 rendered interior and a later natural-render boundary. Require actual picked
   and input object identity, imported raw string 912, its Left-click/Right-click
   expanded label, mature paint and the empty `Warrior training: 0 of 5 occupants;
   0% charged` panel. Press and release right mouse at its published point; retain
   ordered successful acquisition/release, drained queue and no held owner.
7. Hover its actual dismantle control for 24 controller visits without activating
   it, leave to Blast until ordinary record expiry, then reacquire. Use Pause game
   → Game settings → Save Game → Save checkpoint → Back → Continue Game. Resume
   if paused. Check the named tooltip after closing. The panel can expire by
   then. Reopen Game settings → Load Game → Load checkpoint. The exact typed
   Save digest must equal the committed IndexedDB record. Load preserves stable
   actors/terrain/stock/turn/time, clears transient reservations by migration,
   retains the page session and recreates scene records. Retain natural camp
   glyph/panel pixels after Load and close owned observers.

The old `ordinaryMissionTwoTrainingHut` checker provides only the public input
prefix: its direct `tick`, speed assignment, focus, manual camera updates and
render calls are excluded. No training group order follows construction here.
The initially empty episode does not claim natural automatic training visibility,
occupied manual behavior, native wall-time/pool equality, textless HUD, unnamed
objects, hardware performance or audible output. Unsupported panel/status history
stays explicit. The accepted context is ephemeral; its raw Save ends with that
context, while the in-session committed digest evidence remains in the report.

## Bounds and launch

The scenario has a 300-second global deadline, a 60-second startup bound, and up
to 180 seconds for natural construction/departure, additionally clipped so at least
60 seconds remain for inspection/Save/Load. Preparation helpers are also clipped
to that reserved-tail deadline. Witness waits use 12 seconds; inherited camera
helpers retain their supported maximum 45 seconds, clipped to their current
absolute deadline. There is no uncancelled timeout race or automatic replay.
The observer allows 8192 records and eight capture groups. Exhaustion is a retained
failure, not permission to change speed, inject workers, widen time or retry.

Run one scenario at a time from the verified checkout with the sandboxed
browser configured by [the local harness](../scripts/local-render/harness.mjs).
Use an available port and a fresh output directory for each run. For example,
after checking the port and output path, wrap this command in the project's
[command receipt](worker-handoff.md).

```sh
node scripts/local-render/harness.mjs --game-root "$PWD" --mission 2 --port 4192 \
  --scenario scripts/local-render/camp-inspection.mjs \
  --timeout 420000 --output work/camp-inspection
```

The outer bound includes server and browser startup. Keep the episode limits
above. For Mission 1 set `--mission 1` and use `hut-tooltip.mjs` with its
180-second episode. Keep the raw report, command
receipt, source identity before and after, browser version, viewport, driver
and any host differences with the captures. A completed command leaves
controller and pixel review pending. Check the full action and cleanup trace,
both scene epochs, committed Save and Load, actual named panel and tooltip
pixels, and open dialog. Read `camp-inspection.json` or `hut-tooltip.json`
from the output directory. Only a summary returns to the harness.

Cheap contracts compose the actual shipped `placeBuilding`, `canOrder`,
`GameScene.start`, `beginLoad` and `renderTooltip` bodies with supplied browser
boundaries. Supplied Save-publication checks establish typed cloning; the actual
driver requires committed equality. These tests do not claim natural construction
timing or pixels. After the ordinary result is independently accepted, publish only
the concise facts and relevant exact images, embed screenshots inline in future
issues/PRs, verify their public URLs and inspect the rendered GitHub presentation.

## Retained ordinary01 observation failure

The first real episode on product `4e8356ef` and QA `a342caf5` failed after its
trusted placement. Camp 1022 was created at anchor (41984, 24576), nine selected
Braves owned its builder slots, and shared order 29 was model 6 with nine
references. The observer sampled only `unit.native`; the actual
`adoptLiveOrders` caller transfers construction ownership into `unit.builder.person`
and clears `native`. Consequently the per-worker queues were absent and the
assertion failed on `undefined.map`. Their attachment cannot be credited from
this failed observation. Completion, inspection and checkpoints were not reached.

The raw report SHA256 is
`dcdd2a379f38ce78c5dea741fe69f7daec5026b2fed57e7df40ec67d90a229b2`;
the outer failure receipt SHA256 is
`1447f3da751d1dfc4587f7d697d583a20d46608e3b313c3f2e7fc6002ac3226f`.
Observer cleanup closed without errors, restored the actual pointer wrappers and
left no held inspection owner. The original failure remains intact.

The narrow repair reads the actual construction owner, preserving its owner kind,
object identity, person ID/state/work target and queue fields. Missing or malformed
queue observations now fail an explicit assertion. A compact exact projection of
the failed boundary remains a negative regression; a separate contract composes
the shipped `adoptLiveOrders` transfer through the real observer into
`assertCampPlacement`, including detachment and missing-shape rejection. The
application, ordinary inputs, episode bounds and cleanup flow are unchanged.
