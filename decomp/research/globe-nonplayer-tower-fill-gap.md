# Non-player Tower fill on the globe

Reference port revision: `bab52a5a668a08a3db95ffa604e505275f1dc4b0`. The original executable identity is the SHA-256 in `decomp/exports.json`.

The original globe assembly calls `0041d730` through `0041ecc0` after the projection mode branches. For each active non-player tribe it walks the original building list and calls `0041efb0` on model 4. The leaf checks optional fog, projects a center and thirty-two adjacent pairs on a radius-`0x400` circle, and submits a triangle of the tribe palette for each visible wedge. If the center is visible, each wedge is submitted. The non-player branch has no selection gate.

A controlled port globe centers the production `GlobeRenderer.drawMarkers` at a complete authored Mission 2 Green Tower (ID 22, model 4, tribe 3 vs player 0, HP 260; the level does not enable fog). Its native coordinate (32043,31993) projects to (320,240) in the 640×480 view. The Canvas command tap records its icon and footprint quadrilateral, but no triangle centered at that point. Removing only the Tower from the list removes one sprite and one quad, and produces no triangle in either arm. No terrain field is changed. Existing globe, marker and world-globe tests continue to pass.

This establishes the missing non-player Tower triangle fan in this live caller, not a missing Tower marker, renderer parity, original process execution, or a browser screenshot. Existing spell-range outlines and building footprints are different drawing paths.

## Non-player fill follow-up (#1481)

At `6f5b193d3bbef3d4a642d2399197baccb74f9f7d`, start Mission 2 from
All Missions. Dismiss its opening notice, use the minimap to look at the
Green Tower and press Enter to open the full globe. On turn 141 the
1240×1000 view was centered at (31989, 32111). Tower 22 at (32043, 31993)
projected to (622, 505). The canvas drew its icon but no centered wedge.
The controlled renderer test also failed with zero of 32 expected wedges.

### Original comparison

The probe runs the supplied executable (SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`)
from 0041d730. It supplies one building in the tribe list, active status,
fog flags and projection inputs. The general object list is empty.
0041efb0 and 0041f510 run normally. The only intercepted call is the
final triangle queue submission at 0047d8a0. The probe checks the two
original palette files by hash before use.

- Non-player model 4 visits 0041efb0. Inactive tribes and other tested
  models do not. Under fog, bit 8 at the Tower center admits the fill.
- 0049bb20 supplies the same 32 polar steps used by the outline helper.
  The radius here is 1024. A visible center admits every wedge for
  projection. Otherwise at least one endpoint must be visible.
  0041f510 then checks projected winding and retains zero-area edges.
- The fill byte at 0059bc1b plus four times the tribe index selects
  an alpha palette and opacity. Green uses 0x33, index 228, RGB (47,171,99)
  and alpha 48. The port fills one path of closed triangles per Tower
  to avoid blending shared edges twice. Existing icons draw over it.
- A local Tower can issue its own fill via 0041f160. That separate radius,
  occupant-specific range outlines and cross-tribe draw order remain
  outside this change. The browser uses its existing live, completed
  building criteria. Native construction-list membership is unverified.

The comparison covers 326 views and tribe combinations, including the
Mission 2 view, signed wrapping and both sides of the rim. It matches
5,608 submitted triangles in order with all three vertex colors.
This measures queue input, not original driver blending or rasterization.

### Reproduce

```sh
"$PYTHON" -B scripts/check-native-globe-tower.py "$EXE"
node --experimental-strip-types --test tests/globe-tower-fill.test.mjs
node scripts/local-render/harness.mjs --mission 2 --port 4289 --timeout 420000 \
  --scenario scripts/local-render/mission2-globe-tower.mjs \
  --browser "$CHROMIUM" --output "$OUT"
```

The browser scenario uses the actual minimap and Enter key. It observes
one ordinary marker draw after the transition and forwards every canvas
call. See `tower.json`, `tower.png` and `receipt.json` in the fresh output
directory. The minimap click can shift the projected center by a pixel.
