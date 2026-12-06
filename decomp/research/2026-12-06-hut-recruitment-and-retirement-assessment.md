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

