# Space on the visible campaign statistics screen

This is the terminal screen of an ordinary single-player level. The [panel
and original artwork](original-result-ui.md) and [selector](world-selector.md)
are separate owners. Opening the panel automatically and distributing the
campaign rewards remain outside this result.

Run `python -B scripts/check-native-result-space.py GAME/d3dpoptb.exe`
with Python 3.13.14 and Unicorn 2.1.4. The inputs have these SHA-256 values.

| File | SHA-256 |
| --- | --- |
| d3dpoptb.exe | `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f` |
| levels/levlspc2.dat | `28649cf28a49aeef9980b7481d2b9d836fe633d89c8c0a7f9641c604eb90608b` |
| language/lang00.dat | `e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d` |

## Prompt and clock

The call at 0052281f reaches [00523fa0](../generated/00523fa0.c). The probe
enters that renderer with the statistics bit 0x20 at 0089c669. It supplies
the normal English layout, F00T3 sprite dimensions and the English text at
00972f90 (00972ba8 + 4 × 250). The panel is centered by the original code.
The panel tiles, other text rows and rewards are skipped. The probe selects
the sprite backend, supplies texture handles and stops each quad at 0047dc50.
The original string measurement and drawing code runs.

The loop at 004a470b publishes bit 2 of the command tick at 0089d184 to
00897989. At 0052495d both that byte and a terminal land flag (0x02000000
or 0x04000000) are required. Loading the selector (0089c665 bit 0x200)
suppresses this draw. The measured width of “Press Space Bar” is 138.
The 384 × 368 panel puts its left edge at local x123. Local y372 is the
bottom plus a quarter line, truncated. If the origin exceeds the display
height, the original uses the display height minus 20. The 197 cases
check the glyph indices and origins across both results, two blink cycles,
five normal sizes, a short viewport and negative controls.

## Input and destination

On a visible result, 004a9d90 takes scan code 0x39 on press through
004a9ff4 → [004aab80](../generated/004aab80.c) action 0x63. Enter does
not take that path. Open message states 2 and 3 consume Space. 004ab498
requires turn > 10 and load bit 0x04000000 clear. With a terminal flag and
statistics visible, 004ab4b2 calls 0048b480 (empty interface list here),
clears the statistics bit, then calls 0041b4f0. In land mode 8 the code
sets land bit 0x20 and emits no selector request. In the ordinary path it
sets load bit 0x08000000 and 00479cf0 emits opcode 0x4a with argument 54.

The test supplies the original file bytes at the 00525f80 call in 00486350.
The selector number at 0089a315 is 54, from offset 776 of LEVLSPC2.DAT.
Feeding the actual packet to 0043e8e0 reaches 0043fb95 → 004858f0.
That match writes level 54, mission 99 and load bit 0x200. 00485660
skips the ordinary level header at 00485673. The next destination at
004859cb is 00412960(0), the world selector entry. The 24 key cases cover
both results, the guard boundaries, special mode and modifier controls.
File paths and I/O, unrelated cleanup, the selector entry itself and
follow-on session work are intercepted. No native OS interaction, GPU
capture or complete progression is claimed.

## Mission countdown

Run `python -B scripts/check-native-campaign-countdown.py GAME/d3dpoptb.exe`.
The original draw call at 00522ae9 reaches [004a5d70](../generated/004a5d70.c).
The timer at 0096a85c is measured in turns. The independent display bit is
0096a860 & 2. Level bit 0089c669 & 0x20 hides it while statistics are up.
The test supplies 12 turns per second, the CRT formatter and texture handles.
It validates the original format string, then observes the final draw quads
before GPU rasterization. All 224 F00T3 glyphs in the HUD atlas match the
source dimensions and RGBA bytes decoded from data/f00t3-0.dat and
data/pal0-c.dat, with input hashes pinned by `app/original-hud.json`.

A zero is 11 × 19. The clock uses one zero's width as its right margin
and half its height, truncated, as the top margin. At six viewport sizes
the 2,760 cases cover each second of 07:30 through 00:00 and boundary
inputs. The game continues to show 00:00 until the clock is dismissed
or statistics open. The browser maps the existing visible statistics
condition to this suppression without changing the saved level flags.

Use `scripts/local-render/campaign-countdown.mjs` to check the real
Mission 15 clock paused, resized and resumed. It compares all opaque
glyph pixels with the HUD atlas. Use `scripts/local-render/mission15-result.mjs`
for the normal-speed timeout, death cues, loss, clock and skip-control
removal, and Space to the selector and back. The authored rescue poll
is checked separately with a controlled Prison damage input.

## Browser behavior

Home keeps the existing result camera gate. On a settled result, Space
opens the same selector as Select Level, including after a scripted loss
that still has an input mask. Escape closes that selector and restores the
previous pause state. A leftover flyby bit no longer draws Skip introduction
over the result buttons. Focused controls retain keyboard activation. The
browser also protects modifier shortcuts, held keys, editing, composition,
modal dialogs and pending campaign messages.

The panel samples bit 2 of the live turn when the HUD publishes.
The exact rendered cadence can differ during a pause, catch-up frame or
slow browser update. The browser fits the prompt and buttons without
moving the prompt within the panel composition. Select Level, Restart
and Continue remain browser actions. They use the existing HUD button
frames and F00T3 letters, keep accessible labels and retain text if the font
does not load. The unavailable-statistics explanation stays visible.
There is no claim of native button artwork at those positions.

Run the local render harness with
`--scenario scripts/local-render/result-controls.mjs`. Choose Mission 22,
send the Shaman to the dry approach marked in the scenario, and wait
for a combat loss. The scenario waits for a new blink at each size and
compares the prompt's opaque pixels with the source font at integer
device scales of 1, 2 and 3. Other scales check layout and input.
Check the prompt and layout, use Space then Escape,
click Select Level then Escape, and use the keyboard to restart. The
scenario uses the real mission and controls without setting the outcome.
`scripts/local-render/result-loss-lifecycle.mjs` separately covers a seeded
paused loss.
