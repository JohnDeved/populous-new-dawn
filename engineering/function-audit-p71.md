# Original function audit P71

Baseline main: `e687e1e7a7f711dd0d7bb5280c8a40e96160524a`; app tree: `013f44646219ec77e48c571316060fea56bb007e`. Original PE SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`; inspected as data, not executed.

## 0041e560 — Project live class-7/model-3 effect XY for the globe stamp (Partial)

The original class-7 dispatch at `0041e081` uses model minus 2. Table `0041e328` starts with 0,1,1, mapping model 3 to `0041e104` and the call at `0041e11c`. The helper sign-extends the words at object +0x3d/+0x3f, calls `0042dae0`, and stores both projected coordinates as floats at +0x0c/+0x10.

On stock Mission 1, use the public model API to select Blue Shaman 30 at T90 with four stocked Blast casts, cast into nearby ground, and tick to T104. For the same 640×480 view (4608,55808), live trail effects 1192 and 1193 give anchors (325,238) and (325,270); the actual port drawEffects path submits atlas source 314, size 15×16 at (318,222) and (318,254). The no-cast control recorded no matching draw through T145. For effect 1192, the cell-centered input would instead draw at (313,224). An independent replay also reached model-3 trails in unmodified Mission 2 and reproduced the full-coordinate draw. A separate Mission 1 repeat at (11,25) observed trail 1190 at T98, draw (315,221) and no matching draw in a same-turn untreated control.

The Canvas receiver was instrumented; this is the live port XY-input/draw submission path only. No claim for original projection numerics, queue slot ABI, height, matrix or pixel rendering, GPU, browser screenshot or general globe parity.

## 0042c130 — Begin level setup with zero category bits in all cells (Partial)

Original `0042c130` clears the byte at `0x8a03e4 + 0x0c + 16*i` across exactly 0x4000 records. A physical reader at `0040bec7` extracts that byte's low nibble for a category-table lookup. The level setup call at `004a5116` occurs before `0042bf20`, `0042c170` and later `0042c790`; the latter reaches the original owner rebuild. The exact connection from this setup call through all native material-seeding steps was not established.

The real port Mission 1 creation allocated its category array with 16,384/16,384 zero entries. A forwarding instrument on the typed-array constructor observed the values and associated the captured allocation with the final World's category array by reference. After explicitly dirtying the first completed world's category array to 255, the second ordinary, separately created world again started with all zeros, while the first remained unchanged. After the second world's own setup, 478 cells were category 0, 15,716 category 1 and the other 190 occupied categories 2–13. Owner storage was separate; 18 cells per tribe 1 and 2. An independent rerun confirmed both zero allocations, distinct arrays and final material counts.

The equivalent is the initial zero category value at every cell in a stock level. The port allocates fresh storage; it does not reproduce an in-place native reset. Upper category-byte bits, old-world reuse, complete native material or owner seeding and local spell restoration are not assessed here.
