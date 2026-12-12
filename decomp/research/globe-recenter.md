# Right release on the full-screen globe

[Issue #1439](https://github.com/JohnDeved/populous-new-dawn/issues/1439) concerns
the full-screen view entered with Return. The Scanner Map has a separate picker.

## Reproduce

From the repository root with the [native environment](../../engineering/native-setup.md),
the original executable and a disposable Chromium profile managed by the harness,
run the following commands. Use an empty output directory. The pinned Windows
executable has SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The original probe used Python 3.9.6 and Unicorn 2.1.4.

```sh
node --experimental-strip-types --test tests/globe-recenter.test.mjs
node scripts/local-render/harness.mjs --mission 1 --port 4263 --timeout 420000 \
  --scenario scripts/local-render/mission1-globe-recenter.mjs \
  --browser "$CHROMIUM" --output "$OUTPUT"
.tools/decomp/oracle/bin/python -B scripts/check-native-globe-recenter.py \
  "$POPULOUS_EXE" "$OUTPUT/trace.json"
```

All Missions → Mission 1 → skip introduction and dismiss the opening messages →
Return → wait for the full-screen globe to settle. At 1440 × 1000 the canvas
starts 200 pixels from the left. All coordinates below are canvas-local.
The scenario observes the camera, with no writes to the world or its clock.

1. Right click (111, 160). The pointer misses the disc and the camera stays put.
2. Hold the right button from (582, 530) to (507, 550), hold still for four
   displayed frames and release. The center moves by (+2400, +640) and the
   globe stays open. Motion stops while the button is still down.
3. Right click (731, 290). At `f362c8c5bc8dbab5b51e03afe9d4c93936478b10`
   the center stayed (7771, 56242) for the next 70 displayed frames despite
   a hit at (10920, 62200). With the change, this start reaches (10831, 62380)
   and resumes the saved ground preset and bearing.

The flyby skip can change the initial position slightly. Record the actual
center just before release. The native script replays that exact position,
checks the cached hit bytes, then checks every sampled camera, globe blend
and mode in sequence. Multiple rendered samples may share one camera tick.
The independent fixed cases cover every tick, both seam directions and an
odd center byte.

## Original control and bounds

- `0041ecc0` reads the current texture center into the player's camera fields.
  `0042de90` supplies the pick. The cache keeps the high byte of each coordinate.
  `004aa1c0` decodes button 0xf1 through the release update. The probe supplies
  a menu early return to isolate that update, then restores gameplay context.
- `0041ce30` admits a release in draw mode 2 with land bit 2 clear, no pending
  transition and a valid cached pick. A miss, mode 0, bit 2, a pending command,
  button down or a middle release produce no path in the probe.
- `0041d2e0` takes the even high bytes of the camera and both full pick bytes.
  At 24 Hz, (30, 218) to (42, 242) gives signed increments (+170, +341)
  after wrapping and integer division over 18 ticks. The low bytes survive.
  There is no final adjustment to the raw picked point.
- `0041cef1..0041d05b` in `0041cee0` moves the texture center before the
  inclusive morph update. Tick 9 starts at blend zero, tick 10 shows 28 and
  tick 18 ends at 256 with a mode 0 notification. The browser continues via
  its existing ground transition. The previous morph duration is restored on
  completion and cancellation.

This is a matched executable control, with the viewport, player context, input
and 24 Hz rate supplied. The probe skips the draw loop's stack setup and viewport
initialization, intercepts overlay leaves `0041d730`, `0041e5b0`, `0042d7e0` and
records the `0047a930` request without executing the renderer. It does not run
a native campaign, reproduce OS mouse delivery or compare pixels or wall time.
The browser retains its existing drag threshold and right-click deselection.
The executable trial isolates a stationary release. It does not establish
whether native drag gestures can generate the same release.
