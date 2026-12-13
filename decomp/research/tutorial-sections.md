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
[00492d20](../generated/00492d20.c). The construction lesson from 1158 and
subsequent Stone Head lesson remain outside these slices.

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

## Warrior training on the first island

[The next missing instructions](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7665130585)
follow the seven-event camera for slot 44. On the first section route the browser
stayed at v37 = 7 for 320 further turns. There was no training building or Blue
Brave and marker 1 had no target. The original cases below use the same pinned
EXE, level, script and header as the first release above.

- Word 343 runs in the EVERY block at 340, before the section test. Invoking
  [0048cc60](../generated/0048cc60.c) three times from this command in the
  original script reached [004919e0](../generated/004919e0.c), returned to
  word 347 and wrote 500, 1000, 1500 at 0089db1d. The available mana field
  is tribe offset 0x955. The browser test separately verifies execution on
  turns 15, 31 and 47. Those inputs do not establish native end-to-end timing.
- The next eligible pass at v1 = 0, v37 = 7 opens Followers. The [HUD
  probe](../../scripts/check-native-tutorial-highlight.py) exercises word 1051.
  Commands at 1053 and 1057 reach 004916f0. Field IDs 1185 and 1186 call
  004c2c40 with model 2 then 3 and owner zero. With the original writes enabled,
  the Blue permanent spell mask at 0096070a gains masks 0x04 and 0x08. Four starting
  masks, including zero and all bits set, preserved adjacent stock and building
  bytes and the second tribe. This does not grant extra shots.
- Command 1151 at 1061 calls [004fbf40](../generated/004fbf40.c). Marker 1
  selects cell (250, 102). The empty-cell control leaves trigger 112 flags at 1.
  Installing its authored index in that cell sets flags to 3 through the same
  command. On each phase 0–3 the next [004fb270](../generated/004fb270.c)
  visit requests the Warrior Training Hut (slot 83) and two Braves (85, 84).
  Original slot records and the cell occupant are supplied. Allocation, copying,
  first processing, deletion, reference checks and presentation leaves are
  intercepted. No native training completion time was measured.

[Replay](https://github.com/JohnDeved/populous-new-dawn/pull/1605) the first
section, dismiss the training message, Shift-click Idle Braves and click the
Warrior Training Hut. The [store regression](../../tests/tutorial-obelisks.test.mjs)
checks both trainees across reload, one school, and the two other routes with
the group still pending. The next condition checks Blue Warrior and training building
counts before another flyby. The later region clear remains unverified.

Run `"$POPULOUS_PYTHON" -B scripts/check-native-tutorial-training.py "$POPULOUS_EXE"`
in the [verified environment](../../engineering/native-setup.md) for the mana,
spell and marker controls. The command cursor is supplied. The probe stops
before 004fb270. The link requests above come from a separate intercepted run.

## From the Warriors to the Brave lesson

[Player reproduction and source controls](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7665514805)
start on the first island. After training both Warriors the browser saw two
Warriors and a school but stayed on the island for another 320 turns.
[The store test](../../tests/tutorial-obelisks.test.mjs) timed out at turn 2608
on the same main tree. The next missing code is CPSCR057 words 936–1016.

The [training probe](../../scripts/check-native-tutorial-training.py) also runs
[0048c6b0](../generated/0048c6b0.c) on that branch under its original EVERY
header, with Blue signed counters at 0089dbf5 and 0089dd53 supplied. Commands
are intercepted at 0048cc60. With v1 and v36 initially zero at turn 1440, two
or three Warriors and one school advance v36 on turn 1455. The camera starts
at 1471 with position (34, 128), zoom −20, angle 960 and a return to zoom zero.
Marker 2 follows at 1519. The next pass at 1535 requests message 42 (string 559)
and sets v1 to 2. Six negative controls cover the count thresholds, a negative
signed word and the state gate. Times are relative to the supplied start.

At word 987 the direct dispatcher call exercises 004fbf40 against the empty
and occupied marker (34, 138). A separate controlled 004fb270 visit for
trigger 113 on each of four phases requests the following links in order.

| Slot | Request |
| --- | --- |
| 101 | Blue Brave |
| 86 | Flatten at native (8960, 33024) |
| 102 | Red Brave |
| 99, 100, 98, 97 | Erosion around the training island |

The link trace intercepts allocation, copying, first processing, deletion,
reference checks and presentation. A second comparison supplies effect
storage and runs 00509c10, 004ede10 and 004ed700. The first visits reach
00512700 for Flatten and 0050ff30 for Erosion before the next link. Remaining
counts are 14 and 63 respectively. On the untouched level heights with zero
flags and seed 0x12345678, first visits in link order followed by supplied
newest-first updates match the TypeScript controllers on all 271 visits.
The comparison covers terrain hashes, gameplay RNG, remaining counts and
changed-cell requests. The final little-endian height SHA-256 is
`d30207ceb6c91a0ff419c97356909684faf7b4c5e1682a1d9d7827a06386368e`.

Common placement, visual allocation, removal, sound and terrain notifications
are intercepted in this control. It does not establish mixed-object scheduling,
person processing or native rendered terrain. The [browser replay](https://github.com/JohnDeved/populous-new-dawn/pull/1606)
uses the two visible Braves to verify selection and the target of the order.

## From the Brave result to the Warrior prompt

Run the same training probe above. Its second bounded 0048c6b0 fragment
uses CPSCR057 words [340,343) and [760,936), state 2 and a supplied clock
starting at 1920. Supply the Blue and Red Brave counts in their tribe
records at offset 0xa2b. Intercept 0048cc60 and advance the command cursor.

| Blue | Red | Requests at turn 1935 |
| --- | --- | --- |
| 1 | 1 | none, stay in 2 |
| 0 | 0 | none, stay in 2 |
| 1 | 0 | marker 3, message 43, 1187, 1180 |
| 0 | 1 | message 44, 1187, 1180, marker 3 |

Both results enter state 3. Direct 0048cc60 calls at words 895 and 929
reach 004fbf40 at marker (70,104). With the coarse cell empty, flags
stay at 1. Supplying the reference to slot 110 changes them to 3.
A [separate four-phase control](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7666071259)
at 004fb270 requested these links in order, intercepting allocation,
copying, first visits, deletion, reference checks and presentation.

| Slot | Request |
| --- | --- |
| 124 | Flatten |
| 104, 103, 114 | Three Red Braves |
| 105 | Blue Warrior |
| 88, 90, 89 | Erosion |

With one Blue Warrior supplied and the Red count increased by three on
turn 1936, the next visit at 1951 requests the tour at (58,106) with angle
1456. At 1999 message 45 and 1187 follow. The state 3 test precedes the
result block, so the camera cannot start on the result visit. In a separate
control, leaving Red at zero after a win immediately advanced to markers
4 and 70 and message 46 on the next visit.

The native controls establish command scheduling
given counts. They do not measure combat, live population updates, the
rendered camera or the terrain sequence on this island. The store regression
replays both fight outcomes from one current-format save, including reloads
after release and on either side of the instruction.

## Preacher lesson

After the Warrior instruction click the Blue Warrior and then the middle
Red Brave. [The previous binding](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7666446845)
stayed in state 3 after all three enemies were gone. The script now includes
CPSCR057 [556,881). The Preacher blocks precede the Warrior result, so the
first tour starts on the following EVERY visit.

The training probe above supplies state 3, v23=2 and v57=3 at turn 2240.
With one or three Blue Warriors and no Red Braves, 0048c6b0 requests
markers 4 and 70, message 46, 1187 and 1180 at 2255. With no Blue Warriors
and one Red Brave, the message is 120 instead. Both present and both
absent hold. Supply three Red Warriors and one Blue Preacher on 2256.
The tour at (32,80), angle 2016, follows on 2271 and instruction 47 on 2319.
These are VM visits with intercepted commands and supplied counters.

Direct dispatcher controls check each site with an empty and occupied
cell. [Separate visits to 004fb270](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7666446845)
on four phases gave the following zero-based source slots. Allocation,
copying, first processing, deletion, reference and presentation were intercepted.

| Marker | Head | Requests in link order | After release |
| --- | --- | --- | --- |
| 4 | 111 | Flatten 87 and Erosion 0, 92, 91, 93 | Deletes sources and head |
| 70 | 3 | Red Warriors 106–108 and Blue Preacher 109 | Keeps all four sources |
| 5 | 9 | Erosion 96, 94, 95 | Deletes sources and head |

Marker 70 changes flags from 6 to 7 to 5 over release and the next two
visits. No additional copy occurs until another force at word 697. The
browser store test reloads at all three phases and checks the four
retained templates. It also issues the Preacher order through the game
command path. Converted Warriors advance to message 48 and marker 5.
Defeat instead runs the [region clear and retry](tutorial-scripted-region-clear-gap.md).
Mixed-class native scheduling remains open.

## Return from the fighting section

After [the Preacher victory](https://github.com/JohnDeved/populous-new-dawn/pull/1608#issuecomment-7666891928),
main 0c48c50e stayed at message 48 with four Blast shots and no return
Obelisk. The store replay waited until turn 4448 for v1 to advance.

[Native exit commands](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7666894760)
and [return controls](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7667026193)
use the inputs above. The training probe runs CPSCR057 [411,556) with the
original EVERY header, supplied remaining uses and command interception.
On the first visit after victory, command 1163 removes Blast unless v30
is 9 and always removes Lightning. The direct dispatcher reaches 00491570.
Its writes clear each permanent bit and the entire corresponding stock byte.
The browser keeps player shots and gifted counts separately and clears both.

Marker 156 forces slot 5. The linked decoration 11 and Obelisk 12 share
one location. The browser uses its existing Obelisk appearance. The tour
goes to cell 32,104 and message 49 follows four visits later if the head
is still pending. On completion, slot 12 requests Teleport 10. With height
273 supplied, 00515180 requests the Shaman move to (−5888,10496) on visit
11. Allocation, reference checks, deletion, presentation and movement were
intercepted. The script observes the spent head on its own phase and tours
cell 228,36, clears selection and advances v1 from 7 to 8 one visit later.
The store replay saves before release, before the final countdown tick,
in transit and on return, then chooses settlement. The spell and combined
completion branches remain separate.

## First settlement plan

On main ca6a7040, [the settlement camera](https://github.com/JohnDeved/populous-new-dawn/pull/1609#issuecomment-7667237553)
ended without an instruction. The game store still had v13 and v43 zero
after 320 more turns. Waiting for v13=2 timed out at turn 4847.

The [early command probes](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7667243004)
and [plan controls](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7667320275)
used the combat EVERY header for isolated command ordering. For settlement
timing use the [training probe](../../scripts/check-native-tutorial-training.py)
with the original CPSCR057 [1154,1163) and [1476,1643) words. Its mask 31,
offset 1 and supplied tribe 1 visit every 32 turns. With v12=1 at turn
3008, v43 increments at 3038 and 3070. The focus request at 3102 targets
(190,108) at angle 1769. At 3134 the game requests Buildings, highlight 2,
both spell grants and message 33. The interpreter executes 1144 and 1155
directly. The remaining command consumers are intercepted.

The [HUD probe](../../scripts/check-native-tutorial-highlight.py) runs the
panel and highlight commands separately. At 640×480 record 2 has bounds
(2,206,48,258). The Hut button owns a 53×59 canvas with room for all four
rings. Translating its local edges by (−2,202) matches all 192 original
submissions over twelve frames. Other tabs keep the record but submit no
edges. Both Tutorial highlights use [the HUD draw counter](hud-draw-clock.md)
at 00897981. The animation counter froze the cue during the paused prompt.
This covers the pulse through the GPU call boundary. Absolute browser
panel layout and final blending are separate from logical edge placement.

The 004f2720 query counts Blue class 9 records with a zero link at +0x92.
A supplied plan present by 3166 yields message 34 and v18=3466. Arrival
at 3180 delays both to 3198 and 3498 respectively. Another owner or a
nonzero link leaves the prompt pending. In the browser, placing a Hut
starts preparation and allocating its building ends that phase while work
continues. The store replay reloads a turn before the query, checks the
message, and confirms that the partially built Hut no longer counts.
The next section follows the same plan through construction.

## Settlement crew and completed Huts

Same verified inputs as above. Run `scripts/check-native-tutorial-training.py`
against the original executable. The settlement fragment keeps the EVERY
header and gate [1154,1163) and the authored words [1322,1643). The
dispatcher executes 1136, 1140 and 1160. The probe intercepts requests
for messages and highlights. The browser binds the script in the same order,
so each state transition waits for a new 32-turn visit.

- **Plan placement.** [0043e8e0](../generated/0043e8e0.c) case 14 calls
  [004b9190](../generated/004b9190.c) with mode 2 after validation.
  004b9394 calls [004ba9b0](../generated/004ba9b0.c) with the site. No
  selection at tribe +0x931 means no immediate order. Selected people
  share command 6, subject to the chain limit. See [guard posts](guard-posts.md)
  for the other branch. The browser keeps its existing Brave eligibility
  and path checks for a direct plan order.
- **Reminder.** With one finished Hut and no current builders, message
  35 fires once on the first visit strictly past v18. 004f25f0 counts
  states 10 and 33 with model 6 and order flag bit 0 clear. Immediate
  orders take precedence over the cursor. The probe supplies the person
  and order records. A plain Tutorial click on a reachable unfinished plan
  publishes command 6 for the selected Braves. Setting only the browser
  work target caused a false reminder even with four active builders.
- **Idle assignment.** Word 331 sets bit 0x04 at 0089d17c on the opening
  turn. Word 1460 clears it. For a supplied resting Brave the probe runs
  004d9bd0 and stops at the 0043b3c0 order request, the early return or
  004d9ddc. The request requires +0x87 at least 256 and fewer than four
  workers on the Hut. The player radius is 16 in the wrapped 0049c720
  metric. 004ed8a0 prepends new sites, so the first eligible plan in
  the scan is the newest one. The browser visits resting Blue Braves
  and uses live orders.
  This does not cover the separate computer state-20 call at 004d3770,
  later order allocation inside 0043b3c0, or arbitrary chain placement.
- **Hut counts.** Run [004ecac0](../generated/004ecac0.c) through the
  primary list, stopping at 004ed3ad. Supply +4 links at 00890324 with
  +0x13 bit 0x20 set, and retain an inactive control. Class 9 is excluded
  from both totals. Class 2 increments the inclusive counter at tribe
  +0xbaf + 2 × model and only state 2 increments +0xb7d + 2 × model.
  The interpreter reads the rebuilt counters. Exactly two small Huts
  request message 40. More than two skip it. The next visit consumes
  1136 separately for each of the three Hut models and requests 36 if
  the inclusive total is below three. Three completed Huts turn off
  the highlight, request 37 and set v16 to the current turn plus 256.

## Settlement occupancy and return

On [the previous revision](https://github.com/JohnDeved/populous-new-dawn/pull/1611#issuecomment-7668303141)
ten Braves inside three Huts still left the lesson at message 37. The
interpreter omitted CPSCR057 words 1163–1321. Preserve their reverse
stage order in the existing settlement EVERY block, including its 31 + 1
phase. Run [check-native-tutorial-training.py](../../scripts/check-native-tutorial-training.py)
with the verified executable and level inputs above.

- **Occupancy.** Command 1156 calls 004f2670. From tribe +0x881 follow
  people at +8 with bit 0x800000 at +0xc. Read the building number from
  008a03ec at the coarse cell, mask to ten bits, and look up class 2 via
  00890390. The descriptor dword at 005a7270 + 76 × model must include
  0x20. 004f2707 explicitly excludes model 4. Models 1, 2, 3 and 12 count
  in the original. The browser uses its existing building models and
  includes passive resident records. Model 12 has no separate live
  Tutorial building binding. This is a sampled count, so later departures
  need not agree with the stored number. Saves retain the completion
  and first qualifying occupancy turns because v16 moves on each reminder
  and dismissed messages cannot establish the phase of a later save.
- **Timing.** At four occupants and turn 3038 equal to the deadline,
  nothing fires. At 3070 message 39 fires and v16 becomes 3550. After
  equality at 3550 the next reminder at 3582 sets 4062. A fifth arrival
  wins even on that late visit and leaves the deadline unchanged.
  Starting with five, turns 3038, 3070 and 3102 request 119, the
  view-bearing 38 and 41 respectively.
- **Exit.** Marker 157 at (216,122) forces trigger slot 6. Its links
  are Obelisk 61 and decoration 62 at (216,108). The next poll of 1131
  reads the signed remaining-use byte at +0x6b. With one use left the
  script waits. Zero requests marker 159, the Followers panel, the
  return camera and selection clearing. The probe executes both marker
  commands with supplied trigger records. The interpreter control
  supplies resident and cell records and changes the remaining byte
  between visits. Message, spell, panel and camera calls are intercepted.
- **Browser integration.** The store replay worships 61 and follows
  its 50-turn countdown, teleport and seven erosion effects. The return
  trigger at slot 118 owns the four additional terrain links. Both use
  the existing first-visit terrain handler. The replay reloads through
  the transfer and camera, then worships 43 and reaches the spell area.
  This does not establish the later spell lessons or native terrain
  pixel equivalence.

## Stone Head to Guard Tower

[Issue #8](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7668709880)
records the rendered stall. After the opening Obelisk and choice 43, the
Shaman spent the Lightning head at turn 1140. The gift arrived at 1222,
but the last message at 1764 still had string 541. The store replay
through training and settlement on e26b291d also stayed at 541, with
v30, v34 and v46 still 1, 1 and 0 after receiving the shot.

- **Original script.** Under the CPSCR057 EVERY header at [1643,1647),
  [2438,2487) runs before the existing spell-panel branch. At v30 = 1,
  command 1131 samples the remaining use at (50,216) into v34. The
  first two zero samples increment v46. The third requests camera
  (14,238,778), message 27 (string 536) and 1187, then sets v30 to 2.
- **Executable boundary.** Run `scripts/check-native-tutorial-training.py`
  with the verified EXE and adjacent level inputs. It keeps the original
  fields and [2438,2542) under that header. The probe supplies slot 76
  and its remaining byte, runs the interpreter and 1131 and stops the
  presentation calls at dispatch. With the byte cleared at 1140, 1145,
  5440 or 5451, camera dispatch occurs at 1176, 1192, 5480 or 5496.
- **Player path.** `tests/tutorial-obelisks.test.mjs` issues the worship
  order on both routes, reloads during worship, before each sample and
  while the gift is travelling, and checks for a single camera and message.
  The store turn is one past the script sample after a tick. The first
  empty sample anchors save validation even after closing the message.
  The shot can arrive later. This scope ends at the Tower instruction.
  Approach and casting, retry stock and marker 146 need separate checks.

## Walking into Lightning range

[Issue #8](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7669160688)
shows the player clicking the Tutorial Tower. On 54e24452 the store
returned false at T1254, with state 19, one shot and 260 Tower HP. A
plain move to the Tower is a different command. The original ground
approach sets a direct destination and checks range during movement.

- **Input.** See [spell release records](spell-modifier-controls.md) and
  [the Game options](game-options-static/findings.md). Mode 13 release
  with range result −2 selects action 0x6d. The branch at 004ac45b emits
  command 0x6e with the raw point and the model byte. Bit 7 is the
  Autocast option XOR the Alt bit. Ctrl retains targeting. This Tutorial
  uses Autocast on as directed by string 536. The original installed
  default is unverified and the general option remains unavailable.
- **Movement.** [0043e8e0](../generated/0043e8e0.c) case 0x6e writes
  +0x4f and +0xa8 and enters state 38. [004d2740](../generated/004d2740.c)
  case 0x26 clears bit 16. [004d32b0](../generated/004d32b0.c) switches
  on state minus one. Its case 0x25 calls 004df670. Apple LLVM 21
  `objdump --disassemble --start-address=0x4df670 --stop-address=0x4dfac0`
  on the verified EXE shows calls to 004d6660 and 004d3ff0 for speed
  and animation. On foot 004df723 calls 004e9dd0 with the captured
  target. At 004df72b only counters with the low two bits clear reach
  the range test. A positive result selects substate 1 (stop) or 2
  (Autocast). The next visit checks stock before requesting allocation.
- **Control.** Run `scripts/check-native-tutorial-lightning.py` with the
  original EXE and adjacent `levels/constant.dat`. The control supplies
  the action branch, mouse position, option, key state, Blue Shaman and
  counter visits. It passes the emitted slot directly to the dispatcher
  and supplies a near position on counter 1. The range sample at 4
  schedules the next step. At 5 the one-shot case requests a class 11
  model 3 at (3840,61184) for target (3883,61191) and spends the shot.
  The allocator returns zero. The order startup, terrain height at
  allocation, animation setter and motion release are intercepted too.
  Without Autocast the Shaman stops and keeps the shot. Without stock,
  the timer runs down before the stop. This does not execute the command
  ring, terrain traversal, projectile or impact.
- **Game store.** Both Tutorial routes use the authored Shaman, Stone
  Head reward, Tower and Preacher. Tests reload before departure,
  during movement, after the positive range sample and after allocation.
  They cover the ordinary hit, a replacement move, Ctrl with Alt, a
  controlled empty-stock case and malformed saves. The implementation
  covers Tutorial Lightning and Blast on foot. Other spells, vehicles and building
  exits remain separate. The later retry and marker 146 still require
  the CPSCR057 [2354,2438) branch.

## Lightning refill and the Totem Pole

On `642e114c` both [Tower replays](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7669742240)
stalled after the Preacher and Guard Tower counts reached zero. At turns
1538 and 5863 the instruction was still 536 and v30 was 2. Neither the
hidden trigger nor the Totem was present.

- Restore CPSCR057 words [2297,2438) under the existing EVERY header
  [1643,1647). They run before the Stone Head checks. At v30 = 2,
  while both Red counters are positive, a zero stock read (1077) advances
  v47. A nonzero stock leaves it untouched. The third empty sample grants
  Blue model 3 (1115), requests message 114 (string 543) and clears v47.
  The HUD and the following cast use this low nibble. A replacement
  does not add another Stone Head gift.
- The controlled 0048c6b0 run in `check-native-tutorial-training.py`
  supplies enemy counters, Stone Head use, gift and cast turns. The real
  1077 and 1115 dispatches read and write the stock byte at 00960721.
  Empty samples at 1192 and 1208 survive the gift at 1218. After the shot
  at 1321, the 1336 poll grants another even if the Preacher dies at 1341.
  Losing either enemy by 1336 suppresses that grant.
- With both counters zero, turn 1464 requests 113 (542) and forces
  marker 146. The original 1151 changes slot 7's flag byte from 1 to 3.
  The 1480 visit is silent. The 1496 visit requests 115 (544) and camera
  (42,238,249). After two positive samples at 1512 and 1528, supplying
  zero remaining uses at 1544 requests 116 (545). The probe intercepts
  presentation and supplies the head records and their uses. It does
  not execute input, worship or linked creation in this interpreter run.
- In LEVL2079, slot 7 releases trigger 70 paired with scenery 71. Its
  mode and reward links select static object 149. Slot 70 releases effect
  72 followed by Red Braves 79–81. This slot is distinct from marker 70,
  which belongs to the Preacher retry. Slot 74 is already the Vault.
  The store tests carry both player routes through work 9 of 10,
  the initial bridge visit, the next use poll and the end of the effect.
  The save validator uses the victory and prayer turns to distinguish
  a pending poll from a stale or repeated request. It checks the
  controller at visits 1–62 against the authored crossing, prayer turn
  and original rise per row. Visit 63 removes the effect. A mid-flight
  reload must match all final heights of an uninterrupted replay.
- [Authored bridge probe](authored-bridge-origins.md) now checks Tutorial
  too. Run `python -B scripts/check-native-authored-bridges.py <exe>`
  with `--tutorial-browser <native-terrain.json>` for the optional
  before/after comparison. With the completion bit supplied, 004fb270
  dispatches the linked source at (11008,61696) targeting (11008,256).
  The isolated controller completes in 63 visits. The comparison retains
  the authored effect link and omits the three person links. Allocation
  storage, world registration, trail creation and presentation remain
  intercepted. Browser movement and Brave placement are separate evidence.
  This step ends at the Vault instruction. It does not prove traversal,
  Vault use or the next script branch.

## Vault of Knowledge and the Blast lesson

After the bridge, select the Shaman and click the Vault (slot 74).
The [reproduction on the preceding tree](https://github.com/JohnDeved/populous-new-dawn/pull/1615#issuecomment-7670066284)
crossed the bridge and spent the use, but stopped at string 545. In the
direct route the panel already offered four Blast shots before the Vault.
After the combat and settlement sections it offered only the single gift.

- Run `python -B scripts/check-native-tutorial-highlight.py <exe>`.
  For Tutorial, 004b1e10 calls 00486160 at 004b1ebd. The separate
  startup check supplies the post-I/O buffers, two tribe counts, level 79,
  Tutorial flag and Blue owner. With initial stock bytes 0, 4 and 255,
  00486160 clears 00960720. It remains zero after 0042ca00 and the
  0042b518–0042b575 loop. The permanent model 2 bit is clear. The
  statistics call at 00527b70 is intercepted. Other world initialization,
  file loading and the player profile are outside this run.
- In the [spell discovery path](spell-hud-visibility.md), 0042cbc0
  with slot 75 as the sole supplied reward source sets mask 4. With an
  empty list the mask is zero. At zero stock 004c3110 returns 0 and
  004c31e0 returns 4 with the source, so the player sees an undiscovered
  spell. For stock 1 or 4 the first predicate returns 3.
- Run `python -B scripts/check-native-tutorial-training.py <exe>`.
  Supply stage 5 and slot 74 in the coarse cell for (52,254). Execute
  CPSCR057 [1643,1647) and [2241,2542) in 0048c6b0. Command 1131
  reads one use on turn 1768. With zero uses starting at 1784, v45
  increments at 1784 and 1800. At 1816 command 1176 requests message
  117 (string 546), three 1115 commands grant one Blast each, 1187
  follows and v30 reaches 6. Initial stock bytes 00, 01, 03, 04,
  10 and 15 hex end at 03, 04, 04, 04, 13 and 15. The probe intercepts
  presentation and supplies the use count. It omits gift delivery.
- The two store routes in `tests/tutorial-obelisks.test.mjs` reload
  during worship, before each poll, after the prompt and after a cast.
  The browser delivers the fourth shot through the existing 82-turn
  gift path. There is one Blast gift in this level. The saved use turn
  checks both the countdown and the pending gift after message dismissal.
  The subsequent island objectives and native gift flight are unverified.

## Walking into Blast range

After [the Vault](https://github.com/JohnDeved/populous-new-dawn/pull/1617),
select Blast and click the closest Red Brave. On ef6c36a0 the click at
(314,375) targeted (25,−15). From T2307 to T2427 the Shaman stayed in
state 19 at (36.984375,−6.9921875) with four shots and no casts. The
tooltip reported rechargeable stock even though the permanent bit was clear.
See [issue #8](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7670510341)
for the two store routes and the next island objectives.

- Run the Lightning probe above for both models. It supplies mode 13 and
  the mouse point for 004ff090, then starts the release branch at
  004ac45b. For Blast, command 0x6e retains the point (8491,1799)
  and model 2 with the same Autocast and Alt bits. The supplied near
  position at counter 1 allows 004df670 to schedule at counter 4.
  On the next visit the allocator receives class 11, model 2, Blue,
  (8448,1792). Stock at 00960720 changes from 0x14 to 0x03. The
  high nibble counts active gifts. Alt with Autocast leaves 0x14 intact.
- At 004dfa25–004dfa4d the approach clears a 20-byte record before
  allocation. The probe pre-fills it with 0xaa and checks the advance
  and all 20 bytes at 004ed8a0. An approach uses the captured cell.
  An ordinary in-range person cast retains the direct person target.
  The probe supplies the same boundaries as for Lightning. It does
  not trace picking, travel, allocation success or damage in the original.
- The two store routes save and resume before departure, on the way,
  after a positive sample and after spending one shot. On foot the
  range bands put 4800 outside Blast and inside Lightning. A forged
  Blast allocation at this distance must fail to load. Range uses ground
  height at the same coordinates as the live caster. On the second route
  at turn 6428 a forged height of 896 used to admit distance 4500 despite
  ground height 101. The test rejects that save without a write. The Ctrl+Alt
  route stops in range with stock intact. The UI distinguishes limited
  shots from permanent knowledge. The [island polls](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7670510341)
  and their scripted orders remain separate.

## Island walks and the fourth Brave

Run `scripts/check-native-tutorial-training.py` with the verified executable
as above. The probe supplies the Shaman, linked trigger, Red occupants and
stock. It executes 0048c6b0 with the original EVERY and CPSCR057 words
[2024,2542). The island checks run **before** the Vault awards Blast.
The probe intercepts presentation. It does not simulate travel, damage
or the later trigger pass.

- At stage 6, 1068 samples markers 10–13. Variables 25–28 initially
  include the hidden fourth Brave. The first live read gives 1,1,1,0.
  With slot 79 removed at turn 2104, 1132 orders the Shaman to marker
  122. Removing 80 at 2136 replaces this with marker 123. Clearing 80
  first skips the first walk. Neither order repeats on the next visit.
- The [dispatcher trace](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7671217132)
  reaches 0043b2a0 and 00438730. In the probe, state 19 remains and
  bit 0x10 at +0x0c is set. One model 3 order remains, with coordinates
  (12544,3328) then (14080,4864). The browser uses its existing return
  order path. The route tests resume both active orders through the store.
- With targets present and stock held at zero from turn 2072,
  message 28 (string 537) arrives on the sixth sample at 2152.
  Supplying one shot at 2168 resets variables 42 and 61. This tests
  detection of replenishment, without assuming a source for the shot.
- With no targets at 2168, 1151 forces marker 230 (slot 1 flags 1 to 3),
  followed by message 29 (string 538) and stage 7. The store routes
  check release of linked slot 82 and continuation without duplication.
  See the [failure before the change](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7671386392).
  The subsequent stage 7 objectives remain separate.

Review reproduced three invalid loads on 9639be06. Setting slot 1's
range to 65535 enlarged the worship scan. Setting variable 60 before
the first cast or 62 at the first walk could suppress a later order.
The validator checks the authored radius and records the two dispatch
turns independently of the current order, which the player may replace.

## Fourth Brave to the hub

On [the previous tree](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7671859052),
the player could enter the Blue Guard Tower and spend the last Blast
on the visible part of the fourth Brave. The lower part was obscured.
No Red Brave remained at T3079, but the latest message was still
538. The two store routes showed the same stall after 300 turns.

Run the verified training probe above. Its [comparison](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7671719523)
executes 0048c6b0 with the original EVERY and CPSCR057 [1840,2542).
The probe supplies the fourth Brave, stock and trigger lifetimes.
The interpreter reads the areas, one-off stock and remaining use, and
forces marker 158. Presentation, camera and selection commands are
intercepted. This does not establish original Tower admission, casting
from a building, impact, linked object creation or travel.

- Stage 7 samples all four areas. Holding stock empty with the fourth
  present issues message 28 on the second visit. A supplied refill
  resets v42 and v61. Stage 6's three-visit divider v51 stays separate.
- Remove the supplied Brave at T2824. Empty areas issue message 30
  (string 539) and advance to 8. This visit skips the stock read.
  Only on T2840 does message 31 (540) force slot 4, request the
  camera at (70,22,472) and advance to 9.
- At T2856 and T2872 the supplied slot 15 has one use. Supply zero
  at T2888 and the interpreter requests Followers, the return camera
  and cleared selection. The repeated zero read does not restart it.
- In the port the authored head appears at (65,−31). Its 50-turn delay
  releases effect 13. Both routes save during this delay and during
  teleport, arrive at (−35,−49) on visit 11 and resume the one-shot
  camera. The last Brave can still be in flight on the first empty
  area sample. The test checks removal at the next instruction.
  Combined completion of the three lessons is a separate branch.

Review of 8a664bc3 found that a corrupted slot cursor could send
0043c340's counterpart outside the 50 authored worship positions.
The checkpoint tests reject corrupt cursors, expiry timers and work.
Positive controls reload with the 16-turn slot timer active and again
with partial worship work before the 50-turn countdown.

## Completing all three lessons

On [the previous tree](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7672452332)
a checkpoint produced by the combat → settlement → spell route reached
the hub in Chromium. Even at turn 7426 v44 and v48 remained zero. The
ending between the mana grant and the combat return was missing.

Run `python -B scripts/check-native-tutorial-training.py "$EXE"` with the
same verified EXE and CPSCR057 inputs as above. The completion case runs
0048c6b0 with the original field table and words [340,411). The harness
supplies the lesson states, Blue flags 0x80 and the Obelisk at cell
(72,22). It executes the mana grant, remaining-use read and win command.
Message submission and opening are intercepted. The call hook observes
0049a1c0 without replacing the flag write.

- With v1=8, v13=10, v30=9, v40=1 and zero uses, turn 7327 adds 500
  mana, reads slot 15 and requests message 141 (string 1221) and auto-open.
  v48 becomes 1 and v44 becomes 1. Turn 7343 adds mana and increments
  v44 to 2 without a second message.
- At 7359 the next grant and read precede the only call to 0049a1c0.
  Blue flags become 0x40080 and v1 becomes 10. Only the grants remain
  at 7375 and 7391. The four missing-prerequisite controls never announce
  or win. With one use left, v44 advances past 2. Spending the head at
  7360 in that control cannot retroactively win.
- The script runs before the turn increment. The port checks the outcome
  afterward on multiples of 16. The normal store route therefore sees
  string 1221 at 7328 and victory at 7360. The last lesson can finish on
  any of the three section schedules. Record its turn to validate the
  next three polls even after the player dismisses the message.
- The store exercises checkpoints separately from the Tutorial pause
  menu, which omits Save Game. Completed level index 78 is local to the
  result. Mission 79 is outside the persistent campaign profile.

This comparison ends at the original forced-win flag. The existing browser
result screen, its statistics and restart controls are separate consumers.

The combat-last and settlement-last regression cases supply the respective
pending return on copies of the spell-last world. Combat returns in the
same block after the ending check, so the first announcement waits 16
turns. Settlement returns on 30 mod 32 and the first announcement waits
one turn. Both cases reload before victory. They test scheduling and
checkpoint continuation, not two additional full playthroughs.

With a forced loss at 7359 the player loses even though v1 reaches 10.
A nonzero Blue defeat timer instead suppresses the outcome. The save
reader rejects those conflicts and inactive script or outcome processing
during the ending, before replacing the current world.

The Tutorial runs Red's script through `withCampaignTribe`. The current
checkpoint must retain the shared reference between `ai` and
`campaignAIs[1]`. Before the identity check, a second copy with v44=3
at 7359 skipped the win, while a null script entry threw on that turn.
