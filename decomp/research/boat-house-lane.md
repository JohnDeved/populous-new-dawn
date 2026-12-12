# Boat House lane clearance

[Issue #1469](https://github.com/JohnDeved/populous-new-dawn/issues/1469) follows
the class 7/model 83 request. [The Mission 20 grading investigation](mission20-dock-grading.md)
ends when a Boat House finishes. This case starts there.

## Reproduce

Run from the repository root with the [native environment](../../engineering/native-setup.md)
and the supplied original executable. The probe verifies the executable, object
and shape data, animations, Mission 20 level data and balance file before using
the original routines. It writes no fixtures.

```sh
.tools/decomp/oracle/bin/python -B scripts/check-native-m20-boat-grading.py "$POPULOUS_EXE"
.tools/decomp/oracle/bin/python -B scripts/check-native-dock-lane.py "$POPULOUS_EXE"
node --experimental-strip-types --test tests/dock-lane.test.mjs
node scripts/local-render/harness.mjs --mission 20 --port 4259 --timeout 420000 \
  --scenario scripts/local-render/mission20-dock-grade.mjs --browser "$CHROMIUM" --output "$OUTPUT"
```

[Before the change](https://github.com/JohnDeved/populous-new-dawn/issues/1469#issuecomment-7639459081)
at `e0bd82029af63c8dca399ab95fd5cf17270fea76`, the rendered player route
placed the default Boat House at (-18, -38), charged Convert Wild and converted
the Wildman. After completion, heights 2301 and 2302 stayed at 1 and 2 through
211 consecutive samples. The second route rotates once and places at (-1, -25).
It needs no spell. The first failing assertion on turn 462 observed heights
1 and 135 at 901 and 773 where the original update produced 0 and 127.

## Preserve the foundation

A first clearance candidate at `12de94df1bba67f2e366545cb06669c982d9c72c`
cleared the default lane six turns after construction but removed the building
on turn 805. The same bug appeared at turn 769 in the deterministic test.
The allocation path resampled the shoreline at zero. When the clearance
notifications reached 00408080 the port lowered even the occupied vertices
to zero and the building collapsed.

[004b8220](../generated/004b8220.c) sets a dock's plan height to one.
[004b8470](../generated/004b8470.c) copies plan +0x41 to building +0x41
after initialization. The additional success arm in
`scripts/check-native-m20-boat-grading.py` supplies building 43 at height
zero and intercepts the two initializers. The original scheduler links 43
and the building reads one afterwards. This control uses an eligible shore
height of one. It leaves the separate height-two grading question open.
The browser now preserves the dock plan height on allocation. Both the
rendered observer and the simulation require an intact building throughout
the 200 turns after completion.

## Original calls and boundaries

- [004049d0](../generated/004049d0.c) checks the lane before sound 215 on
  completion. [00408080](../generated/00408080.c) checks it again during
  terrain response unless the cell chain already contains class 7/model 83.
  [004ba2c0](../generated/004ba2c0.c) also initializes state 2 after repair
  work reaches full life with collapse bit 0x100000 clear. The building
  [initializer](../generated/004030c0.c) reaches the same completion routine.
  This repair branch is traced from exports and tested with a supplied damage
  record just before the authored final delivery. The native probe starts
  downstream at completion.
  [0040b860](../generated/0040b860.c) rejects any positive height in the six
  successive three-wide rows starting at each mask-128 vertex.
- [004ed8a0](../generated/004ed8a0.c) prepends a primary object.
  [004ec6f0](../generated/004ec6f0.c) saves the next link before dispatch.
  [00509c10](../generated/00509c10.c) switches on model minus one. Case 0x52
  sets state 69, progress 0 and speed 64. Each supplied 004ed700 visit reaches
  0050a750 and 00515710. The probe runs allocation and initialization with one
  free slot, then repeats the producer with an empty free list.
- At 00515710 the owner lookup uses the building index at the effect position.
  A missing owner or state 3 requests immediate removal. The wave starts at
  the [inside point](../generated/00404420.c) moved -768 along the building
  angle. Radius is 768 plus signed word +0x6c. Each visit adds the speed at
  +0x70 to progress, then adds 96 to speed. Wrapped positions, overlap and the
  order center, right, left matter. Each eligible visit clears flag 0x04000000
  and the cliff byte, sets terrain flag 128 and runs [0044fde0](../generated/0044fde0.c)
  towards zero by eight. Three visits to one vertex can remove 24.
- The first foreign building found within three side steps of a water vertex
  suppresses individual notifications. Both sides at that distance are
  inspected. Once clear, the original queues and processes the radius-six
  region. With no neighbor it calls 0044f2f0. Otherwise it checks the outside
  category at each selected neighbor. When category flag 1 is absent it sets
  building bit 64 and damage to threshold minus 128. For a supplied model 13
  neighbor the probe observes 1872. Category zero leaves the neighbor alone.

The native probe supplies object 83, a building and terrain, the registration
and free lists, and individual processor visits. It intercepts object graphics,
completion bookkeeping, sound, landscape processing and notification leaves,
and final retirement. The two outside categories are supplied after the
intercepted refresh. The two Mission 20 height sets come from the browser.
This isolates the original effect from the original campaign's construction
timing, terrain refresh and other objects.

## Expected observations

| Case | First change | Clear |
| --- | ---: | ---: |
| Default Mission 20 site, vertices 2301 and 2302 | 6 | 6 |
| Rotated Mission 20 site, vertices 901, 773, 902, 774 and 775 | 6 | 22 |
| Center height 128, angle 0 | 6 | 11 |
| Center height 128, angles 512, 1024 and 1536 | 7 | 12 |

These are processor visits. The browser stores the start turn on the Boat
House and derives the signed progress from elapsed turns. It uses the existing
building pass and terrain notification paths. It does not simulate exhaustion
of the original global primary pool or claim exact ordering among several
simultaneously active docks. The save regression reloads through a fresh
store during the rotated sweep. No vehicle launch rate, original campaign
timing, or parity promotion is inferred from this result.

## Mission 18 and the recurring Preacher

In a fresh Mission 18, Yellow finishes Boat House 1022 on turn 1044.
Object 85 faces 1536 at (62464, 30208). The lane crosses vertex 7925
on the unfinished Hut 1020. The native probe supplies only the two measured
heights at 7673 and 7925 on this geometry. The first drops from one to zero
on visit five. The second drops from 42 to 26, 10 and zero on visits nine
through eleven. The whole web lane has other heights and clears on 1069.
The probe does not run the original AI, Hut cancellation or sermon.

[The Mission 18 regression](../../tests/mission18-recurring-preacher.test.mjs)
keeps the ordinary game and a detached control that suppresses only the initial
request at turn 1044. Both have the same random state through 1054. At 1055
the ordinary game removes the overlapping plan and their random states diverge.
The order still changes on 1478. Without clearance the Preacher draws speed 60
and arrives on 1817. With clearance it draws 64 and arrives on 1795. Both enter
the sermon seven ticks later. The ordinary route still compares every tick
through 3600 after public Save and Load. These exact timings describe the port.
