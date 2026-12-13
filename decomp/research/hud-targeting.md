# Targeting and the Blast HUD tooltip (#457)

## Player path

At `6fbf70a5f7d77fb6512ad6eb09d80fb2f62bd641`, start Mission 1 from New Game.
Dismiss the opening, hover over Blast until the HUD has acquired it and then move away.
Select the Shaman by portrait and click Blast. Move over the world. At 1024×768
right-click (602,30). Repeat with Buildings → Hut, pressing Space before the right click.

The browser strip intercepted both releases. Both tools stayed active while right clicks
below the strip cancelled normally. The second card used the selected tool as its
fallback hover owner, so moving onto the map left the description up. Blast also
acquired English 814 in the existing tooltip controller but explicitly hid the result.

The selected HUD button, spell pointer and building plan continue to communicate
targeting. A persistent screen-reader status gives the action, applicable rotation
hint and cancellation controls. [Placement](building-placement-controls.md) and
[release tracing](tooltip-release.md) cover the default binding and the distinction
between building and spell cancellation. In campaign play Escape cancels targeting. In the Tutorial it opens the menu.
Space activates a focused button and rotates a plan with battlefield focus.
English 546 and 548 describe the panels and world actions in the tutorial. The
absence of a matching top-strip literal alone would not prove the native layout.

## Original display

The supplied executable SHA-256 is
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
English `lang00.dat` SHA-256 is
`e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d`.
The existing scoped import owns 814 and its two mouse-symbol pairs.
[0044a2f0](../generated/0044a2f0.c) takes the ordinary pointer branch when
flags masked with 12 are zero. It centers the text horizontally at integer
pointer X + 8 and puts the top at Y + 20. It clamps the content rectangle to the
screen before drawing the four-pixel frame. The left border can be offscreen.
The DOM control lifetime supplies the HUD key. A repaint after leaving or
replacing the control hides stale output without advancing dwell. Forced and
destination warnings retain their own anchors.

Run `python -B scripts/check-native-tooltip-fill.py <extracted-game>` with
the [native environment](../../engineering/native-setup.md). The probe supplies
ordinary draw state, imported text, pointer and loaded sprite lookup. It runs
0044a2f0 → 004a24c0 → 00516a00. Border and final primitive submissions are
intercepted. The two Tree cases and 48 Blast windows across eight sizes check
geometry, glyph counts, palette index 152 and the fill quad. At 1024×768 the
32 F00T glyphs form a 168×38 content bitmap. The expected RGBA digest comes
from compositing the original font sprites at the native glyph positions
as in [the layout comparison](../../scripts/check-native-tooltip-layout.py).
The older aggregate fixture omits 814. It was left unchanged.

Run `node --experimental-strip-types --test tests/hut-tooltip-controller.test.mjs`
and [the rendered scenario](../../scripts/local-render/hud-targeting.mjs) with
`node scripts/local-render/harness.mjs --browser <chromium> --port <free-port> --output <new-directory> --scenario scripts/local-render/hud-targeting.mjs --timeout 165000`.
The scenario compares the live bitmap, accessible mouse labels, dwell output,
dismissal, selection, rotation and both cancellation paths without injecting world state.

This covers the existing Blast owner. Unmapped spells, buildings and Guard Post
keep their existing browser title hints pending native caller evidence. Exact
native dwell timing, other languages, hardware rasterization and the complete HUD
dispatcher remain open.

## Command tabs (#457)

On main `f66c00b663be666dba47f1a7a0a12c16011be325`, open New Game → Start Mission 1, dismiss the opening,
then hover Spells, Followers and Buildings without clicking. After 32 or more
turns each still reported `unmapped-hud` with a hidden canvas and a browser title.
[Reproduction and the subsequent building gap](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7676981494).

Run `python -B scripts/check-native-hud-insert.py <extracted-game>/d3dpoptb.exe`.
With the Mission 1 inputs verified there, both the Spells and Buildings panels
use these centers in the original 640×480 HUD.

| Control | Center | Allocated slot | English ID |
| --- | --- | --- | --- |
| Spells | 47,98 | 4 | 755 |
| Followers | 79,98 | 6 | 756 |
| Buildings | 16,98 | 5 | 754 |

The probe starts over Spells since a preceding Buildings click has already
visited slot 5. For each new slot, 0044b130 acquires category 1 and dwell 0.
At the supplied rate 12, visits 15 and 16 request the same ID at formatter
0055b5c0, return 0044d526, with draw set. This uses numeric stand-ins for
language pointers, a supplied formatter result, draw reset, input and clock
fields, and the original probe's intercepted sinks. It measures visits only.
The application uses the existing per-element owner and tooltip controller.
The hidden keyboard hint uses aria-description alongside aria-keyshortcuts.

For each of 754, 755 and 756 run
`python -B scripts/import-messages.py <extracted-game> --tooltip-string <id>`
only when reproducing the import. The identities above apply. Run
`python -B scripts/check-native-tooltip-layout.py <extracted-game>/d3dpoptb.exe --hud-tabs`
for the read-only tab comparison. It checks the imported text against the
language file, then the application's wrapping and glyph placements against
0044a2f0 at seven sizes. The printed RGBA hashes use the original F00T glyphs.
The older aggregate fixture predates both the tabs and Blast and stays unchanged.

Run the local harness above with `scripts/local-render/hud-tabs.mjs` and
`--timeout 300000` for direct hover transitions, full canvas content hashes,
screen placement, shortcut descriptions, tab changes and Hut cancellation.
Use `scripts/local-render/original-pause-checkpoint-recovery.mjs` for the
post-Load shortcut episode. Other building controls, other spells, translated
labels, frame rasterization and exact elapsed dwell time remain open.
