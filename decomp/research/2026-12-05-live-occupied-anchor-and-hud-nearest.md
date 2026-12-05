# Occupied rest anchors and nearest task-HUD choices

Baseline: `05598b602b520f8b13da83cef5f68c0b35022d53`. This records previously existing behavior, not a game-code update. Original identity is the archived PE SHA-256 in the function ledger. The original conclusions here use static disassembly; the executable was not run.

## 00432520: occupied containing-cell redirect

The original uses the two coordinate high bytes to locate the containing cell, gates on occupancy bit `0x0200`, and masks the recorded object reference to ten bits before calling the already assessed outside-entrance leaf `004044b0`. One identified caller, `004956f4`, reaches this entry, then uses `00495702` for centering. This assessment credits conditional selection of the containing-cell building, not the existing coordinate leaf.

The focused test exercises the actual guard-anchor and assigned-builder restart adapters. Cases distinguish occupancy on/off, high reference tags, asymmetric cell boundaries, and all four model-107 orientations including wrapped outside points. A matching building in a neighbor is not enough. The builder's goal is unchanged when its resting point redirects. Independent copies rejecting the low-ten-bit mask separately fail the specific affected guard or builder case. Native in-place ABI, all other callers, normal scheduling, placement, and rendered behavior are not established.

## 004518c0: nearest nonzero task-HUD choice

Native call `0045174b` supplies the nonzero category and the two trailing zero operands. Static comparison identifies one effective candidate sweep, cell-center snapping, category and selection gating, integer toroidal distance, and a strict minimum retaining the first qualifying tie. This is separate from task classification and the enclosing HUD calculation of preferred bands.

The test drives the ordinary single-person scene HUD command against a controlled original Mission 1 roster. Twelve cases distinguish input order under truncated ties, raw cursor versus cell center, wrapped distance, exclusive 6,144-unit nearby boundary, filter/category and existing selection. Independent verification reproduces the selected IDs and the test checks that gameplay RNG does not advance. This does not establish other parameter combinations, native list records/lifecycle, full caller semantics, natural browser interaction, or visual output.
