# Saved friendly Hut entry at queue exhaustion

The tested port runtime is `31277b5e195ee2025c24f5935610390b045e140a`. This is a historical controlled parity witness, not a regression assertion that the missing behavior should remain absent.

Native 00436732 tries saved vehicle then 0043674d tries saved friendly building. 0043d104–125 decrements saved loc, computes byte displacement (((s-1)&0xfe)*2 | ((s-1)&0xfe00))*4 = 16*cellIndex, loads terrain record +8 masked 0x3ff (not first person in an object chain); 0043d132–154 resolves unit, rejects deleted/class0 and other tribe. 0043d15a–171 tests [person+0xe]&0x80 = flags2 0x800000: if clear, does not call adjacent or require same-cell residence; set vetoes only when actual adjacent == building. 0043d200–215 tests [cell+1]&2 = 0x200 then building +0x2c==2. Port registerBuildingFootprint writes same low 10 ID and bit 0x200; ensureBuildingDamage maps progress 1 to state 2. Original command 8 dword at 005a7e74 is 0xfc (Brave bit 1<<2 fits); alternate [person+0x11]&8 = flags4 bit 0x800 is clear in this fixture. 0043d29e→d2af initialize fresh order with flags 0x20, target building handle; d2a5 zeros cursor +0xa6; d2c0 attaches slot 0, and clears saved location.

Actual M2 classic T72 Green Brave 5, savedVehicle 0, uncontained; separate friendly Hut 2 (cell 9260, saved 36953), enemy Hut 72 (6608/26273), and no saved location arms. All produce idle state 17, no replacement order, pool active 4→3. Completed target shape exists, real live attach/queue removal and advance; packed saved location and current immediate order explicitly supplied; not a natural work-history replay. The port’s live resumeBuilding adapter is constant false. Runnable portable historical probe below: put at repository root and run node --experimental-transform-types --disable-warning=ExperimentalWarning savedprobe.mjs. SHA-256 83660c6e5189a2d18ad31605c44658b33785b47c5d6fd4cd5ea7ac91d4a4360a.

```js
import assert from 'node:assert/strict'
import {createStartedWorld} from './tests/level-start-fixture.mjs'
import {allocatePersonOrder, attachPersonOrder,currentPersonOrder} from './app/person-orders.ts'
import {orderEffects,stepLiveOrderQueue} from './app/live-movement.ts'
import {ensureBuildingDamage} from './app/building-damage.ts'
import rules from './app/original-rules.json' with {type:'json'}
for(const target of [2,72,0]){
 const w=createStartedWorld(2,'classic'), u=w.units.find(u=>u.id===5), p=u.native
 assert.equal(u.team,'green'); assert.equal(w.turn,72)
 assert.equal(p.model,2); assert.equal(p.savedVehicle,0); assert.equal(p.vehicle,0)
 assert.equal(p.flags2&0x800000,0); assert.equal(p.flags4&0x800,0)
 assert.equal(rules.personCommands[8].people,0xfc); assert.notEqual(rules.personCommands[8].people & (1<<p.model),0)
 assert.deepEqual(p.commands,[0,0,0,0,0,0,0,0]); assert.equal(p.immediateCommand,0)
 const c=target?Array.from(w.land.buildingIds).findIndex((id,i)=>(id&1023)===target && (w.land.flags[i]&512)):-1
 const addr=target?((c%128)*2|Math.floor(c/128)*512)+1:0
 if(target){const z=addr-1;assert.equal((((z&0xfe)*2|(z&0xfe00))*4)/16,c);assert.equal(w.land.buildingIds[c]&1023,target);assert.equal(w.land.flags[c]&0x200,0x200);assert.equal(w.buildings.filter(o=>(o.id&1023)===target).length,1)}
 const b=w.buildings.find(o=>o.id===target)
 if(b){assert.equal(b.kind,'hut');assert.equal(b.progress,1);assert.ok(b.hp>0);assert.equal(ensureBuildingDamage(b).state,2);assert.equal(b.team===u.team,target===2)}
 const id=allocatePersonOrder(w.buildingOrders)
 Object.assign(w.buildingOrders.records[id],{model:14,a:0,b:0})
 attachPersonOrder(w.buildingOrders,p,id,-1,orderEffects(w))
 p.commandStatus=14; p.orderLocation=addr; p.counter|=1
 const left=w.buildingOrders.active;assert.equal(Boolean(w.buildingOrders.scalable),false);assert.ok(w.buildingOrders.records.slice(1).some(r=>r.references===0));const state=stepLiveOrderQueue(w,u,p,{})
 assert.equal(state,rules.personModels[2].idleState)
 assert.equal(w.buildingOrders.active,left-1)
 assert.equal(currentPersonOrder(w.buildingOrders,p),undefined)
 assert.equal(p.orderLocation,addr)
 console.log({target,c,addr,left,state,after:p.orderLocation,active:w.buildingOrders.active})
}
```

