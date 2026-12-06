import assert from 'node:assert/strict'
import rules from '../../../app/original-rules.json' with {type:'json'}
import {createStartedWorld} from '../../../tests/level-start-fixture.mjs'
import {stepBuildingEntry,buildingAdmission} from '../../../app/live-building-entry.ts'
import {currentPersonOrder} from '../../../app/person-orders.ts'
for(const arm of [0,0x100]){
const w=createStartedWorld(10,'classic'),b=w.buildings.find(o=>o.id===61), u=w.units.find(o=>o.team==='blue'&&o.kind==='brave')
stepBuildingEntry(w,u,b)
const p=u.entry.person, adm=buildingAdmission(w,b)
assert.deepEqual([w.turn,u.id,b.id,b.progress,adm.model,p.state,p.workTarget,p.commandAux,currentPersonOrder(w.buildingOrders,p)?.model],[0,119,61,1,13,10,61,0,8]); assert.equal(adm.activity & 8,8); assert.equal(rules.buildingFlags[adm.model] & 64,64); assert.equal(w.objectCells.objects.get(u.id),p)
console.log('before',[w.turn,u.id,b.id,adm.model,p.state,p.substate,p.workTarget,p.commandAux,p.animationMode,p.assignment,p.timer,currentPersonOrder(w.buildingOrders,p)?.model,p.counter])
Object.assign(p,{substate:11,workTarget:b.id,commandAux:0,animationMode:0,assignment:arm,timer:42})
p.flags2 &= ~0x482014; p.speed=0; p.flags4 &= ~0x10000000
stepBuildingEntry(w,u,b)
assert.equal(u.entry.person,p);assert.deepEqual([p.substate,p.workTarget,p.commandAux,p.animationMode,p.assignment,p.timer,currentPersonOrder(w.buildingOrders,p)?.model,p.counter],[11,61,0,0,arm,42,8,1])
console.log('after',[u.entry===undefined,p.substate,p.workTarget,p.commandAux,p.animationMode,p.assignment,p.timer,currentPersonOrder(w.buildingOrders,p)?.model,p.counter])
}
