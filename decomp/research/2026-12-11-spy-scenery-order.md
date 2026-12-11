# Grounded Spy tree order (13)

Issue: #1441. Base: `66ae69d0b6034d89f09e92584a6d97c20474fb8f`. The unmodified app subtree is `19cf2556a8d765c3fab71ae647485ef2d0a032ca`. The following separates a stock headless replay from static evidence in `D3DPopTB.exe` (SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).

## Original, static

- The command table gives order 13 a Spy mask (32) and point payload (flag 1). The state-10 dispatcher `00432731` routes model 13 to `004327f2 → 00439a00`; building sabotage (15) is a different controller.
- On alternating visits the Spy checks arrival at the order point via `0043bb60`. It then selects a target in that cell, not a globally nearest tree: `0044fe80(5,11,…)` first picks the actor-nearest loose log (truncated wrapped distance, first link wins ties); `004a7730` otherwise requires the native cell's scenery-presence bit and takes its first class-5 resource with flag 0x10. With no candidate the order ends.
- `00439a9f` stores the selected ID. The next phase routes to the specific object, checking its continued existence. Arrival compares each separately sign-extended actor/goal coordinate with a strict difference below 112. Animation 0x65 starts on the following controller visit. Its descriptor/frame countdown ends at `00439bf9 → 004a7b60(tree,1,0)`, a fire request, not wood collection or building sabotage. The nonzero argument sets the replant-on-expiry flag; already burning timber must not restart its timer.
- The port represents the native scenery chain with its live tree/log list in reverse insertion order. It does not currently register a matching presence bit in every terrain cell. The adapter uses live, same-cell eligible scenery; it does not pretend the raw bit was reconstructed.

## Reproduction and limits

Use public selection/command at simulation turn zero in Mission 15 with scalable capacity. No state injection in the main replay. Send Blue Brave 61 to the standing Spy Hut 112. At turn 200 the available, newly trained Spy 1082 can be ordered to tree 90 (authored slot 92, scenery model 1, position −25/−27, native cell 1271).

| Action | Exact unmodified main | Candidate replay |
|---|---|---|
| Spy clicks tree 90 | Context 13, queues Move 3; 4 logs and no fire through T380 | Queues 13; reaches phase 1 T230, selects tree 90 T231, enters phase 3 T238, requests fire T262, depletes with replant T339 |
| Spy clicks same coordinates as ground | Move 3, 4 logs and no fire at T380 | Same |
| Brave clicks tree 90 | Harvest 7, 3.14 logs and new loose timber at T380 | Still harvests and sheds loose timber, not fire |

The replay's timestamps are port measurements, not timings observed in the original executable. The tests also compare pre-ignition current-format Save/Load in a fresh store over an in-memory adapter, with the original simulation. This is not a browser restart or IndexedDB result.

The supported action is deliberately **on foot**. Direct or queued transport cannot hand an occupied actor to this controller or steal a vehicle/route reference. This is a conservative port restriction, not a claim that the original universally rejects seated Spies. A separate transport comparison is needed before accepting those routes. The closing action uses animation-table selector 0x65, which resolves to imported follower sprite source 136, draw row 22. The headless replay observes this combination from T239 through T261. No comparison to native rendered pixels, native gameplay timing, browser acceptance, or function-ledger credit is claimed.
