# Ordinary model-3 trees on submerged ground

Mission 14 places a model-3 tree in authored object slot 44 at browser coordinates (91, −67). The original constructor allocates a neutral class-5 tree with object 15, draw 2, native height 23, and 400 wood. In the native probe the allocator chose slot 639. On the browser campaign route the same authored record receives ID 43.

## Original visits

The guarded CPU probe reads the original Mission 14 level and object bank and invokes the executable’s normal allocator and scenery dispatcher. It reduces the surrounding vertex heights and runs the terrain update, then calls the native height notification. Every snapshot reads the native object, land-cell head, resource selector and available wood. The trace uses a supplied local terrain edit. Terrain and shadow texture submission, redraw, walk-mask and route callbacks are intercepted. The probe does not run the original campaign or measure original display pixels.

| Control | Observed outcome |
| --- | --- |
| Supported with and without notification | Both visits stayed in state 1 at height 23 and the selector returned 400 wood. |
| Unsupported without notification | Two visits retained state 1 and the previous height of 23. |
| Unsupported after notification | Visit 1 entered state 2 at height zero. Visits 2–32 descended by 16, reaching −496. The selector still returned the tree and all 400 wood. |
| Retirement | On visit 33, height −512 passed the threshold of ground height −500. The original cleared the live cell entry and available wood fell to zero. |
| Raised after three descent steps | The next visit at restored height 96 returned to state 1 at height 96. It retained the dirty bit for that visit and cleared it on the next. The existing tilt survived the transition. |

The five controls contain 45 visits. The original executable SHA-256 is `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. The two Mission 14 input hashes are `bf8c5dc2f80dcb30dfc4de7764c6883ba007aa410ee674a95f452c3927e4bdcc` for the DAT and `eae951d3dc6e6d2ef664a767fa01395968cec5f322ff8de53554e9548bc1ea19` for the HDR. The probe also verifies the shape bank, object bank and constants. [State admission](../generated/004a80b0.c) · [Descent and recovery](../generated/004a6fd0.c) · [Retirement](../generated/004a6e20.c)

## Visit order during Earthquake

A second CPU probe allocates a model-26 Earthquake after the tree on the authored cell. Seed 1 selects orientation 2 in the original constructor. With the countdown supplied at 61, the original allocated-object loop dispatches the Earthquake before the older tree. The Earthquake lowers all four corners and marks the tree dirty. On that same turn, the tree reads height zero with the previous supported category and clears its dirty flag. The end-of-list terrain flush removes support. The following visit enters state 2 at height zero. One visit later the tree reaches −16 with tilt 16 and roll zero. [Original scheduler](../generated/004ec6f0.c) · [Earthquake CPU probe](../../scripts/check-native-earthquake.py)

The probe executes the original allocation, notification, state processors, terrain queue, flush and wood selector. It supplies the controller countdown, omits unrelated mission objects and intercepts audio, texture, redraw, route and walk callbacks. Spark and fissure allocations return null. Two runs produced the same event trace, SHA-256 `95a4d4a60c23d832822a97852d1368d08a416e735d449ad4e47bc23a3a1ad079`. The five-control trace SHA-256 is `78a78d212abcdd052776cb358febca0c2b39c13c7bc82d10a99c337cba22cd43`.

## Mission 14 before the fix

At main `7bf950ba54e78c8af6c6cf24f401dde360a68f7b`, a fresh browser campaign selected six Braves and issued worship at Stone Head 47. A ground order sent Blue Shaman 258 into range. Worship awarded the first Earthquake on turn 1594 and a trusted spell-panel and canvas click spent it. The harness controlled selection, orders, clock and camera. It checked the aim on a detached copy before issuing that single live cast.

At turn 1661 the Earthquake set all four vertices of tree 43’s cell to zero. At turn 1701 the tree still occupied its original position, supplied four logs and contributed 3,613 pixels to the framebuffer. In the matched no-cast continuation it retained height 23 and four logs. Supported neighboring tree 72 retained height 1010 and four logs in the actual game. The browser receipt SHA-256 is `99ae5e2acd05de9a35aebeecf2416f33002824fd3d66da4c261053c0cb2c175a`. [Earlier Mission 3 supplied-charge audit](../../engineering/function-audit-p58.md)

## Mission 14 after the fix

The same worship and spell-panel route spends one earned charge on turn 1594. Tree 43 reaches height zero on turn 1661, enters state 2 on 1662 and remains available through turn 1693 at −496. On turn 1694 its world entry, shadow and scene group are gone. Live command lookup also drops its timber target on the terminal visit. The uncast twin keeps height 23 and four logs. The nearby supported tree keeps its four logs on the cast route.

The pause menu saves to a disposable IndexedDB checkpoint on turn 1666, with the tree at −64, tilt 64 and roll zero. Loading that checkpoint through the same menu reproduces all 29 recorded states through retirement. Chromium’s SwiftShader framebuffer shows the tree before casting and during descent. These observations cover the detached model-3 tree and the rendered browser route. Original display pixels, hardware performance, burning or attached trees, other scenery models and simultaneous native controller combinations remain outside this comparison.

## Reproduction

Run from the repository root with the documented original inputs and an installed Chromium headless shell. Each command writes to a new local directory. [Native environment setup](../../engineering/native-setup.md)

```sh
out=$(mktemp -d)
python -B scripts/check-native-submerged-tree.py "$POPULOUS_EXE" --trace "$out/native.json"
python -B scripts/check-native-quake-tree-order.py "$POPULOUS_EXE" --trace "$out/order.json"
PND_SUBMERGED_TREE_TRACE="$out/native.json" node --test tests/tree-submergence.test.mjs
node scripts/local-render/harness.mjs --mission 14 --port 4233 --timeout 180000 \
  --scenario scripts/local-render/mission14-submerged-tree.mjs \
  --output "$out/browser" --browser "$POPULOUS_BROWSER"
```
