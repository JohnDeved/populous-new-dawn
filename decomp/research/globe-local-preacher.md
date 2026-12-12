# Local Tower Preacher outline on the globe (#1485)

The [function audit](../../engineering/function-audit-p49.md) identified a
missing range outline in the controlled renderer. On
`4d60fbc37bd36784e434349ea0bce7753539d4a2`, the ordinary Mission 10 route
reproduced it. Open All Missions, start Mission 10, dismiss opening messages,
center the camera near Blue Tower 96 via the minimap, clear selection,
click Preacher 115, click the Tower and let him enter. Press Enter.
At turn 86 the first slot held 115, model 4. In the 1240×1000 globe centered
at (10542,64735), the Tower at (10525,−801) projected to (619,500).
The existing 22×28 icon drew once and the expected 32 outline quads were
absent. Repeating the route after the change showed all 32 in order in
opaque Blue (#333fcb), with the same icon and center.

## Original comparison

The probe starts at 0041d730 in the supplied executable (SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).
It supplies a tribe list, active state, owner, Tower, slot index, resident
record, fog, palette and projection, leaving the general object list empty.
Palette file hashes are checked in the probe. It observes 0041f160 and
0041f370 without changing them. Only the final triangle and quad queue
submissions at 0047d8a0 and 0047d980 are intercepted.

For an active local tribe and its own model 4 building, 0041f160 reads
the first slot at +0x86. The unit table entry must be live (flags2 bit 0
clear and nonzero class). For a Preacher, it calls 0041f370 with radius
0x500, 32 steps, the tribe color at 0059bc19 + 4 × tribe and zero pulse.
The browser checks for a registered person. It shares the existing spell
outline projection and draws the steady outline before spell overlays and
building icons.

The probe compared 532 quads in 29 positive cases including clipped and
wrapped views, four tribes and local fog. Each vertex includes x, y and
ARGB. Empty slot, second slot only, retired, zero class, model 3, non-player,
inactive and non-Tower controls produced no such range. The existing
non-player fill checks also ran. The renderer test uses actual Mission 10
admission, then varies individual inputs for the controls.

## Reproduction

```sh
python -B scripts/check-native-globe-tower.py "$EXE"
node --test --test-concurrency=1 tests/globe-tower*.test.mjs
node scripts/local-render/harness.mjs --mission 10 --port 4293 --timeout 420000 \
  --scenario scripts/local-render/mission10-globe-preacher.mjs \
  --browser "$CHROMIUM" --output "$FRESH_OUTPUT"
```

This checks the outline only. The local fill radius from 0040b450, model 6
range from 005200f0, native list membership during construction, ordering
across tribes, original framebuffer pixels and hardware performance remain
unverified. The browser test observes Canvas submissions and restores its
hooks after one draw. No game state, fixtures or save formats are changed.
