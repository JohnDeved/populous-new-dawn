# Mission 14 direct timber at the Balloon Hut

On c709e1f0bdb26097830a79e4573bd41727b8d480 choose All missions,
Mission 14, close the opening messages and use 2× speed. Select Blue Brave
50, open Buildings and place the 11-wood Balloon Hut at (101, −25) at its
default angle. About 1,810 turns later, select Brave 55 and click standing
tree 40 near (75, −43). The local Chromium run used the scene camera and
hit tests to locate real mouse targets, without changing simulation state.
The worker acquired one log, registered the door goal (28672, 3264) and
lost four waypoints at the coastal notch. At turn 2692 he was stationary at
(95.33203125, −19.6015625) with his cargo and delivery still assigned.

Run `node --test tests/mission14-fetch-coast.test.mjs` with the repository
Node version. The scalable one-builder test places at turn 400 and orders
the tree at 2000. At turn 2251 the X-only substep keeps the same registered
route and cursor. At 2295 the worker drops one loose log at (104, −20.75).
The checkpoint copy must do the same. A stale goal still loses its path.

## Delivery and construction are separate

With immediate placement and workers 50 and 53, the seventh credit arrives
at 2562 and the tenth at 3354. At 4096 the cached search at cell 3184 has
five remaining candidate blocks. Trees 257, 255, 78, 244 and 76 each gave
route result 1. All five candidates had flags 7. The query returned status
3 and no target. Tree 40 is outside that candidate set.

Order worker 55 to tree 40 at 4096. He unloads at 4392. The loose log is
still there at 6196 without another order. Reassign worker 50 to the Hut at
4502. He takes that log at 4521 and credits it at 4544. This sequence is
a simulation regression. A separate later one-builder browser placement
already reached 11 without that order. Timing and crew matter.

## Limits of the comparison

The original obstacle routine 004e9720 probes alternate headings. 004e9950
handles timed recovery. The existing browser fallback samples a supported
axis within the same collision cell and requires progress toward the next
waypoint. Extending it to a loaded direct carrier with a matching live
delivery and registered door does not establish an identical Windows path.

The original task 7 controller 00496750 checks loose wood on entry to phase
22. Its phase 17 uses the search cache. See [the fetch probe](../../scripts/check-native-building-fetch.py)
for the supplied search, route and work leaves, [the timber search probe](../../scripts/check-native-timber-search.py)
for 00493910 and [the movement probe](../../scripts/check-native-person-motion.py)
for the supplied world queries. This change leaves automatic candidate
selection, task scheduling and Balloon production alone.
