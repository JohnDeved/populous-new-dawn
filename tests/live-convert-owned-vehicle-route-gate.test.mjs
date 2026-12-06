import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld} from '../app/model.ts'
import {requestConvertTask} from '../app/computer-convert.ts'
import {stepComputerTasks} from '../app/computer-runtime.ts'
import {createLivePerson} from '../app/live-people.ts'

test('Mission 3 Convert: only active own vehicle models 1..4 spare the pre-set route flag', () => {
  const cases = [
    [null,false], ...[1,2,3,4].map(model=>[{team:'yellow',active:true,model},true]),
    [{team:'blue',active:true,model:1},false],
    [{team:'yellow',active:false,model:1},false],
    [{team:'yellow',active:true,model:5},false]
  ]
  for (const [vehicle,bypasses] of cases) {
    const w=createWorld(3)
    for (const t of w.ai.tasks) t.flags=0
    assert.equal(requestConvertTask(w.ai,4,1),true)
    const t=w.ai.tasks[0]
    Object.assign(t,{phase:2,target:0x52dc})
    const shaman=w.units.find(u=>u.team==='yellow' && u.kind==='shaman')
    const p=shaman.native ??= createLivePerson(w,shaman)
    p.flags4 |= 0x10000000
    w.vehicles.length=0
    if(vehicle) w.vehicles.push({id:32001,passengers:[],...vehicle})
    w.turn=1;w.ai.cursor=0
    stepComputerTasks(w,2)
    assert.equal(t.phase,4, JSON.stringify(vehicle))
    assert.equal(Boolean(p.flags4 & 0x10000000),bypasses, JSON.stringify(vehicle))
  }
})
