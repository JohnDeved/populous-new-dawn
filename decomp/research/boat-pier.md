# Mission 22 pier departure

## Player route and observed failure

In All missions → Mission 22 dismiss the messages. Select the Shaman and
Ctrl-right-click Blast to charge it. Move via browser world points (0,-45),
(20,-45) and (27,-33). Cast twice at the Warrior by the pier (99). Select
the Shaman again, board Boat 95, clear selection with Escape and immediately
right-click the Boat and choose **Unload all passengers**. The Chromium
replay focuses the camera and advances the game one simulation visit at a
time between real inputs. No passengers, spells or orders are injected.

At 091c456930eb8f5b8740ae888a19a2acc96ff6e2, Shaman 89 launches at turn
336 with 58 HP. Native coordinates are (10330,6177,48), velocity
(-118,60,-109). At +4, stepLiveImpulseImpl removes the browser HP and
the roster retires her at (9878,5761,0) while native life still reads
1160. The Shift-primary path in #1531 reproduced the same 42 visits.
Absolute launch turns can vary with startup. Compare relative visits.

## D3D control

Run `python3 scripts/check-native-boat-pier.py "$POPULOUS_EXE"` from the
repository root. SHA-256 of the required D3D input is
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The prepared Mission 22 terrain and walk mask are port inputs. Supply the
observed launch fields to 004d32b0 with one person in the object lists.
The probe intercepts the animation setter 004d4040 (marks the object set),
sound 0048a050 and allocation 004ed8a0. Physics, cell changes, state
dispatch, health and the return from the dispatcher run on the CPU.
This does not prove acquisition, launch selection, a full original frame,
or a complete original campaign. Model 2 is a supplied passenger control.

| Visit | Original result for the Shaman |
| --- | --- |
| +1 to +3 | Heights 76, 72, 36. States 10, 17, 17. |
| +4 | 004d43a0 → 004eeff0 → 004d2740 state 2. Life 1160, speed 0, sound 17 and splash 7/65 requested. |
| +5 | 004d5b60 moves 40 units, then 004ef140 finds no support at (9906,5789), height −16. |
| +12 | (10102,5985,−128), still 1160 life. |
| +19 | Height −240 and alive. |
| +20 | Height −256, state 3, zero life. With support supplied immediately before the visit, state 10 with life retained instead. |

At 004d5bca the two signed words at 005a7060 + 50 × model + 10 and
+12 are −16 and −256 for models 1 through 8. The shoreline category
determines the first 13 steps. Open water uses the opposite of the
requested facing. All 384 supplied position/bearing combinations per
model reached the same depth and death visit. Final XY is asserted only
for the zero tribe view used by the existing simulation adapter.

## Browser boundary

The live correction begins at water contact for an uncommanded,
detached resting passenger. It keeps the same physics and display owner
until recovery or death, including across a current checkpoint. The
contact splash is emitted once. The existing browser death path handles
retirement. For a late recovery, original dispatch returns at −240 and
the browser's end-of-turn position sync grounds the recovered unit.
The browser still retains transport state 30 during flight. Its
pre-contact state transitions, tribe camera, random sequence, generic
on-foot drowning, forced ejections, queued departures and subsequent
corpse handling are outside this result.

Run `node --test tests/boat-pier.test.mjs tests/vehicle-panel-runtime.test.mjs`.
The focused tests supply seating. In the separate Chromium route, save
from the Game menu at +12, verify the stored person and flight identity,
advance four visits, then use Load Game → Load checkpoint. The four
repeated visits must agree and +20 must remove the same person. Only a
disposable browser profile is used.
