# Player-owned Tower coverage on the globe (#1486)

## Live route

On `33db3ce4796a01afad2e498190d7b952939571e1`, start Mission 10 from All
Missions. Use the minimap to look at Blue Tower 96, clear selection, and
press Enter. Observe the empty Tower. Return to the battlefield, select
Preacher 115, click the Tower and let him enter. Press Enter again.

The production globe view was 1240×1000 at (10542,64735). The Tower at
(10525,−801) projected to (619,500) with foundation height 63. At turns
44 and 114 neither visit drew a centered fill. Only the occupied visit
showed the separate 32-segment Preacher outline. The repaired renderer
drew one set of 32 closed triangles at each visit, using #333fcb at
48/255 opacity. Radius increased from 1024 to 2560 after boarding.
The outline and icon remained intact. The browser check observes the
actual canvas paths and compares their endpoints with the known radii.

## Original behavior

The probe starts at 0041d730 with one supplied Tower list entry and an
empty general object list. It supplies tribe, slot, object table, flags,
projection and palette inputs. It intercepts only the final triangle and
quad submissions. Original executable SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The probe verifies both palette digests. It decodes the supplied
levels/constant.dat (SHA-256
`e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24`),
checks equality with app/original-constants.json and applies the shipped
balance overrides using the original descriptor table before comparison.

- For the player's own Tower, 0041f160 calls 0040b450. A zero occupancy
  count at +0xa6 gives zero. The capacity byte at 005a7378 is one.
  Slot +0x86 must resolve to a nonretired object of nonzero class.
  The port uses its registered person record for this slot.
- Byte 005a7082 + 50 × model supplies 0, 0, 5, 8, 5, 10, 8, 5, 0
  with the shipped DT_RADIUS overrides. The executable alone supplies
  0, 0, 4, 7, 5, 5, 8, 3, 0. Both give five for the Preacher.
  With signed building height h at +0x41 and byte r the result is
  `r + ((h * 32 * r) >> 16)`. This uses the Tower foundation, independent
  of the elevated resident. The caller substitutes two cells for zero
  and shifts by nine. A Preacher at heights 409 and 410 gives five
  and six cells respectively.
- 0041f160 uses the same palette byte, admission of projected wedges and
  winding test as the non-player fill. Player ownership bypasses the
  non-player fog check. The first-slot outline follows the fill and has
  its own visibility and slot tests. It can still draw with count zero.
- 253 local comparisons produced 4,567 matching submitted triangles,
  including vertex order, coordinates and ARGB. SHA-256 of the native
  triangle list is `7b4a616f2860f90c8d4d36b1882fa190730643abf97fd35a7e718d1c69e7fe10`.
  The probe includes height −1, boundary heights, wrap, clipping, all four
  tribes, and disabled or invalid slots. It retains the non-player and
  Preacher comparisons. Model 6 uses a fixed native outline control via
  bit 2 at 0089d17c, distinct from fog at 00895da8. Only its fill is
  compared to the port here.

An extra browser control on `53c41cf1a706b5baf72cff048acbb438f89ddc00`
used the same route with Brave 119 in place of Preacher 115. Expect slot
119, model 2, no specialist outline, and the same five-cell fill as the
Preacher at this height. The raw defaults drew a four-cell fill instead
(turn 144, first projected endpoint x=699 instead of 718). Model controls
in the renderer regression cover Brave, Warrior, Spy and Shaman values.

## Reproduction

```sh
python -B scripts/check-native-globe-tower.py "$EXE"
node --test --test-concurrency=1 tests/globe-tower*.test.mjs
node scripts/local-render/harness.mjs --mission 10 --port 4295 --timeout 420000 \
  --scenario scripts/local-render/mission10-globe-preacher.mjs \
  --browser "$CHROMIUM" --output "$FRESH_OUTPUT"
```

Construction-list timing, captured Towers on another tribe's list,
ordering across overlapping tribes, model 6 outlines, native framebuffer
pixels and hardware performance remain separate. The change is confined
to globe drawing. It adds no stored state.
