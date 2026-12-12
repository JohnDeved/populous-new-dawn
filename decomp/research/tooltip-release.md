# Ordinary secondary release and object tooltip timing (#1479)

## Live route

In All Missions, start Mission 1 and dismiss the opening notice. With
no selection or targeting mode, hover over a tree until its name appears.
Right-click once without moving the mouse and keep it over the same tree.

At `f7962cd372f05a3eab7b7a9f401ec2fb1c502a20`, tree 19 (model 5)
was picked at (687, 298). On the matched release the controller still
had object key 19, dwell 26 and threshold 25. Draw remained set through
all 28 sampled updates. The tooltip stayed visible across 50 paints.
The controlled Mission 1 Hut test also reproduced stale key 37 at the
notification that cancelled Blast.

The canvas pointerup listener routes to `pointerUp` in
`app/scene-input-runtime.ts`. After the ordinary cancel action, reset
the tooltip before notifying observers. Retain the output from the
previous visit. An ordinary paint checks the current key against the
picked object and hides the stale result. The next controller update
reacquires the object with dwell zero. First display follows the existing
session threshold. A right click on a Hut can also request explicit
inspection, which has its own effect on that timer. Its down and up
events must remain queued.

## Original control

[Input binding 005d64c0](native-input-bindings/bindings.md) dispatches
action 0x7c on right release. The probe maps the supplied executable
SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
It enters 004aab80 with the action supplied. The observed sequence is
004ace71, 004b9150, 004ba5d0, 0047a550, 0044b100. All execute.

- 0044d0c0 acquires a supplied class 5 model 1 tree with id 36.
  At rate 12, visit 1 acquires, visits 2–13 advance dwell, and visit 14
  requests first display. The harness clears draw before each visit.
- The probe additionally seeds nonzero forced fields and scroll state.
  Action 0 leaves the fields alone. Action 0x7c clears category, key,
  dwell, first text word, flags, target, remaining time and fixed mode.
  Draw, object owner, hold, scroll and rate survive. Hovering the same
  tree repeats the initial schedule, including a new string 835 request.
- String formatting (0055b5c0) and first-display feedback (00508fe0)
  are intercepted. The test supplies the string table indices and a
  nonempty text marker. It does not test native mouse delivery, the
  original renderer, Esc, globe input, or camera drag dispatch.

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
waiting and returned frames. Browser timing uses the live session sample,
so compare by visit index relative to the measured threshold.
