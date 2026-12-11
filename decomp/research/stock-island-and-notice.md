# Mission 10 rising island and Mission 2 checkpoint notices

Both comparisons use the campaign and original inputs from main `7bf950ba54e78c8af6c6cf24f401dde360a68f7b`, app tree `19cf2556a8d765c3fab71ae647485ef2d0a032ca`. The reference executable is `d3dpoptb.exe`, SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Use a private, fresh browser profile for the two Mission 2 runs. Commands assume the repository's locked dependencies and the native Python environment from [native setup](../../engineering/native-setup.md).

## Mission 10 — source tree and receiver

The deterministic World run boards Blue Boat 62 on turn 122, takes the party across the water, fights the defenders with earned Blast and directs the surviving Warriors to worship on turn 282. The first Totem completes on turn 548. Its two Earthquake effects have distinct IDs 1232 and 1233 at `(23,-133)` and `(73,-65)`. The Erosion Totem appears. The boat is authored slot 109. Its [cold-start preparation](mission10-boat-prepared-state.md) moves it to native `(9586,6002)`.

The probe reads the four native terrain corners and the live scenery in receiver cell `(1,32)`. It records the first change across all 281 samples from activation through turn 828, including visit 275 at turn 823. All four heights stay zero and the cell contains no tree. At each sample the probe finds authored tree slot 90 (World ID 44, model 1) among the live trees in source cell `(64,4)`. All four source heights stay `[90,90,85,65]`. The probe prints changes if a later implementation moves the terrain or scenery.

```sh
node scripts/probe-mission10-rising-island.mjs
node scripts/local-render/harness.mjs --scenario scripts/local-render/mission10-rising-island.mjs \
  --port 4219 --timeout 150000 --output work/orchestration/island-receiver
```

The browser opens Mission 10 through the selector and settles its introduction. It advances complete simulation turns to turn 120 before issuing the rally order on turn 121. The route uses selection, movement, boarding, targeting and worship commands, with a fixed receiver camera. This timing keeps screenshot and startup delays out of the battle. In the 1440 × 1000 SwiftShader capture the party boarded at turn 238, worshipped at 398 and activated the head at 664. At turn 939, visit 275, the receiver still had four zero corners and no live tree. The two earthquakes and next Totem confirm that the first Totem fired.

On stock `levels/levl2010.dat` (SHA-256 `0b0e073e0214597db814d3b69ba565127ea3df58cf5f46e6796466b7059c9f5d`), model 89 is slot 143 and receiver model 90 is slot 144. The capture window starts at packed cell `(52,122)` and wraps on the 128 × 128 map. Reproduce the raw count with the following command and the verified local game root in `GAME`.

```sh
python3 - "$GAME/levels/levl2010.dat" <<'PY'
import hashlib, struct, sys
from pathlib import Path
level = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(level).hexdigest() == '0b0e073e0214597db814d3b69ba565127ea3df58cf5f46e6796466b7059c9f5d'
rows = []
for slot in range(2000):
    model, cls, owner, x, z = struct.unpack_from('<BBBHH', level, 0x14043 + 55 * slot)
    dx, dy = (x // 512 - 52) % 128, (z // 512 - 122) % 128
    if cls and dx < 25 and dy < 25:
        rows.append((dy, dx, slot, cls, model))
print(len(rows), sum(row[:2] <= (10,12) for row in rows), [row for row in rows if row[:2] == (10,12)])
PY
xcrun llvm-objdump --disassemble --start-address=0x478c60 --stop-address=0x478ee0 "$GAME/d3dpoptb.exe"
```

The count is 49 authored records, 24 through the candidate cell, whose only raw occupant is `(10,12,90,5,1)`. At `00478d25` the original reads the **live** cell head, resolves the object at `00478d29`, then filters by runtime flags and the 50-template limit. `00478d5d` writes an admitted row. `00478e5e` zeroes the source terrain after capture. The unresolved observation for [#1448](https://github.com/JohnDeved/populous-new-dawn/issues/1448) is the source object's actual admission during stock play. Record its live ID, flags and six-byte template, then the model-90 allocation result, state-13 link at +0x95 and the same object's standing handoff through `004f1590`. The existing [receiver export](../generated/00478ee0.c) describes those branches. An authored slot count cannot establish admission or successful allocation.

## Mission 2 — unread Tornado instruction

Train eight Warriors at the camp, worship at the Land Bridge head, then send the Shaman and followers to the Tornado head. The CPSCR074 branch sets variable 11 when the remaining head count is two at old turn 2801. It creates a single lifetime-zero instruction, string 642, serial 2 and creation flags `0x2d1`. The browser sets its vertical-motion flags during drawing. Ordinary Save Game persists the effective flags and the instruction stays closed. A second Chromium process opens the same task profile. Main Menu → Load Game replaces the World synchronously, exposing the same saved turn, latch, serial, lifetime, effective flags and age. The browser check reads the committed IndexedDB row and samples the replacement before another poll. The harness holds the first rendered frame for the closed-badge screenshot, then resumes the ordinary 1× scene clock and samples both eligible polls after their turn completes. The badge persists at turns 2866 and 2930, ages 65 and 129. Keyboard activation then shows the full Tornado instruction. In the normal-speed run on `feeff687`, public Save and the first resumed World both had turn 2824, age 23 and effective flags `0xc02d1`.

```sh
profile="$PWD/work/local-render-profiles/m2-notice-comparison"
for phase in save reopen; do
  node scripts/local-render/harness.mjs --scenario scripts/local-render/mission2-notice-checkpoint.mjs \
    --mission 2 --profile "$profile" --port 4219 --timeout 150000 \
    --output "work/orchestration/m2-notice-$phase" || exit 1
done
python scripts/check-native-mission2-notice-checkpoint.py "$GAME/d3dpoptb.exe" \
  work/orchestration/m2-notice-save/receipt.json
```

The CPU comparison uses stock `levels/cpscr074.dat` (SHA-256 `03931ad1bc69860177c0a0d7d850db46b268683bf95b274926e18fe1f8a5d9db`), its words 400–441 in a reduced script and its original field descriptors. The real browser receipt supplies the old turn, variables, remaining head count, RNG and next serial. The probe supplies one queryable native head, a tribe record, empty notice slots and output height 480. It intercepts sound at `0048a050`. Original VM and notice allocation produce type 3, variable 11 becomes 1, and `00431970` packs `d10200000000000000008202000000000000000000000300`. Age is zero before the first native presentation visit. A second pack supplies the saved browser age and effective flags to the existing native row. `004319e0` clears its packed buffer and live row at that boundary. Two eligible original VM polls retain the latch and produce no replacement.

For [#1449](https://github.com/JohnDeved/populous-new-dawn/issues/1449), obtain a real ordinary Windows v107 slot containing this unread notice. Record its packed bytes at disk read, the live and packed tables after `00426f8d`, the first presented badge and the next two eligible polls. The default browser behavior preserves the notice. A product decision about matching the original needs the paired ordinary slot observation. The [original reference runner](https://github.com/JohnDeved/populous-new-dawn/issues/1020) and [native save capture](https://github.com/JohnDeved/populous-new-dawn/issues/83) track those dependencies.
