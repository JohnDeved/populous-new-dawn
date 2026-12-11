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

## Mission 14 before the fix

At main `7bf950ba54e78c8af6c6cf24f401dde360a68f7b`, a fresh browser campaign selected six Braves and issued worship at Stone Head 47. A ground order sent Blue Shaman 258 into range. Worship awarded the first Earthquake on turn 1594 and a trusted spell-panel and canvas click spent it. The harness controlled selection, orders, clock and camera. It checked the aim on a detached copy before issuing that single live cast.

At turn 1661 the Earthquake set all four vertices of tree 43’s cell to zero. At turn 1701 the tree still occupied its original position, supplied four logs and contributed 3,613 pixels to the framebuffer. In the matched no-cast continuation it retained height 23 and four logs. Supported neighboring tree 72 retained height 1010 and four logs in the actual game. The browser receipt SHA-256 is `99ae5e2acd05de9a35aebeecf2416f33002824fd3d66da4c261053c0cb2c175a`. [Earlier Mission 3 supplied-charge audit](../../engineering/function-audit-p58.md)

## Reproduction

Run from the repository root with the documented original inputs and an installed Chromium headless shell. Each command writes to a new local directory. [Native environment setup](../../engineering/native-setup.md)

```sh
out=$(mktemp -d)
python -B scripts/check-native-submerged-tree.py "$POPULOUS_EXE" --trace "$out/native.json"
node scripts/local-render/harness.mjs --mission 14 --port 4233 --timeout 180000 \
  --scenario scripts/local-render/mission14-submerged-tree.mjs \
  --output "$out/browser" --browser "$POPULOUS_BROWSER"
```
