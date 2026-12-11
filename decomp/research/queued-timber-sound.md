# Queued timber work sound

In [#1178](https://github.com/JohnDeved/populous-new-dawn/issues/1178), a Brave
carrying 100 timber starts work at a second tree. The
[pre-fix browser comparison](https://github.com/JohnDeved/populous-new-dawn/issues/1178#issuecomment-7635760174)
showed immediate WebAudio submission with the carry object still selected.
The visible work cycle restarted at frame 0.

## Original visits

[Command 7](../generated/004340a0.c) uses 004d4f40 for the approach and
[004d50d0](../generated/004d50d0.c) on work entry. The latter stops movement
and selects row 6. The Brave switches from object 72 to 88, retaining the
in-range frame. The first work visit enqueues cue 1 through 0048a050 with
flags 0x10 and leaves 19 turns. [draw_main](../generated/004a4960.c) visits
0048a900 before draw_1 and the conditional animation pass 004ee770.

| Last carry frame | First work frame | Additional advances before submission |
| ---: | ---: | ---: |
| 0 | 1 | 0 |
| 1 | 2 | 3 |
| 2 | 3 | 2 |
| 3 | 0 | 1 |

The mixer binds the work object, waits for frame 1 and rejects an object
mismatch at that frame. A dead or missing owner retires the request earlier.
After a supplied completion, a matching object can play again on a later
cycle. Allocation and each submission draw a sample separately from the
cosmetic stream. The gameplay seed stays unchanged during the audio passes.

## Reproduction and limits

Run from the root with the documented native environment and fresh output paths.

```sh
"$ORACLE_PYTHON" -B scripts/check-native-timber-cue.py "$POPULOUS_EXE" --trace "$OUT/trace.json"
node --test tests/queued-timber-sound.test.mjs
node scripts/local-render/harness.mjs --mission 10 --port 4248 --timeout 175000 --scenario scripts/local-render/mission10-timber-cue.mjs --browser "$CHROMIUM" --output "$OUT/browser"
```

The [21-case probe](../../scripts/check-native-timber-cue.py) pins the D3D
executable SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
and three data files. It supplies the reached goal, worker, tree, counters,
listener, animation visits, device responses and completion timing. Footprints
are intercepted in the arrival controls. The probe does not run pathfinding
or an entire original mission.

The browser starts Mission 10 from All Missions, enables sound through Options
and queues trees 108 and 109 for Brave 120 with Ctrl-clicks. Camera focus
assists picking. The observer compares the frame before animation with rendered
sprite metadata and WebAudio start and ended events. Physical latency, skipped
original draw passes, exact approach duration, mounted workers and the whole
mixer remain outside this comparison.
