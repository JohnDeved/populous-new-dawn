# Five bounded runtime assessments

Baseline: `3ae7bce3648c3a2c88e9934f42229b1279b80f10`, app tree `42e1d0a46891aa0325ecac929d6c7070bb467334`. Native source: D3DPopTB.exe SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Original executable, assets, and screenshots are not included.

## 0040b4f0: completed Hut upgrade wood deficit

Original call at 0040513f uses the next-model wood deficit to decide whether to start upgrading; the fetch caller 00405354 is a separate scope. In the live M1 test, Brave 1186 enters Hut 36 without injection. At T175, only the maturity and available wood are supplied. Wood amounts 0 and 299 do not admit an upgrade at T176; 300 and 301 in the entrance cell do (model level 2, one-third complete). 300 on the adjacent tile does not. This does not test the original search, work-command handoff, or other callers.

## 00465c50: Boat waiting for a matching pending passenger

Original caller chain 00463780 → 00463e80 → 00465c50 checks pending non-water riders and the first vehicle route cell under its movement and delay gates. The live M5 Boat uses an actual aboard Warrior and supplies only the pending rider's route and fixture motion. A same-tribe rider and matching vehicle-route cell hold the Boat in place with speed −1. A wrong cell, a land-only leg, or a different tribe each allow 110 packed units of movement; passenger count stays one. Changing the matching cell after two hold visits releases the Boat on the very next visit. This is a per-visit guard, not a match for the original retained delay counter.

## 004a1720: ordinary Followers pane background

The prior isolated native replay registered the real pane through 0044c650(4), invoked the real renderer and coordinate scaler, and observed submission of the background using HFX 712 (32 × 32). At 640 × 480 the root fill spans 100 × 277; at 1280 × 960 it spans 200 × 554. The original sprite metadata was decoded from private assets; this replay observes the quad, not final rasterization. Its original standalone probe Git blob was 0b0fff1de876178333e35008a62877e5bba71fe6.

Independently repeated in a sandboxed browser at the exact app tree: from ordinary Mission 1, Spells loads the normal command background, Followers switches to the decoded follower panel at 100 × 277 logical pixels (150 × 415.5 displayed), and switching back restores the original background and dimensions. A second run reproduced all three arms using only public UI, with no scene observer or page errors. To repeat against a running local app, use `POPULOUS_URL=http://127.0.0.1:3000 node scripts/check-followers-root-browser.mjs`. No match is claimed for absolute placement, frame styling, native input, general rendering or pixel equality.

## 004d5b60: missing ordinary Brave underwater descent step

The original health/water predicate and native person dispatcher lead to state 2. Static model-2 path subtracts 16 from height on the early submerged visit, with a threshold at −256 before the later death handling. In the port M1 probe, authored Blue Brave 13 starts alive. Supplying the unsupported cell at packed (3328, 256) removes him on tick 1 with a single splash and no descent; the matched authored dry control survives. Further controls started the same wet actor at (state, height) (10, 0), (2, 0) and (2, −16); all remove immediately without changing the starting native height. This is not a native CPU replay, a natural fall trace, or an audit of every drowning model or corpse producer. Reproduce from the repository root with `node --test scripts/acceptance/p44/live-drowning-state2-gap.mjs scripts/acceptance/p44/p44-drowning-initial-state.mjs`. These historical checks describe the observed gap and are not ordinary CI assertions.

## 004da5b0: missing workshop command-8 restart in substate 11

The original branch at 004da614 assigns animation mode 0x2f, clears assignment bit 0x100, and resets the timer on this zero-auxiliary restart. In controlled live M10, authored Brave 119 is assigned an active command model 8 targeting Boat House 61; supplying substate 11 and zero auxiliary with assignment 0 or 0x100 leaves animation mode 0, timer 42 and the supplied assignment unchanged. A separate public M15 route ordered Brave 71 to authored Boat House 120 at T82: substates 1, 4 and 5 were followed by occupied substate 10 at T134; he stayed there until exit at T734, and did not naturally reach 11. This distinguishes the controlled restart from ordinary observed production and does not characterize soldier training or native whole-workshop timing.

Reproduce from the repository root with `node scripts/acceptance/p44/workshop.mjs` and `node scripts/acceptance/p44/public-m15.mjs`. These historical checks do not constrain future fixes.
