# Dedicated Insert with Shift in Mission 1

Issue [#1440](https://github.com/JohnDeved/populous-new-dawn/issues/1440).
The default dedicated Insert binding selects Buildings with either Shift held.
This conclusion covers the active game HUD with world focus.

## Reproduce

Run from the repository root with the pinned game installation, Python oracle,
and a separate Chrome Headless Shell. Use a fresh output directory.

```sh
"$ORACLE" -B scripts/check-native-hud-insert.py "$GAME/d3dpoptb.exe"
node --experimental-strip-types --test tests/hud-tab-shortcuts.test.mjs tests/hud-tab-browser-contract.test.mjs
node scripts/local-render/harness.mjs --mission 1 --port 4271 --timeout 420000 \
  --scenario scripts/local-render/mission1-hud-insert.mjs --browser "$BROWSER" --output "$OUT"
```

All Missions → Mission 1 → dismiss opening messages → resume and focus the
world. From Spells press dedicated Insert. Return to Spells with Home, then
press Shift+Insert. On browser revision `24e6847fc7a72019177a3b2004145ea115f98eb6`
only the first press changed tabs. The second showed three spell cards.
With the fix, both presses select Buildings and show nine building cards.
The scenario checks the selected tab, visible cards, canvas focus, input mask
and trusted key including its location. Shift+Page Up and keypad 0 (reported
as Insert at location 3) leave Spells selected. The checkpoint recovery
episode also tests Shift+Insert from Spells after Load.

## Original observation

The probe checks PE SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
and pins the Mission 1 header, active AI profile 010 and HFX hashes in the
script. On each fresh mapped image it runs the default table constructor
`00489300` with `005d5de8` (188 allocations), profile replay
`0042c7a6..0042c7f7` and `0042ca00`, HUD setup `0044a280` and draws
`0044ac00`. The keyboard callback `004a9d90` updates modifier state and
calls `00489470`. Both Shift scans (2a, 36) yield modifier 1. Dedicated
Insert scan d2 matches the binding at `005d6694` on press phase 1 with
modifier 0 or 1. The 40 hex flag bypasses modifier equality. See
[the table research](native-input-bindings/README.md).

| Input from Spells | Actions at 004aab80 (hex) | Request at 0044b130 | Next two draws |
| --- | --- | --- | --- |
| Insert | cd, 0 | 27 hex | Buildings |
| Left or right Shift + Insert | bb, cd, 0, bc | 27 hex | Buildings |
| Pointer press and release at (14,94) | none | hit 5, widget 27 hex | Buildings |
| Insert release alone | 0 | none | Spells |
| Shift alone | bb, bc | none | Spells |

Action cd runs `0044bb50`. The panel stays switched after key release and
another pointer update over terrain. The three tab sprites appear on both
panels, so the probe compares the active child painters and submissions.
Spell controls 23–39 use `0049daf0` with HFX 55 and 355. Building controls
23–31 use `0049d690` with HFX 1036 and 1028, matching a real HUD hit test.
These are original draw submissions. The browser comparison concerns panel
selection only, without assuming matching icon counts or pixels.

The probe supplies the post-I/O buffers, atlas directory, allocator, scratch
objects, 640×480 viewport, pointer and key transitions. Unrelated painters,
time, exit registration, cursor update and final color, fill, border and
sprite submission are intercepted. No native OS input delivery, complete
campaign startup, rendered native frame, saved profile remapping or other
modifier combinations were verified. The browser retains its existing
Ctrl, Alt, Meta, repeat, modal and editable-field handling.
