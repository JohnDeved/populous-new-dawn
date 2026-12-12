# Startup contact with burning scenery

The [earlier audit](../../engineering/function-audit-p56.md) identifies three trees.
At `762a6c7e96bbe47044a5412b04698e4bba495c6b`, All missions left each at
four logs through turn 40, with no attached fire. The loader already walks
objects in authored order. Use the existing trees at the model 9 constructor,
before later records enter the world.

| Mission | Earlier tree slots | Class 5 model 9 slot |
| --- | --- | --- |
| 9 | 158, 164 | 173 |
| 18 | 290 | 477 |

## Original

[004a5ef0](../generated/004a5ef0.c) links the scenery via 004a67d0.
For model 9 and counter below three it calls [004a9030](../generated/004a9030.c)
in mode zero. The center and eight neighbors are 512-unit cells with 16-bit
wrap. The scenery branch tests bit 0x20 in the resource word at byte 20.
Reading the flags byte at 21 would miss it. For ordinary eligible trees,
state 5 enters 004a6210. A tree already on fire keeps its timer.

Run `python -B scripts/check-native-startup-tree-ignition.py EXE` with
the documented game directory and Unicorn environment. The script checks
SHA-256 of the executable, both level files and headers, bank zero objects,
shapes, animation and constants. It supplies the terrain heights, empty pools,
the indicated unowned records and a pending creation stack. It runs the
allocator 004ed8a0, observes the tile link before contact, and calls the
scenery dispatcher 004a6480 once per tree per visit. Reversing constructor
order leaves all three trees in state 1.

| Visits | State | Started | Timer | Wood per tree |
| --- | --- | --- | --- | --- |
| 0 | 5 | no | 76 | 400 |
| 1 | 5 | yes | 76 | 400 |
| 2 | 5 | yes | 75 | 396 |
| 32 | 5 | yes | 45 | 276 |

Only visit one calls both 004a6b20 and 004a8c60. Later visits consume
four units each. The same probe then takes each resulting fire through 76
isolated visits to 004a6480. The allocator runs for each ember and for
smoke on visit 72. The probe intercepts sound, cleanup, shadow texture
and walk mask updates. It also guards camera facing, terrain and globe
texture, redraw and route invalidation. It omits unrelated objects, child
updates, the level loader, the turn scheduler and original drawing.
No claim about building damage, contact with existing fires, later
impacts or replanting.

## Mission 18 random draws and downstream controls

[004a7170](../generated/004a7170.c) consumes two gameplay draws for the
ember position and a third on successful allocation for speed. The smoke
constructor draws once. With the no-contact turn-two seed 616660989,
the first visit ends at 1628764100 and all 229 draws end at 3453519475.
The port checks both seeds, including the complete ordinary second turn.
The original animation seed is separate.

Run `node --test tests/mission18-recurring-preacher.test.mjs`.
The historical control removes only the burn flag before the first tick.
The second control in each run removes only the pending dock lane in a
detached copy. The real dispatch still commits at 1478 and the opening
animation takes seven turns after arrival. These downstream timings
describe New Dawn. No full original Mission 18 replay was available.

| Route | Yellow dock | Preacher speed | Arrival | Sermon |
| --- | --- | --- | --- | --- |
| Ordinary | 1034 | 58 | 1830 | 1837 |
| Ordinary, lane suppressed | 1034 | 59 | 1824 | 1831 |
| No startup contact | 1044 | 64 | 1795 | 1802 |
| No contact, lane suppressed | 1044 | 60 | 1817 | 1824 |

## Player path

Run `node --test tests/startup-tree-ignition.test.mjs` to scan all stock
starts, then exercise restart and reload through a second store at turn 12.
With a local rendered server, run
`POPULOUS_URL=http://127.0.0.1:4354 node scripts/check-browser-startup-tree-ignition.mjs OUTPUT`.
The browser enters each mission via All missions, skips the introduction,
centers the camera on the first tree, saves at turn 20, continues to 40,
then loads from the menu. It freezes the clock during transitions and
advances the simulation one turn at a time. Compare all 21 samples including
wood, timer, effect identity, lifetime, texture frame and mesh size. The
screen captures show the port at turn 40. Mesh visibility does not imply
every flame is unobstructed from this camera. The Mission 18 restore
continues with simulation ticks to check the dock, speed, arrival and sermon.
