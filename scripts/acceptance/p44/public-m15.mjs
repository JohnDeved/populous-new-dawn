import {createGameStore} from '../../../app/game-store.ts'
import {command,tick,selectUnit,cancelInteraction} from '../../../app/model.ts'
import {loadSceneFixture} from '../../../tests/support/bloodlust-scene.mjs'
await loadSceneFixture()
const {skipIntroduction}=await import('../../../app/scene-camera-runtime.ts')
const store=createGameStore();store.startMission(15)
const w=store.getWorld(),b=w.buildings.find(o=>o.id===120),u=w.units.find(o=>o.id===71)
for(let t=0;t<82;t++){tick(w,1/12);if(w.flyby.flags&1&&w.flyby.warmup>0)skipIntroduction({world:w,flybyCamera:{x:0,y:0,angle:0,zoom:0},onChange(){}})}
cancelInteraction(w);selectUnit(w,u.id);console.log('command',w.turn,command(w,{...b,id:b.id}),u.work);let prev=''
for(let t=0;t<750;t++){tick(w,1/12);const p=u.entry?.person;const s=[u.inside,u.work,p?.state,p?.substate].join(':');if(s!==prev){console.log(w.turn,s,p?.assignment,p?.animationMode,p?.timer);prev=s}}
