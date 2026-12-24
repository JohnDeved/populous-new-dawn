# Grounded Spy tree order (13)

Issue: #1441. Base: `66ae69d0b6034d89f09e92584a6d97c20474fb8f`. The unmodified app subtree is `19cf2556a8d765c3fab71ae647485ef2d0a032ca`. The following separates a stock headless replay from static evidence in `D3DPopTB.exe` (SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).

## Original, static

- The command table gives order 13 a Spy mask (32) and point payload (flag 1). The state-10 dispatcher `00432731` routes model 13 to `004327f2 → 00439a00`; building sabotage (15) is a different controller.
- On alternating visits the Spy checks arrival at the order point via `0043bb60`. At that cell `00439a00` first calls `0044fe80(5,11,…)` for a loose log. Its body is absent from the retained exports. The adapter assumes actor-nearest by truncated wrapped distance with the first link winning ties. The fallback `004a7730` requires the native cell’s scenery-presence bit and takes its first class-5 resource with flag 0x10. With no candidate the order ends.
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

The supported action is deliberately **on foot**. Direct or queued transport cannot hand an occupied actor to this controller or steal a vehicle/route reference. This is a conservative port restriction, not a claim that the original universally rejects seated Spies. A separate transport comparison is needed before accepting those routes. The closing action uses animation-table selector 0x65, which resolves to imported follower sprite source 136, draw row 22. The headless replay observes this combination from T239 through T261. This headless replay alone does not establish browser acceptance, native rendered pixels, native timing or function coverage.

## Current browser route and address assessment

Run `scripts/local-render/mission15-spy-tree.mjs` with the local render harness
on Mission 15. Use the Spy Hut, select the newly trained Spy, rotate to view
tree 90 and issue the order through the battlefield. The scenario pauses,
saves, clears the selection and loads through the game menu. It checks the
stored checkpoint against the first world replacement before the normal
resume clears the selection. The same actor must keep the same order slot.
After recentering, follow the approach, action, ignition and one replant.

On main `606192792f3e`, that route restored Move 3. Four logs remained at
turn 488. On the repaired controller `316f0ec07b4a` the saved order was 13.
The first observed phase 2 targeted tree 90 at turn 313, the action showed
136/22 at 322, ignition followed at 345, and a single replant appeared at
422. These turns describe one browser run. The regression checks event
order and state because input timing and the trained unit ID vary.

Proposed assessment for `00439a00` is **partial**. The previously missing
on-foot branch now runs via `live-command.ts`, `person-orders.ts`,
`live-building-combat.ts` and `spy-tree-sabotage.ts`. Compare the exported
dispatcher `00432590`, action `00439a00`, cell check `004a7730` and ignition
`004a7b60` with `tests/spy-tree-sabotage.test.mjs` and the browser route
above. The call site for `0044fe80` does not establish tie breaking between
multiple candidates. The raw cell flag, transport cases, original timing
and native pixels remain unverified. This assessment applies only to
`00439a00` and leaves the shared ledger unchanged.
