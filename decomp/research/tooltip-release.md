# Tooltip reset on right-click cancellation of placement (#1479)

## Live route

In All Missions, start Mission 1 and dismiss the opening notice. With
no selection or targeting mode, hover over a tree until its name appears.
Right-click once as a control. The name stays visible. Open Buildings
with Shift+Insert, choose Hut, move back over the same tree and right-click
to cancel placement. Keep the pointer still.

At `6f5b193d3bbef3d4a642d2399197baccb74f9f7d`, tree 19 (model 5)
was picked at (688, 298). Its name hid during placement but the key and
dwell survived cancellation. The first update after cancellation drew
the old name immediately (dwell 27, threshold 26). This is the verified
gap. The Blast example in [P55](../../engineering/function-audit-p55.md)
tested the browser release without establishing the native action.

In `app/scene-input-runtime.ts`, the canvas pointerup listener routes to
`pointerUp`. Remember the tool before `cancelInteraction` clears it.
For placement, including Guard Post, reset the tooltip before notifying
observers. Leave the last painted output alone. The next controller
update reacquires the object with dwell zero. First display follows the
existing session threshold. Idle inspection, spell cancellation, globe
recenter and camera drags retain their existing handling.

## Original control

[Input binding 005d64c0](native-input-bindings/bindings.md) requires
placement mode 7. The probe maps the supplied executable SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
It runs the default constructor 00489300 and ordered mapper 00489470
with pointer slot 0xf1 and release phase 4. The mapped action is passed
to 004aab80. The mode, held latch, target bit and gate flags are supplied.

- With the latch set, mode 0 maps to 0x73 and spell mode 13 with the
  target bit maps to 0x6c. Both leave the eight tooltip fields alone.
  Idle without the latch maps to zero.
- All eight modifier masks in mode 7 map to 0x7c. The unmodified action
  runs 004ace71, 004b9150, 004ba5d0, 0047a550, 004b9150, 004ba5d0 and
  0044b100. Mode becomes zero.
- 0044d0c0 acquires a supplied class 5 model 1 tree with id 36.
  At rate 12, visit 1 acquires, visits 2–13 advance dwell, and visit 14
  requests first display. The harness clears draw before each visit.
- The probe additionally seeds nonzero forced fields and scroll state.
  Action 0 leaves the fields alone. Action 0x7c clears category, key,
  dwell, first text word, flags, target, remaining time and fixed mode.
  Draw, object owner, hold, scroll and rate survive. Hovering the same
  tree repeats the initial schedule, including a new string 835 request.
- Supplied boundaries are the empty character table, 188 node allocations
  at 0055aca0, the 004fca00 UI call, string formatting (0055b5c0) and
  first-display feedback (00508fe0). The test supplies string table indices
  and a nonempty text marker. It does not test native OS mouse delivery,
  saved bindings, original rendering, Escape or Shift removal actions.

## Reproduction

Use the documented native environment, a local Chromium binary and a
fresh output directory.

```sh
"$PYTHON" -B scripts/check-native-tooltip-release.py "$EXE"
node --experimental-strip-types --test tests/hut-tooltip-controller.test.mjs tests/canvas-pointer-ownership.test.mjs tests/pointer-interruption.test.mjs
node scripts/local-render/harness.mjs --mission 1 --port 4286 --timeout 420000 \
  --scenario scripts/local-render/mission1-tooltip-release.mjs \
  --browser "$CHROMIUM" --output "$OUT"
```

The scenario reads the real mesh pick to find a visible tree. It observes
the trusted event after the game handler and samples the original update
and render methods. See `release.json`, `receipt.json` and the hover,
plan, waiting and returned frames. Browser timing uses the live session sample,
so compare by visit index relative to the measured threshold.

The replay exercises two ways of choosing Hut in the same game. With
keyboard activation the pointer stays on the tree. Clicking Hut instead
gives the HUD its own tooltip, string 768. Wait for that owner before
clicking back on the tree. The mouse route writes `pointer-release.json`
and similarly prefixed captures. Both routes require a fresh dwell
interval and string 835 after cancellation. Only the keyboard route
starts and ends with the same owner.
