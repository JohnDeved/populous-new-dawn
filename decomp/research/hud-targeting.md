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
The hidden keyboard hint uses aria-describedby alongside aria-keyshortcuts.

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

## Hut and Guard Post controls

New Game → Start Mission 1 → dismiss opening → Buildings. In the
[baseline](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7677616542)
the browser title supplied placement advice. A right press on each button
left the camera stationary even with two owned huts and two placed posts.

The executable and language identities above also apply here. Run
`python -B scripts/check-native-hud-insert.py <extracted-game>/d3dpoptb.exe`.
From the allocated Buildings panel the original 0044b130 requests English
768 and 776 at (24,231) and (24,447). The probe then holds the left button
up and supplies right up, down, held, up. On down only, 0049da00 → 0040abe0
requests 00417ca0 at the selected coordinates (angle −1, immediate 0,
return 0040afba) followed by 00504590 for the same object (return 0040afc5).
The camera planner runs. The panel and 00448fa0, 0041ef80 and 0048a050
side effects are intercepted in addition to the HUD probe's existing sinks.
These are supplied object chains and input visits, without elapsed game time.

- Hut starts with the nearest member of the local model 1–3 list.
  004503f0 receives camera X/Y and the object position at +0x3d.
  The linked probe also checks the map seam and truncated distance ties.
  [004ecac0](../generated/004ecac0.c) prepends active class-2 records to
  the tribe list. Browser building order follows the existing construction
  adapter, including incomplete buildings after class-9 preparation.
  Exact ordering after complex allocation or ownership changes remains open.
- Guard Post starts at the first nonzero-age post observed in the secondary
  list. With ages 0,1,1 and the camera exactly at the third post, the first
  request is for the second post. Subsequent requests include the third and
  then the age-zero first post. The earlier nearest-post interpretation did
  not predict this result. See [secondary list rebuilding](hut-smoke-secondary-owner.md)
  for why a checkpoint can change list order.
- Alternating the controls and switching panels preserve independent cycles.
  The browser keeps cursors on the scene, using building ID and post serial
  so a reused pool slot cannot impersonate the last post. A fresh scene
  reacquires from the live lists. The browser uses its existing animated focus
  and completed Hut inspection paths. Original persistence of cursors, target
  retirement, panel pixels, audio and exact motion timing remain unverified.

Run the layout probe above with `--hud-buildings` for both strings at seven
sizes. Run the local harness with `scripts/local-render/building-focus.mjs`,
a disposable profile and `--timeout 240000`. At 1024×768 the check compares
both glyph canvases, waits over a locked tower, places two posts through
the world viewport, holds and releases the right button, changes tabs,
saves, reloads through Load Game and checks destinations again. It checks
the rebuilt post order by physical slot independently of the focus code.
Keyboard rotation and repeat placement advice remain available to assistive
technology. Other building buttons have no inferred native help or focus action.

## Spell help and discovery (#457)

At `3c7e8dddbf98c6e4274f02d7d9a557686ac7b4b7`, New Game → Mission 1 → Spells
drew Blast help after dwell. The two question marks exposed browser titles
and no bitmap. In All Missions → Mission 16, Convert and the Bloodlust
question mark had the same problem. [The control trace](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7681828610)
covers ordinary and supplied ghost variants and separate stock experiments.

Run `python -B scripts/check-native-hud-insert.py <game>/d3dpoptb.exe`.
The balanced Mission 1 case visits all 17 allocated centers. With the rate
field set to 12, 0044b130 requests English 814 for Blast and 834 for both
questions at formatter 0055b5c0, return 0044d526, on visits 15 and 16.
Fourteen empty positions request nothing. The numeric language table and
formatter result are stand-ins. After the ordinary feedback checks, the
probe supplies each model in turn to order entry 1, clears permanent
ownership and gives one shot. It calls 0049e800 to refresh slot 38 and
checks state 3 before moving the pointer over that slot. Models 2–17
request 814–829. Models 18, 19, 20 and 21 request 832, 830, 833 and 831.
This isolates text dispatch from acquisition and campaign startup.

Use the scoped importer above for 815–834. The executable and English
language hashes at the top apply. Run
`python -B scripts/check-native-tooltip-layout.py <game>/d3dpoptb.exe --hud-spells`
for all 21 texts at seven sizes. This read-only comparison checks the
language file, both font banks and 0044a2f0 glyph indices and positions
against the application. The content hashes composite original glyphs.
The frame and final GPU output are outside this comparison. The earlier
aggregate fixture is unchanged.

Run `node --test tests/hut-tooltip-controller.test.mjs tests/import-tooltip-string.test.mjs`
for all model mappings, a mounted control gaining and losing stock, a
disabled control with a separate spell owner and scoped import checks.
Run the local harness with `scripts/local-render/spell-guidance.mjs` at
1024×768. It compares nine hover bitmaps, pointer placement, accessible
instructions and dismissal, including Mission 16 after Save, reload and
Load. The named Lightning and Bloodlust views use F9 unlocks only after
the campaign observations. Their ordinary acquisition, exact elapsed
dwell time and other languages remain outside this check.

## Building guidance and focus across the panel (#457)

Use All Missions → Mission 16 → Buildings for all nine controls. On
[the baseline](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7682806147),
buttons between Hut and Guard Post showed no help after 38–40 turns.
In Mission 5 the first right press on Guard Tower left the camera at
(65334,262) after 17 turns. The nearest owned tower was at (56093,5343).

Run the HUD probe above with the same executable and Mission 1 inputs.
Slots 24–30 request no text. Supply permanent building knowledge for
models 4, 7, 5, 6, 8, 13 and 15 at 0096070e and reopen Buildings.
The nine centers now request English 768–776 in slot order.
The seven new strings come from the scoped importer above. Use
`python -B scripts/check-native-tooltip-layout.py <game>/d3dpoptb.exe --hud-buildings`
to compare all nine across seven sizes. The reference bitmaps use the
original English glyphs without the frame.

The camera and panel observations use the same boundaries as Hut above.
With no matching objects there are no requests. With three supplied
class-2 objects per model in one interleaved list, the first press
chooses the nearest and subsequent presses follow list order with wrap.
The probe alternates between all seven buttons after each press.
Each visits 1, 3, 2, 1 within its own group. 0040abe0 stores the index
per model at 005f0828. It rejects a cached tower with bit 0 of object
+0x0c set and reacquires the nearest remaining tower. Simply unlinking
a still-valid cached object produced an invalid read at 0040accb in an
exploratory fixture. The probe supplies the invalidation bit. The real
destruction sequence and exact list order after transfers remain open.

Run `scripts/local-render/building-guidance.mjs` via the local harness at
1024×768. It checks all nine Mission 16 help bitmaps, labels, placement
and dismissal. Mission 5 checks five camera destinations while holding
and after releasing the right button, including both towers and wrap.
The training hut and temple also open retained inspection records.
Save, then Load from the pause menu without reloading the document. The
same two tower IDs return. The new scene starts with no tower cursor.
Two more right presses must start at the nearest tower and visit the other.
The existing panel eligibility rules still apply. The camera test does
not establish original panel rendering for the other building types.

## Follower controls (#457, #60)

In Mission 10 at 1024×768, hover the globe, total or an occupied class.
At `cebdab79a` these had browser titles and no game help. The five active
controls now use the same bitmap window as the tabs. Empty classes stay
silent. The shared accessible instructions retain right-click focus.

Run `python -B scripts/check-native-hud-insert.py <extracted-game>/d3dpoptb.exe`
with the identities above. In the Mission 1 release case 0044b130 requests
758 for slot 10. Supply zero then one for each model count and call
[004a1170](../generated/004a1170.c). Slots 12–16 have models 2, 3, 6, 4,
5 in that order. Empty slots request nothing. Occupied slots request
762–766 through 0055b5c0, including Firewarriors before Preachers.

Slot 11 reads the English template at 761 before the formatter call.
The probe supplies the real UTF-16 string there. At 004539a0, return
0044d5d2, the arguments after the destination and template are the global
current and maximum counts, each reduced by one with a zero floor.
[004a0800](../generated/004a0800.c) assigns 005cae94 from 0041b330 and
005cae98 from 0041b380 and uses the latter as the meter numerator.
The probe supplies the two globals directly and intercepts the formatter.
In particular 16 and 41 produce arguments 15 and 40. The browser uses its
existing global meter counts, including when displaying nearby counts.
This does not verify how the original computes population or capacity.

Use the scoped importer above for 758 and 761–766. Run
`scripts/check-native-tooltip-layout.py <extracted-game>/d3dpoptb.exe --hud-followers`
to check seven sizes with four distinct supplied total pairs. The layout
probe substitutes the observed arguments. It compares original glyph
submissions and composited atlas pixels, with final native rasterization
intercepted. Run `scripts/local-render/follower-guidance.mjs` via the local
harness for Mission 10. It checks placement, pixels, mouse symbols, spoken
text and dismissal for five active controls. Firewarrior and Spy are empty
in this opening. Their populated views have native and controller coverage
only. Portrait, tasks, selection rules and other languages remain separate.

## Shaman portrait, health and spell charge rate (#457)

From All missions open Mission 1 at 1024×768. After the introduction and
messages, resume play. On `fcc98163a` the portrait had a browser title.
Hovering it, the health bar or the mana meter produced no game help.

Run `python -B scripts/check-native-hud-insert.py <game>/d3dpoptb.exe`.
The Mission 1 release case calls 0044b130 with the pointer at (47,130),
(67,135) and (38,196). The intercepted formatter 0055b5c0 receives 759
for slot 2, 968 for slot 3 and 966 for slot 18. The mana strip describes
spell charge rate. Its text refers to the Encyclopaedia, which remains
unavailable in the browser (#741).

For each model 7 slot, supply the local count at 0089dbef + 14 and flags
at 0089db05. Call [004a1170](../generated/004a1170.c) after each change.
Keep the pointer stationary for 16 visits per state with threshold 12.
At zero count the counter reaches 13 in silence. Restoring one Shaman
requests help immediately. Flag 0x80000 leaves the ID in the slot but
resets dwell to zero on every visit. Clearing it starts at one, with
three draws in the next 16 visits. Slot 18 requests 966 with either flag
state. The browser uses its live, non-ghost portrait subject and the
local tribe flags. These transitions do not establish original roster
updates, frame timing or portrait animation.

Use the scoped importer above for 759, 966 and 968. Run
`python -B scripts/check-native-tooltip-layout.py <game>/d3dpoptb.exe --hud-shaman`
for seven screen sizes. The probe compares English glyph submissions and
composites their pixels with the verified font banks. Native final drawing
is intercepted. Run `scripts/local-render/shaman-guidance.mjs` via the local
harness for live text, spoken mouse symbols, bounds, pixel hashes, dismissal,
selection and right-click focus. The stationary disappearance and return
cases use controlled scene inputs in `tests/hut-tooltip-controller.test.mjs`.

In headless Chromium 153 on macOS, the mana tooltip at (−4,310) occupied
417×65 pixels including its frame. Before the CSS filter pass the battlefield
also showed a flat viewport-colored rectangle at x=150–412, y=393–457,
mirrored vertically from the window. The glyph canvas was correct. The
rendered check now samples the mirrored area of the screenshot and compares
every presented interior pixel to the glyphs over palette 152. The identity
filter is a browser workaround. It leaves the original fill opaque.
