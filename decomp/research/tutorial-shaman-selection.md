# Tutorial Shaman-selection lesson

## Native boundary

CPSCR057 words 2648–2670 run when stage 4 is outside World View. They call
`1142(16, ON)`, emit marked message 61 (“Left-click on the Shaman…”), and set stage 5. Variable 7 is the existing World View latch; neither the branch nor opcode 1142
contains a click-success predicate.

[Opcode 1142](../generated/00491810.c) resolves operand 16 through the native UI
table to record 41. ON writes record 41 to the active highlight byte; OFF writes
`0xff`. The existing consumer in [0044ac00.c](../generated/0044ac00.c) compares that
byte with active UI records and draws the matching rectangle. It reads no person,
model, selection flag, or script destination. The original investigation inferred the Shaman-box identity from the authored message and script pairing; native UI pixels were not
captured.

The original browser investigation stopped at a validated no-op. The follow-up below adds the cue to the live portrait.

## Deliberate stop and provenance

The initial investigation stopped at stage 5. Words 2599–2647 begin the following Obelisk
transition with `1151(102)` and a flyby and remain outside this feature.

- EXE SHA256: `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
- Ghidra 12.1.3: `python3 scripts/decomp.py export 00491810 --output <ignored-task-dir>`
- Export SHA256: `32eb1f3804f93502dfcce537b18dad72d5451f6f7b169163d5e21ceddb81c4b4`

This is byte-linked pseudocode plus a live browser adapter check, not recovered
source or a native Tutorial playthrough. Later lessons, trigger heads, completion,
and exact presentation remain open.

## Record 41 and the portrait border (#1537)

The earlier [gap report](tutorial-scripted-hud-highlight-gap.md) used script
operands and message text to identify the likely target. The original HUD
now confirms it directly. With the stock level 79 header and script 57
attributes, `0044a280` initializes the HUD. `0044ac00` passes the control at
`0068460e` with ID 41 to the [portrait painter](shaman-portrait.md)
`0049fe70`. That same active record reaches `00525bd0` with bounds
(32,113) to (62,148) in the 640 by 480 view. Clearing its active flag
suppresses both callbacks. The original ON and OFF words at 2658 and 2586
run through `00491810` and produce 41 and 255 respectively.

The browser stores the active Tutorial record with the world and draws
it after the portrait. The script owns the cue independently of selection,
pause and hover. After Enter closes message 61 the cue remains during the
Obelisk flyby. The later script pass clears it. The Tutorial menu offers
no checkpoint action, so the continuation check uses the game store.

The original expands four outlines in one-pixel steps, blending corners
twice. The twelve-frame pulse reads the animation counter at `00897981`.
The original palette and AL0 tables produce RGB e5dcd6, also HUD color 129.
For frame zero, the four alphas from inside to outside are 240, 192, 144
and 96. They decrease by 16 per frame through frame six, then increase.

Run from the root with the documented native inputs and a local renderer.

```sh
python -B scripts/check-native-tutorial-highlight.py "$EXE"
node --test tests/tutorial.test.mjs
POPULOUS_URL="$ORIGIN" node scripts/check-browser-tutorial.mjs
```

The probe pins the executable and six inputs, supplies post-I/O buffers
and the script cursor, and intercepts unrelated HUD leaves, ordinary
control painters and final GPU submission. All 192 edge rectangles and
ARGB values match the logical canvas commands. The browser test samples
four alpha bytes at the lesson and after the clear. Exact GPU blending,
other resolutions, other selectors and an uninterrupted original Tutorial
playthrough remain unverified.
