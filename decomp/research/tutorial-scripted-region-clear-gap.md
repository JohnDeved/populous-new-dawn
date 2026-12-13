# Tutorial scripted region clear (1216)

## Historical reproduction

Reference port revision `4e646912182d8c8153cc40fcb7b23338baf4bb3e`; original executable identity is the SHA-256 in `decomp/exports.json`.

Original command dispatcher `0048cc60` reaches the selected entry `00490a10` for script opcode 1216. The entry resolves three fields and calls `004f1e00`. The latter scans an inclusive square in coarse coordinates, in increments of two, saves the next cell-chain link, and dispatches removal for class-1 records at `004f1e93`. No owner check precedes that removal in the inner loop.

In Tutorial script 57, zero-based codes 717–721 are the command marker, 1216, and three argument field indexes resolving to 32, 80, 5. The corresponding inspected coordinate bounds are 22–42 and 70–90. In a fresh port Tutorial world (level 79), filtering each actor by the high native-coordinate bytes masked with 254 finds three Red Warriors (#51–53) and the Blue Preacher (#54) already in the square. Directly replaying the tracked opcode and argument words through `campaignCommand` raises `Unbound campaign command 1216` and leaves all four records unchanged. As a positive control, the same handler executes 1139 and changes Tutorial variable 24 from zero to one with draw mode 2. The port’s selected Tutorial slices omit the 1216 sequence. The ordinary Tutorial tests still pass.

This establishes the missing command behavior in the supported live handler. It does not show a naturally reached late Tutorial lesson, native execution of that entire lesson, a browser-visible before/after, or a gap in generic person removal.

## Current lesson

The population now comes from [marker 70](tutorial-sections.md#preacher-lesson)
rather than startup. Run the linked training probe with the same verified
inputs. [Bounded trial and fingerprints](https://github.com/JohnDeved/populous-new-dawn/issues/8#issuecomment-7666527172).

- Run 0048cc60 at word 717. Cursor 722 follows. The scan reads 121 heads,
  from (22,70) to (42,90) in row order, step two. All four boundary corners
  and all tribes qualify. The adjacent four outside controls do not. In
  one mixed chain a building and an effect survive while all four people
  reach 004d4b50. Clearing the current next link inside the interceptor
  preserves the remaining visits. Supplying the four authored positions
  instead yields requests for slots 109, 106, 107, 108 in that order.
- In the bounded VM, take away the Blue Preacher after instruction 47
  with three Red Warriors remaining. Turn 2335 requests 1216(32,80,5),
  message 121, 1187 and 1180. Supply zero Warriors, then marker 70 follows
  at 2351. Supply the four people again. At 2367 the VM requests message
  47, 1187, 1180 and 1111(32,80,2016). The opposite survivor case requests
  marker 5 and message 48. Both present and both absent hold.

The native probe stops at person removal. The port uses its immediate
removal path for linked people in the authored square. The store regression
loads just before the clear, after the clear, after the repeat release and
after the new camera request. It checks disappearance of old handles,
fresh people and another playable order. This does not establish all native
004d4b50 effects, general script regions, combat timing or later lessons.
