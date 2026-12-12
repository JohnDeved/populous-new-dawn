# Hut recruitment gating and territory retirement

Exact runtime `31277b5e195ee2025c24f5935610390b045e140a`. These are two distinct building caller scopes, not a full native-game or rendering comparison.

## 00403860: ordinary terminal territory clear

Native 00406f40 terminal collapse calls 00403860 if buildingFlags 0x40 clear. The removal caller reads tribe type at +0xc1f, 0040388b tests against 1, 00403890 supplies fallback 11, 00403896 reads +0x5be for an AI, 0040389e calls 004f6cc0(building, radius, 1). The already-assessed latter leaf owns footprint generation; only caller selection and the live cleanup on removal are new. Port app/building-runtime.ts stepBuildingGroundResponse + world-turn.ts terminal HP loop, app/territory.ts. Controls are actual M1 Huts and naturally established territory, with only the late two-turn sinking state set (not HP and not land). At T200 host; T201 no cell change, full health, present; T202 real retirement/sinking and exactly one owner's bit clears in 102 (AI 7), 71 (AI 5), or 227 cells (Blue fallback 11 with adjacent AI either 7 or 5). Living controls clear none. No evidence for full teardown, residency draining, pointer/object lifetimes, other buildings, underlying original process or natural flooding.

The checked-in six-arm test is `tests/building-retirement-territory-owner.test.mjs`.

## 004055f0 — bounded Missing, narrow scope: suppress autonomous Hut recruitment on gameFlags bit 8 and use the building-local phase

Native ordinary building-update -> state 2/model low flags 0x20 -> 004055f0, verified in 00403280 pseudocode. Original binary model 1/2/3 building table at 005a7228+76*model+0x48 gives 0x34be/0x35be/0x35be (each has bit 0x20). Exact non-Tower path first checks free space, flags and gameFlags bit 8 (00405632); disabled returns at 00405648/00405b6f. With bit clear, 0040564e tests [building+0x2e] & 15, exits off-phase. The original does not consult the world turn for that gate. GameFlags address 0089d17c is independently mapped by scripts/check-native-mana-generation.py.

Port app/world-turn.ts:1755–1781 instead uses an idle Brave's outer person updater and (w.turn & 15) === 0, selects nearest same-team live completed nonburning Hut with room. In ordinary M1 the two Blue Braves #1186/#1188 at T143 have no work/inside/path and idleTurns 19; completed Huts #36/#37 are available (progress 1, no residents or reservations). At T144 they take two-node routes to #36/#37, both are inside at T164. Repeat with ONLY #36 counter offset by +1 at T143: #36 runs at 145 off-phase, #37 stays 144, same two real routes and arrivals. Repeat with ONLY gameFlags bit 8 set atop existing 64 (72), both still route/enter; repeat with both edits, same result. No HP, actor, route, position, building assignment, input, event or clock writes except the named controls prior to ordinary tick. Ordinary functionality exists; no claim that the original can never admit these same people by other mechanisms. No evidence for a naturally authored quest setting bit 8. This is a narrow negative stock witness; prefer a markdown differential receipt to enshrining the missing veto as test behavior. The replay below preserves historical stock behavior without requiring that the gap remain.

```js
import { createWorld, tick } from './app/model.ts';
for (const [label,clock,flags] of [['ordinary',143,64],['offset',144,64],['bit8',143,72],['both',144,72]]) {
  const w=createWorld(1); while(w.turn<143) tick(w,1/12);
  const bs=[36,37].map(id=>w.buildings.find(o=>o.id===id));
  const us=[1186,1188].map(id=>w.units.find(o=>o.id===id)); bs[0].counter=clock; w.manaWorld.gameFlags=flags;
  tick(w,1/12);const start=[w.turn,bs.map(b=>b.counter),us.map(u=>[u.id,u.work,u.inside,u.path.length])]; const entry=us.map(()=>null);
  for(let i=0;i<100;i++){tick(w,1/12);us.forEach((u,j)=>{if(u.inside===bs[j].id&&entry[j]==null)entry[j]=w.turn});}
  console.log({label,start,entry});
}
```

## Follow-up for 004055f0 in #8

The Missing assessment above describes the earlier revision. On base
`47c20691b9ce2c61de80a077e9b2fd1839f970f3`, select Mission 1 through
the stock browser opener. At turn 143, delay only Hut 36's counter by one
or set only level bit 8. Both controls still yielded orders to 36 and 37 at
turn 144. The ordinary pair also recruited both Braves on that turn.

Run `python -B scripts/check-native-hut-recruitment.py path/to/d3dpoptb.exe`
with the matching objects directory. The probe checks the D3D and two data
hashes, then exercises the following boundaries.

- 00403280 checks bit 0x20 before the state-2 call (static evidence).
  The non-Tower entry compares signed inside + entering against model
  capacity, tests flags3 bit 0x40 and level bit 8, then checks the low
  four counter bits. Stop at 00405658 or return. Compare 9,216 cases
  including 0xff entering and two global turns to the browser gate.
- 0040595c with two supplied people on one cell, forcing zero, one or
  two order failures, exits the search after the first success. Eligibility
  004f25b0 and order 0043b180 are intercepted throughout.
- Running from entry with the original shapes and a single populated
  cell gives nine accepted cells in each of twelve poses. The 972
  trials, including seam cases, check the original alone. The neighborhood
  is centered one cell past the entrance.

Run `node --experimental-strip-types --test tests/hut-recruitment.test.mjs`
and `node scripts/check-browser-hut-recruitment.mjs OUTPUT` against a running
POPULOUS_URL. The browser advances real scene frames. Delaying Hut 36 now
leaves its Brave idle at 144 and recruits at 145. Hut 37 recruits at 144.
Both are inside by 167. Level bit 8 suppresses both throughout. Screenshots
use a diagnostic camera only after measurement. The simulation tests also
cover the parent bit, congestion, full entry count, checkpoint continuation and restart.

A separate experiment (binary diff SHA-256
`f2151ebec6c38c40e60168df49e23061578a0d51906f03feff38df075af5d632`)
applied the nine-cell mask and first-success rule to the idle-person pass.
It changed Mission 2 recruitment at turn 32. Hut 3 received orders from
15 only, instead of 15, 16 and 18. The attack started at 659 instead of
655 and the next empty sweep shifted from 784 to 804. Seven regression
tests failed across Missions 2, 22 and 23. The two search changes are
excluded pending reconstruction of the native candidate list, eligibility
and actor order. Reproduce the assault with tests/hut-assault-sweep.test.mjs.

The all-tribe candidate `051ad287664a30fe36e1a3b9b0978e38fe2797a7`
passed 636 of 637 focused tests. At Mission 23 turn 993, Green Hut 312
has counter 32 and Brave 35 reaches idle 17. The previous clock first
orders him at turn 1008, counter 47. With the supplied Green pose, cell,
state 19 and zero reservation, the original including 004f25b0 requests
the order at counter 32 only. It also refuses idle 16 and reservation 1.
The port supplies the idle increment and the order leaf remains intercepted.
This does not establish original list order, AI scheduling or progression.

At turn 2585 the all-tribe candidate has Red/Yellow/Green populations
15/13/15 against 13/12/16. Both start with seven per tribe. New Braves
account for every change with no removals. Substituting only the global
counter in the diagnostic reproduced the old order and birth trace exactly.
The wider tests also exposed changed raid, training, expansion and timber
routes. Keep the existing computer schedule until the task reservations
and native candidate search can be verified together. This split is a port
limitation. The original non-Tower gate does not distinguish tribes.

The port retains its idle-person pass, nearest Hut choice, radius, work
reservations, multiple orders per visit and path engine. The chosen home
must be due. An off-phase home does not send its Brave to another one. Native person-list order, all actor admission
conditions, simultaneous ties, Towers, plans, naturally triggered bit 8,
and original rendering remain unverified.
