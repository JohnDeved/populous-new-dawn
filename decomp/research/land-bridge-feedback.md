# Land Bridge release feedback

On Mission 1, aiming at water gave a dark strip reading “Land Bridge must
target dry terrain.” A successful crossing produced a second strip reading
“Land Bridge cast.” The original has a fixed warning at the first target.
The second target gets the spell effect and its sound requests.

## Original checks

Run `python -B scripts/check-native-bridge-feedback.py GAME/d3dpoptb.exe`
with Python 3.13.14 and Unicorn 2.1.4. The inputs have these SHA-256 values.

| Input | SHA-256 |
| --- | --- |
| d3dpoptb.exe | `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f` |
| levels/constant.dat | `e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24` |
| English text bank | `e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d` |

Run `python -B scripts/check-native-tooltip-layout.py GAME/d3dpoptb.exe --bridge-warnings`
to compare both English strings to LANG00.DAT, then compare the native
window dimensions and every glyph submission with the browser layout at
eight sizes. For 597 the content is 300 × 19 at 1440 × 1000 and 1600 × 900,
and 168 × 38 at 1024 × 768. The browser's border adds seven pixels on each
axis. This focused mode leaves the general fixture check unchanged.

The English strings are already imported into `app/original-tooltips.json`.
The probe substitutes each string's ID for its pointer at the formatting
boundary. It tests a local Shaman with a supplied cursor, normal spell
mode 13 and model 12. It observes the notification and popup entry points
and watches writes to all 32 × 45 bytes at 00683b92.

### Refused placements

004fefe0 calls [004c24f0](../generated/004c24f0.c) at 004ff013
with cursor and notification checks enabled. The approach predicate
004ff090 uses the same cursor but turns notification off at 004ff0c3.
Only the release requests a warning.

| Condition | Request to 00499d90 | 0044d7f0 mode | English text |
| --- | --- | ---: | --- |
| Water | 0x8000, 597 | 4 | Casting on water has no effect. |
| Balloon | 0x8000000, 609 | 10 | You cannot cast Landbridge from a Balloon. |

On water from a Balloon, both requests run in table order. Each consults
its own history bit. The last enabled warning takes over the single fixed
tooltip. A boat over dry land also refuses the placement, without either
warning. None of the warnings plays a sound in this path, allocates a
message slot or consumes a history bit. The flags are 8 and fixed is 1.
The target comes from the current cursor pair at 0087cae2/0087cae4,
packed as `((x >>> 8) & 254) | (y & 0xfe00)`. Moving the cursor after
the request leaves the anchor unchanged. In contrast, mode 9 (603)
takes the last command destination.

Thirty refusals cover two releases per case at 12, 24 and 60 visits
per second. [0044db60](../generated/0044db60.c) clears the owner on
visit 36, 72 and 180 respectively. Thirteen controls cover the land
flags 0x06000008, recorded playback 0098f746 bit 0x10, game flag 2,
the independent history bits and unlimited casting. 0089c66d bit 8
still allows the fixed tooltip. Unlimited casting bypasses both
notifications and the vehicle test, but still rejects water.

### Successful casts

Eight dry placements in different directions pass the release check.
The probe submits the accepted cell to 004f4de0, observes the stock
byte fall from 0x11 to 0x10 and follows the class 11 model 12 spell.
004c14c0 reaches 004c1b80 and requests cue 128. Six visits to
004c1d10 reach 004c21e0 and create a class 8 model 1 shot. The
probe supplies arrival by clearing the shot link at +0x68. The next
visit creates the class 7 model 24 effect. 00509c10 requests 171 and
41, then 63 calls to 0050a750 reach 0050ee00 through retirement.
No notification calls or slot writes occur.

The harness supplies the Shaman and terrain, target, shot removal
and object memory. It intercepts allocation, cleanup and object
bookkeeping, terrain refresh, sound submission, cursor blocking
and text formatting. It does not execute the entire input loop, flight,
mixer or renderer. In particular it cannot resolve the separate browser
release sound or recorded playback behavior.

## Live release

The battlefield release in `app/scene-input-runtime.ts` calls `cast` in
`app/live-command.ts`. After the availability and stock checks, only a
refused normal placement can dispatch these warnings. Hover uses
`spellTargetError` without publishing. `requestFixedNotice` in
`app/route-notice.ts` stores the clicked cell on the fixed owner without
changing the last order.
`app/scene-tooltip-runtime.ts` shares a controller with 603 and
the canvas cache includes the displayed text. The visible warning
and the accessible announcement use the same English string.
The local successful cast keeps a hidden status for assistive
technology. Other spells, out-of-range guidance, alternate mode,
the generic release sound and nonlocal effects are unchanged.

Run `node --test tests/bridge-feedback.test.mjs tests/bridge-vehicle-origin.test.mjs tests/land-bridge.test.mjs tests/route-announcement.test.mjs`.
The controlled checks cover vehicle flags, both warnings together,
history, replacing route text on one canvas, expiration and a current
checkpoint. Vehicle cases supply the occupants. They do not prove
a full campaign route to obtaining the Balloon.

Use the local render harness with
`--scenario scripts/local-render/bridge-feedback.mjs`. Start Mission 1,
focus the Shaman and worship Stone Head 29 for four real shots at
normal speed. Hover and click water at (−5, 13). The warning stays
at cell 0xea02 as the pointer moves. The scenario reconstructs the
frame from the original border and F00T3 glyphs and compares the
displayed pixels. After expiry, click dry ground at (−3, 11).
One shot pays for the effect, the bridge count increases once,
the three cues are submitted and the controller retires.
This compares the browser with the supplied art and observed behavior.
There is no full Windows framebuffer or hardware performance claim.
