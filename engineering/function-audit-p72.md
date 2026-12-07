# Function audit P72

App tree `013f44646219ec77e48c571316060fea56bb007e`, baseline `75f3c60941d114b11c4bb394f90136649742cc66`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`. This batch assesses existing behavior only; it changes no application code.

## 00527380: successful English title asset loading (Partial)

The original menu calls this sprite-loading wrapper at `00459bee` and `00459c64` for the title-art resources. The wrapper opens the named file, runs the receiver's sprite loader and closes the file. The port loads the title from imported resources, not the original file wrapper.

An independent PSFB run-length decode of the SHA-pinned originals matched every pixel in the two shipped title atlas rectangles (28,179 and 66 RGBA positions, including 8,309 and 25 opaque positions) and all 32,634 mapped shadow bytes (17,311 opaque positions). With real PNG decode and a filesystem-backed asset loader, the unmodified `prepareFrontendAssets` set logo readiness true. With only the logo PNG withheld, it became false while font and slider readiness stayed true. At pointer (320,60), CPU `frontendBackground` output differed at 12,499 pixels, confirming the loaded title state is consumed. The original wasn't executed. No parity is inferred for wrapper handles, individual shadow-file opens in the port, failure return, layout, browser rendering, or other sprite banks.

## 004ff570: frame order and dimensions in the in-game Options slider bank (Partial)

The original `004b6cd2`–`004b6cdd` setup passes the in-game slider source to this bank constructor. It stores the source count and copies source width and height in index order from 8-byte descriptors into 0x24-byte bank entries. The port uses its importer and shipped PNG sequence rather than allocating the original records.

The exact importer rebuilt the stock Options art and metadata. Independent original PSFB decoding and shipped image decoding agreed for frames 0, 1 and 2: 308×19, 23×22, 23×22, for 6,864 RGBA positions (5,852, 502 and 502 opaque, respectively). In the filesystem-backed unmodified loader, all three in-game paths were exposed in order. With only frame 2 unavailable the in-game bank exposed no paths and was not ready; frontend slider and in-game font readiness stayed true. This checks one bank's ordered frame dimensions, not original allocation, bounding-box logic, missing-resource policy, texture/cache, UI geometry, browser, or native execution.

## 005162e0: regular-fight marker atlas quad (Partial)

The original class-10/model-8 minimap path selects HFX 59 and, when its turn bit 4 is set, centers the rectangle using half of its descriptor dimensions before calling `005162e0` at `004205e3`. The latter resolves the bank and submits a white quad when the vertex-tint flag is clear.

The stock `MinimapRenderer.draw` on a 256×256 recording canvas received one explicit fight fixture at (−8,−8), with camera center (0,0) and no unrelated objects. At turn 2295 it submitted exactly one direct 19×14 HFX 59 atlas rectangle from (93,375) to (119,115). At turn 2296, and for an encounter marker with the turn restored to 2295, it submitted none. The result is a scoped foreground draw-call witness on exact app code with test canvas objects; it does not measure rendered pixels, a natural campaign fight, the original runtime, alternative tint/queue/clipping branches, or the generic sprite ABI.

## 005200f0: fixed model-6 circle length for command-19 area arrival (Missing, narrow)

The original area-arrival owner `00438af0` calls `005200f0` for model 6 instead of the generic `0051ff60`. At clear level flag 2 the original leaf uses fixed model-6 base 11 (original byte `005a71a4`), band index from signed height / 128 clamped to 0–7, the super-band multiplier, optional adjacent-unit increment and odd-length normalization. In band 7 the imported shipped override is 150%, converted to 384 in 8.8 fixed point. With no adjacent bonus this gives length 17, then threshold 4,408 after the caller's scale and +56 margin. The optional native bonus cannot eliminate the central discrepancy.

The stock M10 simulation ran to T110, then received a controlled replacement of Firewarrior #9's guard order with an ordinary command-19 area fixture. At its actual production area check, a read-only inspector observed model 6 and radius 1,792 (length 7; threshold 1,848), supplied by the port's generic engagement policy. The fixture at packed x-offsets 6, 8 and 18 produced actual packed distances 1,423, 1,935 and 4,513. The command ended at 1,423 but remained assigned at 1,935 and 4,513. The center 1,935 is inside even the conservative native no-bonus length. This is a fixed-radius policy gap on the witnessed caller, not a missing whole order, natural AI issuance, measured original run, or a claim about all command modes, pursuit or visible range UI.

A six-arm repeat rechecked the PE hash, byte 11 and all eight original descriptor bindings (the supplied imported factors were [204,230,256,281,307,332,358,384]). Under the same Firewarrior position, height 921 and center (1280,61184), command 11 produced radius 4,352, while command 19 produced 1,792. Both admitted 1,423 and rejected 4,513 in the port. The original leaf does not take the order as an argument. At the middle distance only, this isolates the effect of using the latter command's generic range policy.
