# Tutorial first lesson

## Native boundary

The retained [Tutorial entry note](tutorial-entry.md) proves the Tutorial control loads
level 79, `LEVL2079`, and `CPATR057`/`CPSCR057` through a fresh initializer rather
than campaign profile 79. CPSCR057 starts all 64 variables at zero; variable 9 is
the opening lesson stage.

The original stage sequence is:

1. Stage 0 emits type-1 message 17, calls command 1143 with value 2, marks the
   message through 1187, and sets stage 1.
2. Stage 1 emits World View message 137, marks it through 1187, and sets stage 2.
3. Every 63 turns at offset 3, opcode 1139 samples whether native `draw_mode` is 2.
   Its result flows through variables 8 and 7; variable 53 retains the preceding
   overview sample on that branch.
4. Stage 2 advances only after the sampled mode is no longer 2. It emits message
   135 (edge scrolling and cursor-key rotation), marks it through 1187, and sets
   stage 3.

The ordinary native overview owner at `00418890` leaves World View through process
command `0x15`; the authored message names right-click or Return. The browser's
existing Enter-to-overview action is therefore the bounded live input owner. No
script variable needs to be injected.

## Welcome panel

At word 2750, [00492d20](../generated/00492d20.c) maps operand 2 to record
40 (Followers) through `0044bb60`. The transient record flags reset at redraw.
The original cell painters identify the displayed panel across subsequent draws.

Run `python -B scripts/check-native-tutorial-highlight.py path/to/d3dpoptb.exe`
with the inputs below. After level 79 HUD setup, the probe enters
[0048cc60](../generated/0048cc60.c) at each selected command token in CPSCR057
and runs `0044ac00` twice per site. The initial 17 spell cells give way to four
`004a0200` and twenty `004a0e70` calls, matching the first 24 [Follower
descriptors](../../scripts/check-native-followers-panel.py). Words 1513 and
2506 dispatch nine building and 17 spell cells respectively. Words 1185, 1051
and 1860 also dispatch Followers. These independent command samples intercept
the cell painters. They establish neither complete lesson execution nor pixels.

The browser handles the opening operand 2 as a one-time request. Running
`node scripts/check-browser-tutorial.mjs` against the local game checks the
24 task buttons at the paused welcome and a later player switch to Spells.
The later Buildings and Spells commands remain outside the playable slice.

## Fresh state, restart, and limits

A fresh start or restart rebuilds level 79/script 57 with stage 0 and World View
mode 2. A future Tutorial checkpoint would need to retain the simulation turn,
variables 7/8/9/53, and overview mode/transition. The delivered opening slice instead
disables Tutorial checkpoint saving so it cannot overwrite the campaign checkpoint.

Later Tutorial trigger heads, lessons, original completion presentation, raw Windows
input production, and the exact Escape/menu callback remain unported. The original
completion script eventually uses opcode 1170's forced-win flag after its final head
condition; that does not make the opening slice a complete Tutorial.

## Provenance

- EXE SHA256: `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
- LEVL2079 DAT/HDR: `22bd7ec9...1068d8` / `58a80720...40f641`
- CPATR057/CPSCR057: `6f17daf7...5d52c7` / `cdb5d7ab...d3603`
- LANG00: `e826c478...06f7d`
- Ghidra 12.1.3 export command:
  `python3 scripts/decomp.py export 00492d20 --output <ignored-task-dir>`

The Ghidra pseudocode is byte-linked evidence, not recovered source. File I/O,
presentation/audio, raw OS input, full Tutorial scripting, and original save/result
serialization were not executed.
