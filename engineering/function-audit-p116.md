# Bounded selection, flyby, and Spy tower assessments

Publication base: `45832b34b0729e89889fc7c84920705a83f8a74e`, app tree `bb3446e00cbd5324cb92d1e3dd4cfe681187c584`. No app code changes. Native evidence is static D3DPopTB.exe code and data (SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`), not native execution.

## 00424ab0 · Partial · Order admitted clipped-selection polygon rows by angle

The call at `004232da` has bytes `e8 d1 17 00 00`. The leaf reads nonzero packed IDs with a 32-byte coordinate stride, folds an axis only when both the low (`<=0x0800`) and high (`>=0xf800`) thresholds are present, uses integer division for the centroid, wraps signed word deltas, reflects Y, and swaps neighboring entries only when the left angle exceeds the right.

The exact `selection-mesh.ts` blob `33037148fb466d7d3006c2adce70ecbf1055f977` provided the real admitted IDs, coordinates, keys and actual delegated sort results. The two controlled drag placements and all four quadrants produced 60 rows (4 triangles, 48 quads and 8 pentagons), including 12 rows folded by the native rules. Every key and order matched an independent oracle for this leaf's arithmetic and stable insertion ordering, using the same angle primitive on both sides. For example, the seam row `[1,17,21,24]` had centroid `[65500,10518]` and sorted to `[17,1,21,24]`; the ordinary row `[2,10,13,26]` had centroid `[10939,10842]` and sorted to `[2,13,10,26]`. The 60-row trace SHA-256 is `546f1b0b54e2cca22961f13d3ee326e72712704dba133b8a6f41f5eca5c2eb87`.

Synthetic controls are not stock rows. For `[(63000,400),(2048,500),(3000,900)]` the port folds X while the native branch does not, so general wrap parity is explicitly excluded. The same-ray synthetic control preserved equal-key order. This credits only angular ordering for the observed rows; it does not assess clipping, projection, admission, fan output, or the shared angle primitive itself.

## 00449c40 · Missing · Initialize the kind-4 flyby interest-point track

The native kind-4 initializer decodes the target (fixture packed word `0x0504`), sets up the track ramp, and initializes interest-point state separately from subsequent frames. In real port `stepFlyby` calls, supplied opcode `1212` with `[4,5,0,20]` reached frame 6 and threw “Native flyby interest-point tracking has not been ported”; the kind-4 track frame remained 0 and heading stayed 73. Kind 2 (`1210`) advanced the corresponding route and began changing the heading on frame 7. The tested `flyby.ts` is byte-identical across the evidence copy, `f20b42f0`, `43eb7b26`, and the publication base (Git blob `20e634f13dd155aeb7ad0f63a09d4a82a20b42d4`). This is a supplied opcode fixture through the real scheduler, not an ordinary campaign activation or native dynamic measurement.

## 00449d80 · Missing · Step the active kind-4 flyby interest-point track

The separate native frame handler performs midpoint retargeting, heading and dirty-state updates, and track retirement. The exact same `1212` negative fixture stops before the port has a kind-4 track to step, while the independent kind-2 positive exercises the scheduler and changes heading. This supports an absent kind-4 path, not a comparison of native per-frame values. Native dynamic behavior was not measured, and the unidentified kind-6 path `0044a050` is not assessed here. Flyby trace SHA-256: `84a615daa9faa42de4f80f177a684242916609258ed6cb100ad608779c6382e9`.

## 00502090 · Partial · Refresh the lower Spy tower terrain marker

Native model 5 selects the lower tribe bit on the dirty-mask route. The port now refreshes the player/first eligible Spy low channel over wrapped tracked spans and the matching dirty allocation, including removal after public ejection. [PR #1407](https://github.com/JohnDeved/populous-new-dawn/pull/1407) reports an exact Chromium M1 trusted-canvas enter/eject trace at the deployed app tree `b146cf008e9f74acd228d4a0bfb4e6abcd5d7d30`: 0 → 109 → 0 marked cells. The marker helper is byte-identical at the historical and publication trees (Git blob `8fdcbbcd8ded53bae372aa37beab3acc7486c955`); browser was not rerun at the publication base. The exact publication checkout's CPU suite passed all nine tests in `tests/live-spy-tower-markers.test.mjs`, including wrapped/overlapping spans and supplied-model Armageddon turnover: an admitted cast clears occupied markers, while the no-cast and rejected-cast worlds retain them. That teardown is CPU evidence, not proof of browser spell UI. The primary browser trace was not independently replayed for this audit.

This supersedes only the prior missing low-channel lifecycle observation. Other native channels, native stencil dimensions, downstream Spy visibility, and full terrain rebuild are not credited.
