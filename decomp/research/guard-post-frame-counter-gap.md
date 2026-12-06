# Placed Guard Post: per-record frame counter

Reference port revision `4e646912182d8c8153cc40fcb7b23338baf4bb3e`; original executable identity is the SHA-256 in `decomp/exports.json`.

The original class-10/model-16 Guard Post update in state 15 (`00502eb0`) calls `004f0f60` after the optional smoke branch. The leaf increments record byte `+0x39` and resets it to zero once it reaches the live bound at `005a9f45`. That address is zero in the on-disk executable. The asset-loader path `0042af10` reads the 500-byte animation descriptor into `005a9f20`; the original data contains 9 at offset 37, the applicable wrap limit. No original executable or asset is bundled here.

A controlled Mission 1 fixture uses the actual `guardPostClick`, simulation tick, and `updateBuildingsFrame` render update. Across 13 frames (turns 72–84) a placed post has age 0–12 and visit counter 129–141, but exposes no per-post animation frame field. The Guard Post model-7 mesh's UV attribute hash and material program key stay unchanged. These observations distinguish the missing per-record frame state from the existing age and visit counters rather than treating those counters as equivalents.

This check is not a GPU or pixel comparison. The original also has global animated-texture remapping, and the per-object field's direct connection to a particular fire-face pixel was not established. The assessment does not cover the leaf's other callers.
