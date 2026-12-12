# Population and portrait draw timing

## Two HUD consumers

[004a4450](../generated/004a4450.c) increments the 32-bit draw counter at
00897981 once at 004a4710 before drawing the gameplay interface. The hover
bits written immediately afterward come from a different counter. The
extended model-highlight probe executes 004a470b through 004a472d with
256 supplied inputs including unsigned wrap. The [outer deadline
probe](temple-tile-clock.md) separately covers the pacing decision.

- [004a0800](../generated/004a0800.c) selects the full population color
  using bits 8, 5 and 2. All three set gives palette index 228. Otherwise
  the full bar uses 139. The original population probe checks 512 frame
  values at or above capacity.
- [0049fe70](../generated/0049fe70.c) selects 243 for an unhovered Shaman
  in states 25 or 29 with at least maximum health minus 225, when bit 2
  is set. Otherwise the ordinary background is 172. The existing portrait
  probe checks the health boundary, states, missing Shaman and hover.
  During a real encounter the live motion record can own the state while
  the ordinary native field is absent. The HUD now follows flight,
  encounter motion and ordinary state in that order.

The scene uses the same eligible draw as the shared materials. Space
suspends simulation and ordinary sprite animation. It leaves this counter
running. The panel warning and dismantle bits use another source and
remain unclassified. Tutorial highlights are outside this change.

## Rendered comparison

On c26e9d7f66881f30cb43cb55c44f004c0a3362d6 the Mission 8 HUD showed
7 of 6. With Space pause at turn 17, draw 292 still showed red instead
of green. The probe reads the computed color of the visible meter. It
runs the Scene on 25 ms timestamps and checks a repeated timestamp
and a late draw. The repaired meter returns to red at draw 296.

The Mission 2 control uses All missions and selects the Shaman through
the portrait. It supplies the existing command adapter against authored
Warrior 13 and advances simulation ticks up to combat. No health,
combat state or frame number is supplied. The old portrait stayed dark
at turn 359 in state 29 with 100 health. Its normal state field was
absent. The repaired canvas at turn 358 showed red on draws 188–191,
dark on 192–195 and red on 196–197. The probe reads canvas pixel
(35,116) at the edge of the fill. Opening phase and turn can vary.

Run `POPULOUS_URL=http://127.0.0.1:4361 node scripts/check-browser-hud-clock.mjs OUTPUT`
with an existing empty directory. Run `node --test tests/live-hud-palette-color.test.mjs tests/hud-shaman-portrait.test.mjs`.
In the documented environment run each of `scripts/check-native-model-highlight.py`,
`scripts/check-native-hud-population.py`, `scripts/check-native-hud-portrait.py`
and `scripts/check-native-temple-clock.py` with D3D SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The last also takes GAME/data/anibl0-0.dat.

The full portrait comparison exits 1 on existing fixture drift. All 322
backgrounds and 440 recorded directional cases match. There are 32 additional
electrocution cases in the current atlas. Live layer comparison succeeds
for all 472, but the additional rasters lack a recorded reference.
No fixture was rewritten.

The separate Mission 1 population test supplies counts at 2× HUD scale
for the 38 pixel hashes. The native caller fixture forces enabled buttons.
For an empty class the live button is disabled with no count or icon.
The test checks that first, then supplies a distant follower in Nearby
mode to produce an enabled zero. It checks both original hashes agree.

Original timing inputs,
selected object data, UI and projection leaves are supplied across
these separate probes. Original renderer output, launch phase, actual
wall time, pointer targeting of the Warrior and complete HUD behavior
remain unverified.
