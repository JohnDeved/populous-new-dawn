# Campaign notification tab artwork and ownership

The browser opens an authored message through Home's campaign summary. Its
original screen-parameterized width, height, Y and HUD-edge adaptation remain
as described in [message presentation](campaign-message-presentation.md).
On base `b31870e654259c3b56cbf032a1b69dcb5a5b3321`, Mission 2 message 641 used a
CSS ridge border. The same 52×39 capture hashed identically while idle, hovered,
held and open. Its 25×18 icon had half-pixel offsets (13.5, 10.5).

## Original inputs and selection

Base executable SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The [pinned notification importer](https://github.com/JohnDeved/populous-new-dawn/blob/88ea1da9c2b957a0ae6bf0a7734aeafdfd3d5393/scripts/import-message-tabs.py)
was run read-only with `--check` against its same-revision JSON and the verified
EXE, HFX and palette. At 0049faef the three pushes supply 005cabd8, 005cabc0,
005caba8 in reverse argument order before the control pointer. The retained
[renderer export](../generated/0049f9c0.c) omits two of those arguments.
The three descriptors match [Query frame metadata](native-help/query-control.json).
Comparing decoded dimensions and RGBA SHA-256 to that importer verified all
27 existing 4×4 tiles and both notification icons. No additional import is needed.

- [004a1dd0](../generated/004a1dd0.c) gives either activation field priority
  over hover. Otherwise control+0c chooses hover. The normal bank starts at HFX
  1005, hover at 996 and active at 1014. [004a1f50](../generated/004a1f50.c)
  repeats the middle and edges from their top left. The four corners stay 4×4.
- [004314c0](../generated/004314c0.c) sets bit 4 for the first hit tab and
  excludes other slots when the box owns input. Bit 2 selects the active frame
  transiently. **The matching open slot remains active** when bit 0x10 is set.
  0049f9c0 tests box state 2 or 3 and the slot at 0089bb86, even after it
  consumes bit 2. See [the state and slot writes](campaign-message-keyboard.md).
  This corrects the older draft's interpretation of these as pointer states only.
- 0049fe10 selects the two icon fields of the 28-byte profile records at
  0059caf8. Both states use HFX 171 for type 1 and 174 for type 3. Integer
  centering truncates the offsets to (13,10) in the example above. The existing
  paused Mana reminder retains profile 3 even when replacement bit 1 is clear.

## Position badge

An ordinary Mission 2 gives the Shaman a positioned message (644) after
Stone Heads 55 and 56. [Opcode 1177](mission2-positioned-message.md) stores
view 0x60cc, payload 308 and flags 0x36f1. The original slot's bit 0x20
controls a small arrow at the upper right of the tab. The browser already
stored the flag but displayed only the centered icon and frame.

Run `python -B scripts/check-native-positioned-tab.py GAME/d3dpoptb.exe`
with Python 3.13.14 and Unicorn 2.1.4. The probe enters 00491040 to produce
the slot, then 0049f9c0 with supplied dimensions and settled geometry.
At 0049fb34 the width comes from HFX 177. The call at 0049fb3b submits
that sprite to 005162e0 after the frame and before 0049fe10's centered
icon. X is the left edge plus the independently scaled width minus 11.
Y is the top edge. The sprite is 10×10 and the draw flags are zero.
Computing the span from two rounded endpoints can give a different
answer at 800×600.

The check intercepts the low-level sprite and quad calls. It compares
120 draws, with and without bit 0x20, at 640×480, 800×600, 1024×768,
1440×1000 and 1920×1080. The cases cover both profiles at rest, on
hover, on activation, as modal owner in two states and as a sibling.
Profile 1 with a position is a controlled comparison. The original
script produces profile 3 for this message.

Use `python3 -B scripts/import-messages.py GAME --position-badge`
to rebuild just `public/original/message-position.png`. The importer
checks these SHA-256 values before writing.

| Input | SHA-256 |
| --- | --- |
| data/hfx0-0.dat | `681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf` |
| data/pal0-c.dat | `6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53` |
| Decoded RGBA for HFX 177 | `53511386253054f177b780e6a488fb8b37f9304043ba1f28b07aec0d6921a253` |

The browser layers the arrow on the existing frame, one CSS pixel from
the right. `scripts/local-render/positioned-tab.mjs` earns the message
from All missions. It compares the complete tab with a separate canvas
composition at six viewport and density settings. Each covers idle, hover,
held, open, open with the pointer away and an unmarked control. Width,
height and the slot's animation are inputs to this check.

## Rendered verification and limits

Run `scripts/local-render/notification-tabs.mjs` through the local render
harness. All missions → Mission 2 → Enter → Skip introduction → Pause.
The test uses the settled live summary, compares full tab RGB to independently
composed tiles plus icon in six states at 1024×768, 640×480 and 1024×768
with 2× density, then checks Enter reopening and closing. The additional
`scripts/check-browser-messages.mjs` scenario seeds a type 3 stack for sibling
isolation, OK retention and explicit Delete. It is supporting fixture evidence.

Keyboard focus uses the hover bank with the browser focus outline. Pointer
down previews the active bank. A summary's own open state identifies its
modal slot. Existing game code owns flags, animation, focus and saved records.
Other profiles, other badges, tribe-color branches, original presentation
timing and exact native GPU blending remain unverified.
