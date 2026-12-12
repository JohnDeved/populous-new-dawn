# Spent Vault of Knowledge, building state 5 (#1477)

## Player path and controls

In All Missions, start Mission 3, dismiss the opening notice and resume.
Choose the Shaman portrait, center on the Temple Vault with the minimap,
then click the Vault. Leave the Shaman to pray, enter and depart.

At `c4ee7abc2e1bbba55e091aa6208772a77ef1331a`, the rendered route issued order 33 for Vault
92. Closing began on turn 1412. On turn 2015 the Temple was available
and the reward marker was gone, but the body remained visible at height
229 on model 152 with the same nine occupied cells. The independent
simulation control issued the order immediately after level start.
Closing began at 1061 and the building was still present at 2000.
Without an order the Vault stayed active on model 154 with no reward.

## Original calls

`scripts/check-native-vault-retirement.py` maps the supplied executable
SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
It verifies the raw shape and object banks, executes the shape loader
with file I/O supplied, and registers the footprint via 00403a00.
The real portrait, minimap and world click belong to the separate browser run.

- On the supplied phase 8 entry, 0043c7a0 starts the 153 to 155 morph
  on object 152. It sets building state 5, initializes that state and
  sets the 40-visit timer. The probe supplies recovery, facing and
  positional sound consumers. The model-18 descriptor at 005a77c8 is
  0x78000. Apply the 00403610 damage exemption before the dispatcher.
- 00403280 skips a model-18 visit while bit 0x40 is set on the level.
  With the bit clear the real dispatcher calls 00407060. Visit 40
  selects object 155 and sets a delay of 64. Visit 104 calls 0040baf0
  with mode 1. Its 004b9ef0 walk marks all 25 nonempty shape cells
  with 0x100000. All nine footprint cells remain occupied.
- Starting at visit 105, the signed height at +0x41 drops by six per
  visit. Sound 0x9f is requested before subtraction when the low five
  counter bits are zero. With the supplied Mission 3 phase, requests
  after closure are on visits 123, 155, 187, 219 and 251.
- Visit 275 reaches -797. Visit 276 reaches -803, below the strict
  -799 boundary. 00403860 releases the footprint, and 004edcf0 clears
  the class. The 25 shape marks still exist at that boundary. The port
  uses its existing model-zero removal path. The inactive trigger stays
  in the list to preserve the one-use reward and its provenance.

The probe compares every scheduled visit including the initial handoff
with the ordinary Mission 3 simulation. Inputs include the building pose,
the height at its shape origin, player and building records, and a
zero-based counter advanced with the port turn. Native 004ed8a0 seeds
the counter by allocation class. Full initial allocation order, mixed
class scheduling, other terrain changes, audio playback and native
rasterization are outside this comparison.

## Reproduction

Use a new output directory and the documented local environments.

```sh
node --experimental-strip-types --test --test-concurrency=2 tests/{game,vault-descent,vault-collision}.test.mjs
"$PYTHON" -B scripts/check-native-vault-retirement.py "$EXE"
node scripts/local-render/harness.mjs --mission 3 --port 4284 --timeout 690000 \
  --scenario scripts/local-render/mission3-vault-retirement.mjs \
  --browser "$CHROMIUM" --output "$OUT"
```

The browser scenario checks an actual committed checkpoint during descent,
Load after advancing past it, the replacement world before its first turn,
the resumed mesh height, then reward retention and mesh and footprint
removal. See vault.json, the before, close, descending, resumed and late
frames, and receipt.json. The portable tests cover the delay, descent and
retirement across saves, restart and malformed saves. A checkpoint stalled
on a completed closing morph has no valid remaining timer or descent
height and fails the current-format gate without a storage write.
