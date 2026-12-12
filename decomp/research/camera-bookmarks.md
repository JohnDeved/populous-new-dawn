# Camera bookmarks

Implemented in `61b29c8` on 2026-09-13. Reuse the existing exports and comparison;
another Ghidra export is unnecessary unless investigating an uncovered branch.

## Established behavior

`004aab80` actions `0x1e..0x21` save four slots; `0x22..0x25` recall them.
The native key records at `005d63d0..005d6424`, loaded by `004891d0`, bind
Shift+Z/X/C/V to save and Z/X/C/V to recall. Stored state is x, y, and heading.
Unset slots produce no recall command. Save emits sound arguments `(0,221,1)`;
the recall consumer emits `(0,222,0)`.

Recall queues command `0x16` through `00479dd0`. Consumer `0043de90` resolves the
coarse cell to its center: `(coordinate & 0xfe00) | 0x100`, then uses the existing
camera focus planner. The first implementation targeted the lower edge; executing
the consumer during review exposed and corrected that parity difference.

## Evidence and reuse

Run `.tools/decomp/oracle/bin/python scripts/check-native-camera-motion.py <executable>`.
It checks the physical key-record bytes, invokes native save/recall actions, checks
stored state and queued commands, then executes the recall consumer and observes
its cue and focus target. Earlier batches compare native planning and movement to
`app/camera-motion.ts`. Executable identity is checked by `native_cpu`; SHA256:
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Reviewed export hashes/tool metadata are in `decomp/exports.json`.

`scripts/check-browser-camera-smoothing.mjs` checks actual browser key events,
independent slots, movement, wrap, cues, and overview transition. Runtime ownership:
`app/scene-input-runtime.ts`, `app/scene-camera-runtime.ts`, and `app/audio.ts`.

The CPU harness supplies input/cleanup, globe updates, and sound consumers; it checks
arguments, not actual sound playback. Physical key records are inspected, not an
emulated Windows keyboard event chain. Browser checks establish the browser adapter.
The evidence does not establish persistent saved bookmarks or every original modal
and input-lock branch. These remain separate questions if future work needs them.

## Held-key boundary

The browser bookmark handler ignores `KeyboardEvent.repeat` for these eight
save/recall chords only. A later separate press remains effective. This prevents
holding a save chord from overwriting the captured position and replaying cue 221,
or holding recall from reissuing focus and cue 222. Other held camera keys are
unchanged.

The atlas's `press` label alone would not establish the repeat boundary. The
retained `original-startup-movies/input-player/keyboard-producer.asm` shows the
buffered DirectInput device call at `0052ca4f`, 16-byte records, `dwData & 0x80`,
and the loop bounded by returned record count. `input-dispatch.asm` dispatches
that record through the keyboard callback at `00526b34..00526b4a`. In the pinned
executable, gameplay calls `00526a80` with callback table `005cdb98` at
`004aa59c` and `004aa700`; the table's first pointer is `004a9d90`.
Microsoft's [Buffered Keyboard Data documentation](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/ee416238(v=vs.85))
specifies that this input path does not generate character-repeat events while a
key remains held. This is static byte/API evidence, not a new native execution or
a claim about other input backends or focus reacquisition.

`tests/camera-bookmark-press.test.mjs` executes the extracted shipped key handler
and bookmark consumer with supplied scene/focus boundaries. It checks all four
save and recall slots, held repeats, separate presses, modifiers, existing input
locks, and unaffected held navigation. It does not establish rendered motion or
audible output.

## Bookmark recall while the globe is open

[Issue #1471](https://github.com/JohnDeved/populous-new-dawn/issues/1471) extends
the earlier bookmark check through the native globe update. At
`5fb0ac6c6b49d742240dafacd4df72323b39bb64` the browser returned to ground
when Z recalled a valid slot in the settled overview. The ground was visible,
the globe was hidden and `drawMode` was still 2. Campaign query 1139 observes
this field. Ordinary Return correctly reported mode 0.

### Original control

With the pinned executable above, Python 3.9.6 and Unicorn 2.1.4, run

```sh
.tools/decomp/oracle/bin/python -B scripts/check-native-overview-bookmark.py "$POPULOUS_EXE"
node --experimental-strip-types --test tests/globe-bookmark.test.mjs
node scripts/local-render/harness.mjs --mission 1 --port 4267 --timeout 420000 \
  --scenario scripts/local-render/mission1-globe-bookmark.mjs \
  --browser "$CHROMIUM" --output "$OUTPUT"
```

The probe enters [004aab80](../generated/004aab80.c) at the save, empty-slot
and recall actions. It runs [00479dd0](../generated/00479dd0.c) and passes the
actual ten-byte queue record to 0043de90. It calls the five consecutive
camera controllers from [004a4960](../generated/004a4960.c) in order, from
00418950 through 00417c40. With mode 2, [00418270](../generated/00418270.c)
finishes the movement on the first step. The 0041ef80 → 0042d060 path writes
the texture center (5376, -9984), equivalent to (5376, 55552) on the map.
Mode remains 2 with no morph or view transition. Setting the manual pause bit
does not change that result. The mode 0 control takes 24 steps for the same
(8571, 56562) starting position, heading zero and saved (5371, 55602, 1442).

Only the sound call is intercepted. The test supplies the camera, slot flags,
action IDs, command delivery and controller visits. It does not execute a
Windows keyboard loop, campaign playback or native rendering. The pause case
observes controller behavior given a visit. It does not measure paused cadence.

### Browser control

From All Missions → Mission 1, skip the introduction, dismiss opening messages
and press Shift+Z. Return opens the globe. X has no saved slot and leaves the
view alone. Return twice checks the ordinary exit and reopens the globe.
Right drag 100 pixels left and 30 down, stop and release. Z recalls the saved
cell center on the globe. Return restores the ground preset and bearing there.
The opening flyby skip can vary the starting position by a few units. The test
derives the exact cell center from the saved coordinates. The scenario records
trusted keys, scene visibility, mode, center and heading with no world writes.

The paused camera smoothing check also verifies that the saved target remains
on the globe for a camera step, then checks the ground preset and original bearing
after Return. The portable tests execute query 1139 with a supplied destination.
Interruptions that actually discard overview also clear mode 2. Other scripted
camera actions, a native bookmark during a transition and persisted bookmark
slots are outside this comparison.
