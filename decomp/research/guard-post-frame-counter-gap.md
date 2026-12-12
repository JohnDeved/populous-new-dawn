# Placed Guard Post: per-record frame counter

Reference port revision `4e646912182d8c8153cc40fcb7b23338baf4bb3e`; original executable identity is the SHA-256 in `decomp/exports.json`.

The original class-10/model-16 Guard Post update in state 15 (`00502eb0`) calls `004f0f60` after the optional smoke branch. The leaf increments record byte `+0x39` and resets it to zero once it reaches the live bound at `005a9f45`. That address is zero in the on-disk executable. The asset-loader path `0042af10` reads the 500-byte animation descriptor into `005a9f20`; the original data contains 9 at offset 37, the applicable wrap limit. No original executable or asset is bundled here.

A controlled Mission 1 fixture uses the actual `guardPostClick`, simulation tick, and `updateBuildingsFrame` render update. Across 13 frames (turns 72–84) a placed post has age 0–12 and visit counter 129–141, but exposes no per-post animation frame field. The Guard Post model-7 mesh's UV attribute hash and material program key stay unchanged. These observations distinguish the missing per-record frame state from the existing age and visit counters rather than treating those counters as equivalents.

This check is not a GPU or pixel comparison. The original also has global animated-texture remapping, and the per-object field's direct connection to a particular fire-face pixel was not established. The assessment does not cover the leaf's other callers.

## Which frame reaches the Guard Post flame? (#214)

The per-post byte and the material have different owners. Run
`scripts/check-native-guard-post-frame.py` with the D3D executable beside
the original data and objects directories. The probe checks executable
SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`,
the three bank-2 object inputs against the import manifest, and the 500-byte
ANIBL table against the [shared clock input](temple-tile-clock.md).

- Supply one model-7 post at the camera origin, draw 2 and its flags with
  and without the placement pick bit. The initializer at `00500a30` sets
  that bit and the [preview](guard-posts.md#7-removal-and-preview) clears it.
- Run `0044fc40` and cycle the loaded bank with `0044fbd0`. At each of the
  nine shared phases, cycle the record byte separately with `004f0f60`.
  Each local wrap leaves the shared phase unchanged.
- For each pair, `004708d0` projects the relocated original model and queues
  four visible mode-32 triangles with texture byte 93 at this camera angle.
  Isolate each triangle in a draw bucket. Execute `004673b0` to the texture
  lookup and triangle submission with opaque handles. The cache and GPU are
  intercepted. For each pick flag all 81 combinations select the shared
  tile in order 92, 93, 94, 95, 100, 101, 102, 103 and 108 regardless of
  the post byte. The check covers 648 submissions. The full model contains
  eight mode-32 faces. The camera does not expose every face.

At `4ecb5c55c663a077ba9d68cc412591f8fac7e455` Mission 1 showed a static post
while the shared value changed through all nine tiles. The browser now uses
the existing shared tile offset for model 7 and leaves the source UVs,
material clock and checkpoint format unchanged. The local byte remains
absent. No other consumer of that byte is established here.

Run `node --test tests/guard-post-frame.test.mjs` for preview, placement,
mesh reuse and removal. With `POPULOUS_URL` set to the rendered server, run
`node scripts/check-browser-guard-post-frame.mjs OUTPUT`. Enter Mission 1
via All missions, choose Guard Post under Buildings, move over land and
place it. The check controls camera and draw times, compares the live
preview and placed mesh with the current shared resource, holds the turn
and age fixed with Space, then resumes. Each comparison temporarily resets
only the post uniform to the static tile and restores the original value
before the screenshot. This tests browser pixels. Original rasterization,
all camera angles, wall-clock cadence, preview accounting, light and audio
remain outside the comparison.
