# Stationary Shaman camera on Backslash (#1475)

## Reproduction

From All Missions start Mission 1, dismiss the opening messages and resume.
Hold Up to leave the starting location, release it and wait for the camera to
settle. Press Backslash with the battlefield focused. Left-click **Select
shaman**, return focus to the battlefield and press the same key again.

On 9f39369d the second key left the camera at (1998, 54592, 1442) for 24 turns.
Right-clicking the portrait did center on (4352, 55040). The relevant difference
is the ordinary left click registering a subject for a later keyboard action.
The camera register is transient scene state separate from the selected list.

Run from the repository root with the documented native environment, local
Chromium and a new output directory. The native comparison consumes the
scenario's steps.json, visits.json and terrain.json.

```sh
node scripts/local-render/harness.mjs --mission 1 --port 4281 --timeout 420000 \
  --scenario scripts/local-render/mission1-portrait-camera.mjs \
  --browser "$CHROMIUM" --output "$OUT"
"$PYTHON" -B scripts/check-native-portrait-camera.py "$EXE" "$OUT"
node --experimental-strip-types --test tests/{portrait-camera,angel-camera,shaman-portrait-angel-follow}.test.mjs
```

## Executed boundaries

The supplied d3dpoptb.exe has SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The probe maps it with native_cpu and executes these paths in Unicorn.

- Default constructor 00489300 builds 188 records. Callback 004a9d90 passes
  scan 2b, no modifiers, phases 1 and 4 through 00489470 to 004aab80.
  Action 60 calls 00419a60(3,0,0) and 00419a20(0). With no target the
  consumer exits without movement. A paused press makes neither call.
- Local portrait command fragment 00441b66 to 00441bac includes admission
  and 00442480. It stores person 30 at 00969e8a. A dead subject is cleared.
- 00419a90 takes eight active visits before dropping a stationary person
  on visit nine. Translation uses the wrapped distance and bearing. A
  distance above 2048 gives a 2048 step, otherwise the cap is 192 with
  direct placement below 64. If still distant on visit eight the next
  visit calls 00417d80 for a focus with unchanged heading.
- 0041a0a0 tests the ground on visits one and five. It prefers the closer
  heading offset of ±768, then tries the current bearing and alternating
  offsets in steps of 93 when obstructed. A synthetic ridge at cell (3,3)
  with height 1200 yields bearings 2019 then 1996. Rotation through 004429c0
  retains a signed remainder scaled by 184/256 after each visit. A second
  press resets the visit counter and retains that rotation.

The 3,072 Mission 1 terrain cases include the actual browser camera and
subject, plus seeded camera positions, headings and target coordinates.
Adding the ridge and a repeat of the registered press gives 24,592
comparisons of position, angle and desired bearing. The browser observation
also checks the eight committed positions and angles of the first case.

The probe supplies the keyboard object, allocation storage, actor, terrain,
camera, command stack and visit schedule. It intercepts allocation, exit
registration and globe texture refresh. Browser visits follow the existing
24 Hz camera convention. This leaves OS key delivery, original level startup
and frame ordering, other register writers, moving or mounted targets and
interpolation outside this result. The browser keeps Shift+Backslash for
Angel follow. No save format or verified coverage changes.
