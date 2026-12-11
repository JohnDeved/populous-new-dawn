# Loose timber in a Tornado

In stock Mission 2 a Tornado damaged Green Hut 71 and released log 4540. On main `7bf950ba54e78c8af6c6cf24f401dde360a68f7b`, the Tornado’s last particle crossed the log’s cell on turns 1811 and 1849. The log stayed at its drop position through turn 2050. [Baseline observations and screenshot](https://github.com/JohnDeved/populous-new-dawn/issues/1456#issuecomment-7630932113)

## Original behavior

The model-20 controller at `0050f490` advances sixteen particles and scans the final particle’s landscape cell. At `0050f9da`, class 5/model 11 keeps a live owner. With an empty or retired owner, contact sets the controller backlink at `+0x91` and airborne bit `0x400`, preserving phase, velocity and RNG.

The real cargo-drop caller `004d58c0` creates a neutral model-11 log in state 4 with 100 wood, physics index 0, and flags2/3/4 of `0x20000/0x304/0x20000000`. The dispatcher `004ed700 → 004a6480 → 004a73d0` visits the log. Phases 0–18 follow the parent via `004a8220 → 0049bcf0`. Phase 19 releases the log and it moves through `004e6d00` in that same visit. Losing the parent consumes an extra random draw. A second Tornado can acquire a descending phase-20 log without restarting its spiral. A reached Brave harvested 100 wood through `004a7860` during carry.

The browser matched 164 contact and movement snapshots across dry and wet landings, occupied and invalid backlinks, lost parent, reached harvest and three second-controller timings. The dry log landed on visit 29. The wet log entered state 2 on visit 30 and retired on visit 31.

### Hut placement

`004980a0 → 004ed8a0 → 004a6cc0` dropped one log from a registered occupied model-1 Hut, bank-2 object 107. The shared type-2 search `004a8660` selected a cell outside the footprint. `004a8ce0` checked neighboring entrances in +Y, +X, −Y, −X order before two jitter draws. The seed advanced from 4817056 to 1327100771. The source position was (24832, 24832, 100) and plan work fell from 300 to 200.

| Native facing | Shape entrance X, Y | Before jitter X, Y | Returned timber X, Y, H |
| --- | --- | --- | --- |
| 0 | 24832, 23936 | 24832, 25856 | 24860, 25853, 100 |
| 512 | 23936, 24832 | 24832, 25856 | 24860, 25853, 100 |
| 1024 | 24832, 25792 | 24832, 25656 | 24860, 25653, 100 |
| 1536 | 25728, 24832 | 24832, 25856 | 24860, 25853, 100 |

### Water and returning ground

Two freshly dropped logs at (16669, 12571, 100) started in state 4, with no controller. The unchanged dry cell offered 100 wood on both visits. Changing only its four vertex heights and water-category nibble put the matched log in state 2 at height zero on the first visit. The second visit retired it and cell wood fell from 100 to zero.

Restoring dry ground at height 100 before retirement of a thrown log produced states 2 → 1 → 7 → 1. In state 7, `004e7a80` moves the log and the dispatcher selects HFX `23 + (((x >> 6) + (y >> 6)) & 3)`. The type-1 draw uses the opaque original palette. The settled log returns to HFX 23 and retires 128 visits later. All 440 scenery visits and both second-controller contacts matched the browser simulation across position, velocity, flags, phase, facing, owner, sprite, countdown, RNG and retirement.

The resting frame uses HFX 23 from the shared effects sheet. The importer decodes the three rolling poses, HFX 24–26, into a 53 × 24 texture. Its read-only check compares the PNG and frame coordinates with the original sprite bank and palette.

| Second-controller contact | Visit returning from 7 to 1 | Visits to retirement | Final X, Y, H | Original `+0x99` age / backlink |
| --- | ---: | ---: | --- | --- |
| None | 16 | 144 | 2934, 8574, 100 | 174 / 0 |
| During state 7 | 24 | 152 | 3506, 7850, 100 | 182 / 1820 |
| After settling in state 1 | 16 | 144 | 2934, 8574, 100 | 174 / 1820 |

The original probe supplied terrain, cargo, controller heading, visit order, and the linked Hut, plan and resident. Sound `0048a050` and footprint display leaves `00450d50` and `004bdd40` were intercepted. Input came from the pinned executable and original data below. The entire native mission and native rendered pixels remain unverified.

## Browser route and controls

The campaign menu opened Mission 2. Production selection and orders brought the Shaman and Braves to the bridge and head 56, earning Tornado on turn 1362. The harness controlled the clock and camera. Both casts used the player’s spell panel and canvas. The first hit Hut 71 and dropped log 4540 beside it on turn 1810. The second cast at the log on turn 2033 reached it on turn 2043.

The pause menu saved the carrying log at phase 7 on turn 2049. IndexedDB readback matched. After Load, all 23 sampled turns matched through release on 2062 and landing on 2071. Its final position was (104.515625, 102.98828125) in browser coordinates. Without the second cast the control retained its wood at (103.05078125, 112.9765625). Hiding only the log in the rendered scene changed 88, 156 and 118 pixels at carry, release and landing respectively. This was a dry landing in local Chromium with SwiftShader. The raised-ground sequence was verified through the original processor and the browser simulation.

## Reproduce

Use the repository’s verified native inputs, a Python environment with Unicorn, and the installed Chromium path in `POPULOUS_BROWSER`. The probe creates a fresh JSON file. The Mac run serialized the original probe and browser on the shared heavy-run lock. [Native environment setup](../../engineering/native-setup.md)

```sh
out=$(mktemp -d)
python -B scripts/check-native-tornado-timber.py "$POPULOUS_EXE" --trace "$out/native.json"
node scripts/compare-tornado-timber.mjs "$out/native.json"
PND_TIMBER_RECOVERY_TRACE="$out/native.json" node --test tests/tornado-timber-recovery.test.mjs tests/loose-timber-placement.test.mjs
python -B scripts/import-loose-timber.py "$(dirname "$POPULOUS_EXE")" --check
node scripts/local-render/harness.mjs --mission 2 --port 4231 --timeout 180000 \
  --scenario scripts/local-render/mission2-tornado-timber.mjs --output "$out/browser" --browser "$POPULOUS_BROWSER"
```

The native trace SHA-256 was `d12ec38241c60efc25e2db92e148991473fc97c892b1f17ad8513a5e1f2221f1`. The browser receipt at runtime revision `0f1ad56c31f12bf73cb05668794fc13d116172d3` had SHA-256 `b50156f32a40743e32d804abefdab1967aaaafa78d74609fc2c56ab9a2d52d22`.

| Input | SHA-256 |
| --- | --- |
| d3dpoptb.exe | `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f` |
| objects/objs0-2.dat | `e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d` |
| data/mwsearch.dat | `0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0` |
| objects/shapes.dat | `ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849` |
| levels/constant.dat | `e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24` |
| data/pal0-c.dat | `6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53` |
| data/hfx0-0.dat | `681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf` |

## Remaining evidence

- Ordinary model-3 submergence at `004a80b0 → 004a6fd0 → 004a6e20` is tracked in #1458. On Mission 3 a supplied Earthquake at (25,79) took authored tree 4 from height 97 to unsupported at height zero on turn 68. It still provided four logs on turn 200. Mission 14 pairs an authored model-3 tree with an Earthquake reward at Stone Head 47. [Mission 3 audit](../../engineering/function-audit-p58.md) · [Mission 14 investigation](https://github.com/JohnDeved/populous-new-dawn/issues/1458)
- Native-model-11 water controls cover detached and thrown timber. A stock campaign terrain change under a newly dropped, never-captured log and the timing of raised ground remain open. The original constructor’s special plan-kind-10 exits, other timber producers and native allocation limits also remain open. [Detached-log audit](../../engineering/function-audit-p75.md)
- The separate 10,800-visit loose-timber age limit and the class-10 building-face carry path have their own evidence. [Timber expiry](https://github.com/JohnDeved/populous-new-dawn/pull/1453) · [Building fragments](https://github.com/JohnDeved/populous-new-dawn/pull/1455)
