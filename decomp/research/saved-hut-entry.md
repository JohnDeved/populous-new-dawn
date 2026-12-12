# Return to a completed Hut after a temporary response

## Mission 2 reproduction for #1522

The earlier [supplied queue control](2026-12-06-saved-hut-resume-assessment.md)
established a missing callback. The following route supplies no actors or orders.

On the tree of 66b825f34795c98b6cec176abdf0669a5acb8227 (also head
07f184808c0b0617f25c03ebfe2dec14cdb3efa1), open Mission 2 from All missions,
dismiss the opening messages and set speed to 2×. Around turn 130, Shift-click
Select brave in the followers panel, then Shift+1. The group has nine members
including 2200. Centre on Green Hut 2 and left-click it around turn 295.
The rendered check uses the camera focus helper and hit testing to place the
pointer. It observes the simulation and uses ordinary UI input for the attack.

Green Brave 2158 leaves Hut 71 on turn 446 for immediate command 19. His
saved location 33391 decodes to cell 8375 on that Hut. On the baseline the
command ended at turn 597, leaving him idle with 33391 still saved. The Hut
was empty at turn 746. Exact combat timing depends on the selected group
and the turn on which the click takes effect.

The deterministic test selects the eight free Braves at turn 294, attacks
through the world command and checkpoints the resulting response at 446.
On the baseline this route reached state 17 at 669 with no command and
hit a missing state 21 occupancy consumer at 1165. The nine-person browser
route ran to 1170 without that exception. The regression checks an entry
order at 669, admission by 720 and matching continuation through 1900
from both the live game and the loaded checkpoint. This does not establish
a general fix for entering state 21 from idle.

## Original evidence and limits

Run `python3 scripts/check-native-saved-hut-entry.py "$POPULOUS_EXE"` with the
repository oracle environment. D3D SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`,
2,275,840 bytes. The 81 calls supply person, building, land and pool records
to 0043d0e0. Execution returns to a sentinel without intercepting callees.
The caller order in 004366b0 is from the reviewed export. This does not
replay an original campaign or prove the upstream choice of defender.

A queued order precedes vehicle and building recovery. The saved location
minus one packs even X and Y coordinates. For a registered state-2 Hut,
0043d0e0 accepts a friendly target unless an occupant is already there.
0040a3f0 checks the actor's current terrain cell for that veto. A free
record is allocated before the eligibility check. An accepted order goes
to slot zero with flags 32, one reference and the Hut handle. The preparation
routine 00438730 converts entry to command 10 during dismantling. A vacant
cell, a hostile Hut, ineligibility or a full pool consumes the saved location
without issuing an order. An absent location returns before clearing flags.

The port additionally verifies the footprint against the full building
handle because scalable worlds can share ten terrain bits. The change
leaves vehicles, construction command 6 and non-Hut controllers outside
this recovery path. No new save fields or compatibility paths are involved.

## Effect on the separate Hut 3 sweep

In the Mission 2 assault regression, Green 13, 19 and 2158 resume Hut 71
at turn 561 and 2234 follows at 600. That changes the downstream fight.
At 715 Blue Brave 1226 still occupies the target footprint, so turn 716
must preserve the assault. Green 18 is on the footprint at 780. It empties
at 781 and the next four-turn sweep at 784 clears bit 16. The regression
checks both occupied and empty visits, including checkpoint continuation,
without changing the sweep implementation.

## Consequences for two Mission 2 combat controls

The first full run on 4333fd4586d08bd8583716cf11ce1acf76a66ad5 failed
three tests in shard 3. A diagnostic with only the recovery callback
returning false restored all six prior tests in the two affected files.
A separate call trace found these completed-Hut returns.

* In the turn 116 attack on Shaman 20, Green 2158 resumes Hut 71 on turn
  361 and 13 and 19 follow at 365. The same Blue Brave 1235 still fights
  Shaman 20 at 622 with 14.1 HP. His last living visit is 691 at 0.9 HP.
  Corpse 2264 starts on turn 692 at ground height 142. Its lifetime,
  phase checks, animation, frozen frame and last visit retain the same
  offsets from death. It retires at 1160.
* In the Camp route, Green 1261 resumes Hut 71 on turn 1793. The original
  raid admits 7 and 6 on turn 2490. The task stages with fallback 18,
  regroups with fallback 14, then issues its shared attack on turn 3076.
  A lone defending Warrior falls on turn 3908. Sending the first two trained
  Warriors against the same target instead gives an actual casualty of
  member 7 at 3300, taking Blue's Green kill credit from six to seven.
  The tests cover both commands and verify the original owners.

Run `node --test --test-concurrency=1 tests/live-authored-follower-corpse-phases.test.mjs tests/mission2-raid.test.mjs`.
These are deterministic port observations. The original probe establishes
entry dispatch only. It cannot establish the exact later combat rolls.
