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
four units each. Shadow texture and walk mask updates were intercepted.
The probe also guards terrain and globe texture, redraw and route invalidation
calls. It omits unrelated objects, subsequent fire updates, the level loader,
the turn scheduler and original drawing. No original screenshot comparison
or claim about building damage, model 10, later impacts or replanting.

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
every flame is unobstructed from this camera.
