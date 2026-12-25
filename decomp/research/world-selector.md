# Original world selector and Western mission titles

Issue #17. Base `5599760904c90adc8c4cc397bb11c9ee8b65b936`.
This is unfinished implementation evidence, not full original frontend acceptance.

## Authored bodies and native consumers

The hash-verified original executable
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
loads `data/plsdata.dat` in `00411790`, decodes it with `0049cf40`, and reads
seven fields per non-comment row: body index, radius, parent index, orbit radius,
start angle, angular velocity, and mission number. The decoder complements each
byte after XOR with `1 << ((offset - 3) & 7)`.

The supplied layout SHA-256 is
`5fcb40325e64694860c88db1ea91cd33ddfd2bff88cd8b9b859ad78a6b66fbb9`.
`app/world-selector-data.ts` retains all 25 rows. `004125a0` recursively places
each child relative to its parent using cosine/sine of its orbit angle. Missions
1, 2 and 3 are bodies 24, 23 and 22: all children of body 20 (Mission 5), with
radii 150, 110 and 70 and opening angle 90 degrees. Mission 4 is the innermost
moon at radius 35. Body 20 orbits the sun at radius 1400, opening angle 270.
These relationships are original authored data; any flat browser projection is
a modern presentation adaptation, not proof of the original perspective camera.

`00410fd0` initializes the selector at 640x480, registers input callbacks
`004112c0`/`00411500`, loads the bodies, and selects the current mission assets.
The keyboard callback wraps left/right through mission numbers 1–25, accepting
only `0047ed20`-eligible levels. Return enters `0047e500`; Escape returns through
`0042cde0` when not already transitioning. Full OS/input/session startup was not run.

## Progress and compatibility boundary

`0047ed20` accepts profile flags masked by 5. `0047ed40` calls `00485e40` with
mission minus one; the latter returns 3 when the completion bit is set, otherwise 0.
`00412960`'s normal-entry branch finds the first uncompleted mission and marks it
available. Its victorious sequential branch for Missions 1–15 scans forward to the
next incomplete mission through 16. When that is 16, it also opens 17–19
(`00412a73`–`00412a88`). A win in 16–19 recommends the first incomplete of the
four. The common tail at `00412da8` opens 20 after 16 and 17, and 21 after 18 and
19. Only when 20 and 21 are both complete does the scan continue through 22–25.
Fresh profiles only open Mission 1 (`004c34b7`). These rules were traced from
[the retained listings](native-campaign-progression/), made with GNU objdump 2.44
(`-d -Mintel`) from the verified executable above. No original code was executed.

The browser derives these unlocks from the existing completed-mission profile.
Native availability bits are not stored. For every profile reachable by winning
offered missions, the completed list gives the same offered worlds and the same
recommendation. Direct wins through All missions can complete worlds out of order.
They open the worlds that follow them, as before. Missions without browser support
(24 and 25) keep their original socket, but Start stays disabled.
A separate direct-access view preserves existing playable missions. Direct access
is a compatibility feature and is not native unlock fidelity. No changes to the
profile store, campaign runtime, victory producer, or saved format belong here.

## All 25 worlds

`app/original-world-selector.json` holds the 25 bodies, panel sockets, palette
banks and titles from the 51 inputs pinned in
[sources.json](world-selector-manifest/sources.json).
`scripts/import-world-selector-manifest.py` writes it. Panel rows start at
`0059dff8`. Titles follow the switch at `004c3c40`, not a guessed ID sequence.
`scripts/import-world-selector-art.py` writes the socket sprites and titles that
the opening importers do not cover to `public/original/world-selector/native`.
Both files' "inactive" and "opt-in" limits describe the import, not this selector.
The outputs are the exact bytes reviewed in #732. They were not imported again
when the selector was connected, because the original game files were absent.

Missions 16–21 use exact socket sizes as hit areas because their sprites overlap.
Other worlds keep the taller browser hit area. Locked worlds can still be inspected.

## Asset evidence and remaining boundary

`00411790` loads `data/plsspace.spr`. `0041fb20` loads the 640x480 indexed
`data/plsbackg.dat`; decoded inspection shows a gold stone background, so it is
not a substitute for invented star-field artwork. `0047e3e0` loads `plspanel.spr`
and anchors its panel at the bottom centre. `00412780` loads `plstx%03d.dat`,
`plspl0-%c.dat`, `plsft0-%c.dat`, and `plscv0-%c.dat`. The palette bank comes
from header byte 96 via `004852f0`; Missions 1–3 use c/s/p (12/28/25).
Raw texture decoding is not proof of the original sphere UV mapping, lighting,
selected-body highlight, background compositing, or dynamic orbital presentation.
Those limits must remain explicit in any rendered acceptance.

## Reproduction and current verification

Run `python3 scripts/check-static-world-selector.py /path/to/d3dpoptb.exe` with
adjacent original data. This checks pinned executable identity, resource consumers,
and exact checked-in body data against the decoded original file, without running
the executable. `node --test tests/world-selector.test.mjs` checks the opening
positions and campaign availability. Neither test proves live
campaign completion, reload, keyboard/pointer flow or original visual parity.

Scoped Ghidra 12.1.3 exports were made in a separate ignored task project from
verified original section bytes. The useful entry points are named above; one
exploratory `004121d0` export landed inside `00411790` and is excluded from evidence.
No installer, Wine, original process, Actions, parity recording, shared art
regeneration, or original binary publication was used.

## Delivered first-three UI and verification boundary

The dedicated selector is reachable at startup and through Select Level during a
mission or at its result screen. Back returns to the existing paused world/menu;
merely opening the selector does not replace it. Actual mission launch uses the
existing `startMission` entry, and Continue on the victory screen remains intact.
The modern campaign view enforces the bounded opening availability adapter. The
explicit All missions tab preserves all 23 existing direct-access worlds.

The flat opening-orbit map, responsive HTML buttons, and CSS circular texture
preview are modern adaptations. The map shows native parent/radius/opening-angle
relationships, but does not reproduce the original perspective camera, orbital
motion, sphere UVs or shading. The original three texture maps are decoded by
`scripts/import-world-selector.py`, with exact header/palette/texture/output hashes
in `public/original/world-selector/provenance.json`. No background or star artwork
was guessed or substituted.

On clean `d52e7f9aa73833b1edce7d0a0cd6d1b32a04b028`, sandboxed local Headless Shell
154.0.8037.92 with SwiftShader passed the first focused acceptance: initial locked
world state, pointer Mission 1 launch, responsive no-overflow checks, return/Back
without advancing or replacing the paused world, and a fresh-session persisted
completion fixture showing replay/next-world state. This is not a natural campaign
victory proof. Typecheck, native static/layout checks, focused portable tests, and
production build passed. The initial aggregate and one authorized retry were
interrupted by automatic review cancellation and are not counted as passes.

Review identified legacy browser checks with independent direct-Mission button
selectors. Their setup now explicitly opens All missions through one shared public
UI helper. Campaign selection checks continue through Select Mission and Start;
checkpoint completion/replay assertions were updated to that real flow instead of
silently bypassing campaign availability. Final browser receipts accompany the PR.

## Original bottom panel restoration (#457)

The bounded follow-on uses the original 638×61 `plspanel.spr` frame0 at bottom
centre (1,419 at640×480). Available/completed opening-world overlays use frames5/6
at global(34,445),(54,445),(74,445); locked worlds leave their sockets empty.
The hand launch artwork is baked into frame0; hover/focus uses frame10 at(577,430).
The browser enlarges its interactive hit area to at least44×44 and uses ordinary
button press feedback. Separate readable44px controls select the opening worlds:
the status glyphs also select worlds with vertically enlarged, nonoverlapping
hitboxes and press feedback. These are explicit accessibility adaptations, including selection of
locked worlds for explanation and keyboard focus, not native pointer parity.

The strip scales proportionally to available screen width/height; at narrower
mobile widths launch positioning and title spacing prioritize readable controls.
The first panel pass used a generic Mission N title, centred 19 source pixels
above the strip. The Western title work below supersedes that placeholder. Orbit map and
sphere remain the existing adapted presentation. No `plsbackg.dat` background or
main-menu palette is substituted. Compatibility navigation is retained at top.

`scripts/import-world-selector-panel.py` writes only its own panel subdirectory,
with input/output/RGBA hashes for c/s/p selected-world palettes. Its evidence is
retained in [world-selector-panel/findings.md](world-selector-panel/findings.md)
and the adjacent raw static packet. That packet's `/tmp` paths describe the
research run; its reconstruction PNGs are source-art previews, not game captures.
No native process was executed. Existing campaign, profile, checkpoint, mission
loading/retry and menu ownership are unchanged.

## Western English title widths (`00527b10`)

In the native static call chain the selector at `0047e951` invokes the
Western descriptor at `0059c328`, leading to `004296b0`. Decoding the verified
Western `Felo20we.spr` and English `LANG00` inputs yields widths of
200, 139 and 170 pixels for title IDs 610, 640 and 647. A deliberately
off-by-one glyph-index control instead gives 188, 133 and 144.

The shipped PNG dimensions and runtime title metadata match the three
expected widths. `SelectorTitle` in `app/world-selector-text.tsx` uses that
metadata for the displayed width. The existing
`tests/world-selector-text.test.mjs` checks the metadata and PNG dimensions.
The source SHA-256 values for the sprite and English text bank, respectively:
`9179950e0b53e1d27a6864ef5848af5fff95883c531b328ae3ba2889111f11ee` and
`e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d`.

That static check covers the three precomposed widths only.

## Campaign title dispatch and direct access

`scripts/check-native-world-titles.py GAME/d3dpoptb.exe` runs the title path
from `0047e8a4` through the stop at `0047e9c9` on SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Use the [local oracle environment](../../engineering/native-setup.md).
The probe supplies the selected body and its level from `plsdata.dat`, the
English pointer entries from `lang00.dat` and decoded `felo20we.spr` dimensions.
It supplies the CRT formatter at `0055b5c0` and texture handles at `004608a0`.
It observes the queue before rasterization.

The selector calls `004c3c40` for the Western numbered title (`%02d : %s`).
The font descriptor at `0059c328` and font data at `00985998` are installed
by the original code. The measuring loop `00527b10` calls `004296b0` for each
character. The drawing loop `00527960` calls `004296f0` and advances by the
same width. For each of 23 titles at screen widths 640, 641, 800, 1024, 1440
and 1920, the probe checks each queued texture at y = 400 and
`floor(screenWidth / 2) - floor(titleWidth / 2) + precedingWidths`.
All 138 traces use the original font and callbacks. The setup does not run
campaign progression, globe selection, the texture uploader or the GPU.

`Home` mounts `WorldSelector`. The first three campaign worlds keep their
precomposed titles, launch rules and bottom panel. Browser controls → All missions
uses the 23 numbered English strings from `app/original-result-ui.json` and
the selector's own advances. When Browser controls open, the renderer copies
one central 640 × 480 frame if the scene is ready. All missions dims that
still and unmounts the moving scene. Pending or failed artwork can leave
a plain black background. The names run down each column. Narrow screens
use a single scrolling column. On touchscreens a row gets at least 44 CSS
pixels so adjacent targets stay separate. The list, heading, emphasis,
completion legend and fullscreen placement are browser choices. They do
not establish original list geometry or expand the three-world progression
adapter.

The Inspect campaign world control keeps its real select, focus ring, system
arrow and options. A pointer-transparent span draws the selected value with
the same sheet. On failure or in forced colors, the system text remains visible.
The browser test tabs to the select and uses type-ahead. A headless Chromium
run on macOS opened the system popup on ArrowUp without committing a new value,
so platform popup navigation remains a separate verification step.
The earlier tooltip replay now uses keyboard type-ahead for this case on macOS.
It also waits for resize and scroll events to reach the next paint before
checking tooltip removal or starting the next hover. Its same-ID dwell,
changed-ID delay, scrolling, launch lock and fallback assertions still apply.

The normal letters use the existing Western title sheet. Hover and keyboard
focus use `fehi20we.spr` (SHA-256
`dcc45ab8bcd59f7cd07243f6cddc92b7c7d82f8999312a73076b15e8a31dac6a`).
The importer checks matching glyph placement for characters 32–122 and
writes only the selector text directory. Regenerate in an empty scratch
directory with `python3 -B scripts/import-world-selector-text.py GAME --output DIR`
and compare with `public/original/world-selector/text`. The completed marker
uses the existing panel frame 6. Unavailable sheets leave readable labels,
focus indication and a text alternative for the marker. Each mission keeps
its existing button name and adds its title as an accessible description.
The voice example under Browser controls follows the inspected mission.
It includes the completion suffix even when the profile records a later
mission first. The browser test reads names and descriptions from
Chromium's accessibility tree. Voice activation by title and operating
system voice recognition remain unverified.

Run `node --test tests/selector-direct-titles.test.mjs tests/world-selector-text.test.mjs`
for atlas and component checks. The local-render scenario
`world-selector-titles.mjs` checks the actual selector, button bounds, titles,
focus, hover, fullscreen, touch selection, narrow scrolling and keyboard launch with both
letter sheets unavailable. `scripts/check-browser-world-selector.mjs` restores
a supplied two-completion profile and checks the corresponding names and
markers. That fixture does not establish a natural campaign victory.

The world scene check samples the live shader's `frameScale` at each
viewport and device scale to distinguish the 4:3 composition from the
[expanded star field](world-selector-scene.md). The lifecycle check
observes draw submissions after switching to All missions and after
leaving the selector during an outstanding texture request. The compact
800 × 600 launch and failed-load checks use Resume game when the browser
pauses at startup, then close the opening messages before interacting
with the pause menu.

The browser can reuse a decoded scene image with the wrong dimensions.
The renderer requests a new URL for just that texture on the next load.
It remembers the replacement for this document, including a trip back to
the main menu. Closing the page clears that state. Ordinary network errors
keep the same URL. `scripts/check-browser-world-scene-failures.mjs` aborts
the sun request, then separately supplies a decodable 1 × 1 image. It checks
the retry URLs, reopens the selector and loses and restores the WebGL context.
This recovery behavior belongs to the browser.
