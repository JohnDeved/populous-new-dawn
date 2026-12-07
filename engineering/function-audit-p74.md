# P74: Camera, land rendering and tree commands

Scope: four selected exports from the tracked original executable. The reference app is tree `013f44646219ec77e48c571316060fea56bb007e` on commit `e1838dd38517de71c7a16c6f0099cc5a48599bf5`. The original evidence is disassembly and file-backed export data, not an original runtime trace. Each port fixture was rerun independently on the same application tree.

## 0042a070 — Camera matrix seed (Partial)

The original camera builder calls the nine-dword identity writer at `0047f4e1`, before its heading and pitch rotations. The writer sets Q14 diagonal elements to 16384 and the other six to zero. On actual CPU RenderView, neutral heading/pitch gives this basis in both projection and the basis uniform and maps the probe to (422.375, 130.25). A quarter-turn changes the projected point to (343.25, 143.1875). Restoring neutral returns the exact initial result; stock pitch 1932 is a separate nonidentity control. This claims the camera identity seed only, not the other native callers, all camera math, or GPU output.

## 00439a00 — Spy command 13 against a living tree (Missing)

The original order switch at `00432590` subtracts 3; its case 10 calls `00439a00` at `004327f4`. Its target lookup accepts qualifying scenery and the later action phase invokes `004a7b60(tree, 1, 0)`. Adjacent command 15 calls a different routine.

In three otherwise matched stock port worlds, load authored M10, supply a Blue actor one map coordinate away from model-2 tree 108 at (21, -17), select it, and issue the public command. The Spy plus tree-ID arm selects enabled command 13 but queues only generic move 3, with no bound tree. The same Spy with no target ID selects ordinary command 3 and produces the same command/target history. Both trees have four logs with no burn through T180. The same-position Brave with the tree ID selects 7, retains tree 108, and reduces its wood by T46. The public action distinguishes a tree click from movement and from another unit type. Scope is this supplied-actor case, not a naturally played campaign, building sabotage, or every Spy action.

## 0046e030 — Clear stale land polygon submission (Partial)

The original ordinary land path calls the clear routine at `00467179`; `0046e13a` onward clears 3,585 polygon bucket-head entries. The port check reuses one real Painter, triangle mesh, command-slot table, and depth texture. Vary only the winding front/reverse/front. Its CPU command bucket and picking depth are (1162, approximately 0.998), then (none, 3), then exactly the initial result. The reversed triangle was considered and culled, so the middle result is not an empty scene that skipped drawing work. This supports clearing stale submission only; the bucket linked lists, native flags, counters and GPU pixels are not matched.

## 0046e700 — Render dimensions and signed screen center (Partial)

The original land dispatcher calls this setup at `005226c6` before terrain generation. The setup adds signed offsets to half of the width and height. In actual CPU RenderView, 641×513 at neutral offset gives center (320, 256). Offsets (-9, 13) give (311, 269) and shift the projected point by that exact delta without altering camera-relative coordinates. Restoring neutral reproduces the first frame's uniform and point. Scope is positive integer dimensions and signed screen offsets, not minimap behavior, global buffer management or GPU output.
