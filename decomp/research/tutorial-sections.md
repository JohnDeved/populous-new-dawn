# Tutorial section choices

## First Obelisk release

Follow the [opening lesson](tutorial-obelisk-transition.md) from the main menu.
Select the Blue Shaman, click the first Obelisk and wait through its 50-turn
completion delay. After the tour, dismiss message 535 and click one of the
three new Obelisks. Use a fresh Tutorial for each choice.

The [baseline](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7664517759)
stayed at v41 = 0 for 320 more turns with no successor. ID 2 is the first
Obelisk's runtime ID. Use the zero-based authored `triggerSlot` to identify
slot 42. The first handoff precedes the later region-clear command 1216.

The executable SHA-256 is `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
[Level 79 and CPSCR057 identities](../../tests/tutorial.test.mjs) pin the level,
header and script. The observations below separate native routines run with
supplied inputs from the browser's stock level.

- [Startup](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7664625847).
  [004edf50](../generated/004edf50.c) deactivates the linked records of the
  seven tested groups. The browser retains the 22 person and two building
  slots as pending templates after construction, before the first turn.
  The original unlinking and pool layout are outside this comparison.
- [Completion](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7664390173).
  [00485b00](../generated/00485b00.c) and [004fb270](../generated/004fb270.c)
  request clones in order 44, 48, 45, 47, 43, 49. The browser represents each
  head and its paired model-9 decoration with one mesh. Native clone allocation,
  copying and first dispatch were intercepted. CPSCR057 words 1659–1839 observe
  the depleted head, run the three-marker tour and advance v41 to 99.

## Section entry and limits

| Head slot | Linked model 88 | Browser height supplied | Move visit | Browser X, Z | Introduction |
| --- | --- | ---: | ---: | --- | --- |
| 44 | 17 | 712 | 9 | 29, −113 | Seven camera events ending at cell 8, 102 |
| 45 | 73 | 104 | 12 | −51, −117 | Hut 19 and Braves 37, 38, 39, 116, 115, 117, five camera events |
| 43 | 16 | 148 | 12 | 65, 17 | Smooth focus at 18176, 59136, angle 1403, Spells and message 541 |

[Model 88 trace](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7664564130).
00509c10 sets state 0x49. The state-minus-one dispatch in 0050a750 reaches
[00515180](../generated/00515180.c) at case 0x48. The first visit requests
a separate model 72 visual. The controller has no sprite in the browser atlas.
With a supplied Shaman, the native controller requested 81 sparks and a move
at 004e9dd0, then finished. The heights 0, 208, 412, 616 and 820 produced
visits 12, 11, 10, 9 and 8 respectively. Terrain, allocation, movement and
cleanup leaves were intercepted. This establishes requests and visit timing,
without validating native terrain interpolation, occupancy or movement physics.

CPSCR057 words 1078–1146 and 1568–1639 use 1217 to stagger message expiry
and 1141 to [clear Blue selection](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7664517759).
Words 2487–2541 request the smooth camera via 004901e0 and Spells via
[00492d20](../generated/00492d20.c). The next training instructions at
1041–1077, construction lesson from 1158 and subsequent Stone Head lesson
remain outside these slices. In particular the first camera ends over an
empty island before the next training instruction and its prerequisites.

Run `node --experimental-strip-types --test tests/tutorial*.test.mjs` and
`"$POPULOUS_PYTHON" -B scripts/check-native-tutorial-expiry.py "$POPULOUS_EXE"`
in the [verified environment](../../engineering/native-setup.md).
The latter compares 00431040 against the TypeScript schedule on synthetic
oldest-first lists of length 0–32 and seven seeds. Ages, list links and
seeds are supplied. It checks every delay, final cosmetic RNG and unchanged
native gameplay RNG. It does not execute the full script.

[Browser evidence](https://github.com/JohnDeved/populous-new-dawn/pull/1604)
uses rendered clicks with stepped simulation during worship. The normal
Tutorial menu omits Save and Load. The store test exercises checkpoint
continuation and restart independently. The Brave rejection test supplies
a Brave because only the Shaman starts live for Blue.
