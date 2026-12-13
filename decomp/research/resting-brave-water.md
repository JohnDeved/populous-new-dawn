# Resting Braves entering water

## Mission 8 Blast pushes a resting Brave into water

The check is `scripts/check-native-resting-brave-water.py` and the model-side regression is `tests/resting-brave-blast-water.test.mjs`.

### Provenance

- The check asserts native D3D executable SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
- Values below come from the diagnostic this check was condensed from, with exported terrain JSON SHA-256 `8a815a51420c8189c3f15108fb206b1b18c04a67fcfb28789a86dae01613eef8` and `gameFlags` 0.
- Person position, turn and motion fields follow `scripts/check-native-construction-order.py` plus standard person offsets.

### Original control flow

`004d32b0` is the per-person dispatcher. It calls `004d43a0` after the resting controller. `004d43a0` checks `004eeff0` and enters state 2. Subsequent visits dispatch `004d5b60`.

### Conditions

- A prepared synthetic one-person registry holds Brave 129 (model 2), with tribe view zero and the original EXE constants.
- Active terrain (heights, flags, categories, building ids, walk mask 0) is exported from the model world.
- Animation `004d4040` (sets render flag `0x100`), audio `0048a050` and effect allocation `004ed8a0` are intercepted and return 0. The dispatcher, the resting controller, `004d43a0`, `004eeff0` and `004d5b60` run natively without interception.
- Each turn enters `004d32b0` for person `p` and must reach the stop address within 200000 instructions. An emulator error or reaching the cap fails the check.

### Reproduction route

The export calls `createWorld(8, 'scalable')`, ticks 160/12, selects Brave 129 and commands it to (-59, 87), ticks 30/12, selects the blue Shaman, casts `blast` at (-59, 85) and ticks 15/12. At turn 205 it requires `u.flight` to exist and to be the same object as `u.native` (`u.flight === u.native`) before exporting. That snapshot holds state 19, previousState 17, substate 5, x/y/h 52480/40371/0, velocity 0/-70/-109 and life 1000.

### Measured native result (turns 206-222)

- Turn 206 enters state 2 at 52480/40334 with h 0, three animation calls, entry sound 17 for `p` and splash allocation 7/65.
- Turns 207-221 stay in state 2 with life 1000 while h falls 16 per turn to -240 and x/y drift. No intercepted calls occur.
- Turn 222 reaches state 3 with life 0 at 52179/39882 and h -256, with sound 16 and one animation call.
- Sound 17 for `p` and splash 7/65 each occur once in the whole trace, both on turn 206. The full x/y/h/state/life table is `EXPECTED` in the check.

### Browser evidence

- Baseline `52472f748c487a96d7740365e58247fcdb93ee6a` removed Brave 129 at water contact on turn 206.
- Gameplay revision `97c132e599ae0a83f750b04915106f1831d026a4` was played through the shipped Mission 8 selector in Chromium with player clicks and the QA-stepped clock. The Brave entered the water at native x = 52484 instead of 52480, kept HP 50 through turn 221 and was removed at 222, matching the native timing.
- A dry cast near (-61, 87) leaves the Brave at HP 50.
- The store test saves at turn 214 and resumes to the same outcome. No browser reload is claimed.
- Evidence is in [the rendered comparison on PR #1589](https://github.com/JohnDeved/populous-new-dawn/pull/1589#issuecomment-7659806805).

### Scope

The native trace covers this route only, for Brave 129 under the conditions above, from the dispatcher through `004d43a0`, `004eeff0` and the later `004d5b60` visits up to turn 222. The original trace does not verify rendering, the later corpse or other models. No full run of the original game was made. Person flag words are not asserted. The earlier controlled Mission 1 non-flight gap remains open.

### Repeat

- On macOS run Unicorn where `sysctl -n hw.cachelinesize` succeeds and returns a positive value. If that check fails, stop before running the probe. From the repository root, in the prepared native Python environment with Node available, run `python -B scripts/check-native-resting-brave-water.py <original-executable>`.
- A pass prints one `OK resting Brave water` line. A missing or non-native `u.flight` stops the Node export and `check_output` raises `CalledProcessError`. A row mismatch, early exit or a misplaced or repeated sound 17 or splash 7/65 raises `AssertionError`. An emulator failure or cap prints `FAIL turn ...` and exits 1.
- Run the model-side regression with the project's test runner, for example `node --test tests/resting-brave-blast-water.test.mjs`.

## Mission 23 Flatten

Measured on `88aa1f1c9ac72ad14c31b22a3865ddd13c2cfb36` with `scripts/check-native-flatten-resting-drowning.py`. Browser screenshots are in [PR #1593](https://github.com/JohnDeved/populous-new-dawn/pull/1593#issuecomment-7661116487).

**Route.** The replay ran in Chromium at 1440 × 1000 with QA-controlled focus and 1/12-second turns. Ctrl + right-click the Flatten card at turn 160. At 7504 move Brave 217 to (57, −59). At 7528 Shaman 212 casts Flatten at (57, −55).

**Finding.** At baseline `9eb6b5b` the resting Brave held height 123 above ground height 10 through 7551 and vanished on 7552. At `88aa1f1` he moves downhill to height 97 at 7540. He enters water on 7552 with cue 17, one splash 7/65 and native life 1000. He reaches height −128 at 7560 and keeps 50 displayed HP through 7567. On 7568 he has height −256, life 0 and state 3, and the browser shows him gone.

**Scope of the fix.** The game collects the people reached by Flatten's terrain notifications for this turn only. An earlier terrain edit can leave flag 4 set. Relying on that flag alone also changed Mission 1 prayer timing, Mission 3 fire panic and Mission 18 sermon timing. The controls are `tests/live-authored-worship.test.mjs`, `tests/flame-cell-order.test.mjs` and `tests/mission18-recurring-preacher.test.mjs`.

**Reproduction.** On macOS, use the cache line check above before starting the native probe.

```sh
python -B scripts/check-native-flatten-resting-drowning.py "$D3D"
node --test tests/flatten-resting-drowning.test.mjs
```

The native check passed on D3D SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f` with JSON input SHA-256 `2d4aa6f94b2046b71ac607b4a911c53cdaaccb54aa383ad6c9f2b803330520c8`. All 32 rows from 7537 to 7568 match the model for x, y, height, state, previous state and life. The Node test covers the store checkpoint at 7560.

**Proof boundaries.** Native `004d32b0` was supplied one person on turn 7536, a zero tribe view, turn and counter, and port terrain deltas plus notification bit 4 through 7552. Animation, sound and effect allocation calls were intercepted. Dropping bit 4 changes the intermediate path from 7546 and keeps the same entry and death turns. The controlled unsupported M1 case, other classes, the corpse and the original game spell and mission remain unverified. No hardware-performance claim is made.
