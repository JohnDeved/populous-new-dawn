# Firewarrior range on the full globe (#1490)

## Playable route

Start Mission 10 from All Missions, dismiss its opening notices, and
center on Blue Tower 96 via the minimap. Press Enter to inspect the empty
Tower and again to return. Click Brave 121 and the Firewarrior Training
Hut 98. Wait for the newly trained unit to leave the school, select it,
click Tower 96 and press Enter after it enters.

At `0578909437b6be7a1b2c59cb16219f276ecd5106`, the run observed training at
turn 276. At turn 382, occupant 1075 was in the first slot, model 6,
height 63, game flags zero. The globe drew an icon and fill at (619,500)
but none of the expected 32 outline quads. The first corrected run drew
all 32 in opaque Blue (#333fcb) on turn 384 with the same center, slot
and height. The 4096-unit fill remains independent of the 3328-unit ring.

## Native comparison

Start the supplied executable at 0041d730 with the same controlled list,
palette, projection and slot inputs as the [local fill probe](globe-local-tower-fill.md).
Use the same executable and balance hashes. The probe additionally supplies
the first occupant’s current cell, building index and height. It observes
0041f370 and its return at 0041f35d so later footprint quads are excluded.
0041f160, 005200f0 and 0040a3f0 run without interception. Only final queue
submissions are replaced.

- 005200f0 reads mask 2 at 0089d17c (game flags). When set it returns 19.
  Otherwise it uses the byte at 005a71a4, always 11. It clamps signed
  person height divided by 128 to bands 0–7. The stock multipliers at
  005aa558 are 204, 230, 256, 281, 307, 332, 358, 384. The first
  diagnostic omitted the shipped balance and saw all 256, producing
  length 15 instead of 13 at height 63 with the Tower bonus.
- 0040a3f0 reads the person’s current cell. Flag 0x200 and a model 4
  building at the low ten bits of its building index add four to the
  scaled base. Force the result odd and shift left eight in 0041f160.
  The Tower anchors the ring. Adjacent cells, the person’s current order
  and building elevation do not set the ring length.
- The controlled matrix checks exact radius and projected ARGB vertices
  for 145 Firewarrior cases including clipping, band limits and a
  non-Tower building control. Across 203 specialist cases, 3,911 quads
  matched. The probe also retains the local and other-tribe fill checks.
  The browser test requires the entire ordered ring and fill geometry.
  It never injects a trained unit.

## Reproduction

```sh
python -B scripts/check-native-globe-tower.py "$EXE"
python -B scripts/check-native-melee-engagement.py "$EXE"
node --test --test-concurrency=1 tests/globe-tower*.test.mjs
node scripts/local-render/harness.mjs --mission 10 --port 4297 --timeout 420000 \
  --scenario scripts/local-render/mission10-globe-firewarrior.mjs \
  --browser "$CHROMIUM" --output "$FRESH_OUTPUT"
```

The generic engagement calculation shares its final scaling arithmetic.
Its order policy is unchanged. Command 19 arrival, nonlocal garrisons,
original framebuffer pixels and hardware performance are outside this result.
