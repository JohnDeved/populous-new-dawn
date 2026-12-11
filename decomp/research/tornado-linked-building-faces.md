# Building faces carried by a Tornado

The original model-20 Tornado calls `00407860` at `0050f909` with the damaged building, its saved stage and the live Tornado. Argument six is zero. Each selected class-10/model-7 face keeps its six initializer draws, receives the parent slot at offset `+0x9f`, and starts its phase at its own slot modulo eight. The producer visits each face immediately, before allocating the next. The staged structural-damage caller instead selects the weak launch and has no parent. [Tornado instructions](tornado-appearance/tornado-process.asm.txt) · [Producer](../generated/00407860.c)

`00502660` calls `004a8220` on each linked visit. Phases 0 through 18 sample the parent's current position with one jitter draw, then increment. The child's height can rise with the spiral and retains its previous height if the sampled height drops. Phase 19 clears the link and sets the throw velocity. A deleted or class-zero parent takes one extra phase-reset draw before release. The face spins on the release visit. Its first independent displacement occurs on the next visit. The impulse and airborne branches each move the face during that visit. [Fragment tick](../generated/00502660.c) · [Carry and release](../generated/004a8220.c) · [Flight](../generated/004e7a80.c)

## Reproduce the comparison

From the repository root, use the Python environment and original data described in [native setup](../../engineering/native-setup.md). The optional trace path must be fresh. The probe checks the identity of the executable and the original object, face and point banks.

```sh
python scripts/check-native-building-debris.py /path/to/d3dpoptb.exe --linked-trace /tmp/tornado-faces.json
node --test tests/tornado-building-wood.test.mjs tests/tornado-throw-flag.test.mjs
node scripts/local-render/harness.mjs --port 4219 --mission 2 --timeout 150000 \
  --browser "$POPULOUS_BROWSER" --scenario scripts/local-render/mission2-tornado-fragments.mjs \
  --output work/orchestration/tornado-faces
```

The seven native cases run against `d3dpoptb.exe` SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. Each compares both sides of the first visit for 40 allocations, then follows the last face through removal. The live parent moves across the map seam. Controls cover a deleted parent, a class-zero parent, an ordinary unlinked collapse, both obstacle-reflection modes, a second dry impact after a bounce, and a water impact on unwalkable ground. The probe supplies the caller's arguments, parent slots, terrain and sequential allocations. It intercepts cell linkage, sound, removal and impact allocation. The browser uses its own object IDs in place of original pool slots.

The rendered scenario starts Mission 2 from the mission selector. It advances the campaign clock and issues ordinary Shaman and Brave orders to earn Tornado stock at head 56. The player-facing spell card and canvas deliver the cast at Green Hut 71. A clone continues from immediately before that click with the same clock and no cast. The scenario records the Hut, wood, face and parent IDs, sampled positions, independent flight and rendered views. The Save/Load regression uses the current game store and continues a linked face across release.

## Next original functions

- **Loose timber in a Tornado.** The model-11 scenery producer at `0050f9da–0050fa1d` writes the parent slot to `+0x91`. The consumer in `004a73d0` calls `004a8220` and then `004e6d00` on the same visit. The live Tornado scenery scan admits models 1–6. Capture an ordinary cast that visits a loose log and compare the linked scenery visit before extending the building-face implementation. The existing dry-expiry work tracks the resting timer separately. [Producer](tornado-appearance/tornado-process.asm.txt) · [Scenery consumer](../generated/004a73d0.c) · [Dry expiry PR](https://github.com/JohnDeved/populous-new-dawn/pull/1453)
- **Allocation order.** The face probe supplies successive slots. A full original building hit with occupied and exhausted slots is still needed to bind which faces allocate, their initial phases and their order among other classes. The browser uses monotonic effect IDs and an unbounded allocation adapter. [Allocation and first visit](../generated/00407860.c)
