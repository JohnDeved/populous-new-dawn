# Tutorial scripted region clear (1216)

Reference port revision `4e646912182d8c8153cc40fcb7b23338baf4bb3e`; original executable identity is the SHA-256 in `decomp/exports.json`.

Original command dispatcher `0048cc60` reaches the selected entry `00490a10` for script opcode 1216. The entry resolves three fields and calls `004f1e00`. The latter scans an inclusive square in coarse coordinates, in increments of two, saves the next cell-chain link, and dispatches removal for class-1 records at `004f1e93`. No owner check precedes that removal in the inner loop.

In Tutorial script 57, zero-based codes 717–721 are the command marker, 1216, and three argument field indexes resolving to 32, 80, 5. The corresponding inspected coordinate bounds are 22–42 and 70–90. In a fresh port Tutorial world (level 79), filtering each actor by the high native-coordinate bytes masked with 254 finds three Red Warriors (#51–53) and the Blue Preacher (#54) already in the square. Directly replaying the tracked opcode and argument words through `campaignCommand` raises `Unbound campaign command 1216` and leaves all four records unchanged. As a positive control, the same handler executes 1139 and changes Tutorial variable 24 from zero to one with draw mode 2. The port’s selected Tutorial slices omit the 1216 sequence. The ordinary Tutorial tests still pass.

This establishes the missing command behavior in the supported live handler. It does not show a naturally reached late Tutorial lesson, native execution of that entire lesson, a browser-visible before/after, or a gap in generic person removal.
