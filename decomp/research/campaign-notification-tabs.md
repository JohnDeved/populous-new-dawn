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
Other notification profiles, badges, tribe-color branches, original presentation
timing and exact native GPU blending remain unverified.
