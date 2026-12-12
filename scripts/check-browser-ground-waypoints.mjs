import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {openGame,effectPixels,settleOpeningMessages} from './browser-game.mjs'
const browser=await chromium.launch({headless:true})
try {
 let page
 const errors=[]
 for(const viewport of [{width:1440,height:1000},{width:3440,height:1440}]){
  const game=await openGame(browser);page=game.page
  await page.setViewportSize(viewport)
  await settleOpeningMessages(page)
  await page.waitForFunction(()=>window.testSceneRef.current?.world===window.testStore.getWorld())
  await page.evaluate(()=>window.testScene=window.testSceneRef.current)
  await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,m=await import('/app/model.ts');cancelAnimationFrame(s.frame)
   const {retainFixtureUnits}=await import('/tests/level-start-fixture.mjs')
   // Keep the real opening past its modal notices and release all its orders
   // before attributing commands to the test's mouse clicks.
   retainFixtureUnits(w,()=>false)
   if(w.units.length||w.buildingOrders.active)throw Error('Opening actors or orders remain')
   // Exercise the fixed 799-command capacity only in these classic cases.
   const {createPersonOrderPool}=await import('/app/person-orders.ts')
   w.buildingOrders=createPersonOrderPool()
   const opening=structuredClone(w)
   window.resetWaypointWorld=world=>{
    const version=world.terrainVersion+1
    Object.assign(world,structuredClone(opening))
    world.terrainVersion=version
    world.buildings=[];world.shrines=[];world.trees=[];world.manaWorld.gameFlags=32
    world.speed=0;world.terrain.fill(3)
   }
   window.resetWaypointWorld(w)
   for(let i=0;i<6;i++)m.addUnit(w,'blue','brave',{x:-15+i*.5,z:8})
   window.feedbackCues=[];window.feedbackSound??=s.onSound.bind(s)
   s.onSound=(cue,...args)=>{window.feedbackCues.push(cue);return window.feedbackSound(cue,...args)}
   m.setSelection(w,w.units.map(u=>u.id));s.focus({x:0,z:12});s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
  })
  const click=async(point,keys=[],releaseBeforeUp=false)=>{
   const p=await page.evaluate(point=>{const s=window.testScene,p=s.screen(point),r=s.container.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2}},point)
   for(const key of keys)await page.keyboard.down(key)
   await page.mouse.move(p.x,p.y);await page.mouse.down()
   if(releaseBeforeUp)for(const key of keys)await page.keyboard.up(key)
   await page.mouse.up()
   if(!releaseBeforeUp)for(const key of keys)await page.keyboard.up(key)
  }
  await click({x:-4,z:8},['Control'])
  const flash=await page.evaluate(()=>{
   const s=window.testScene,f=s.world.effects.find(f=>f.kind==='orderMarker')
   s.animate(s.previous);cancelAnimationFrame(s.frame)
   return f&&{id:f.id,x:f.x,z:f.z,height:f.height,turns:f.turnsRemaining,sequence:s.fxMeshes.get(f.id)?.userData.sequence,cues:window.feedbackCues}
  })
  assert.ok(flash);assert.equal(flash.x,-3);assert.equal(flash.z,7)
  assert.equal(flash.turns,4);assert.equal(flash.sequence,'hit');assert.ok(flash.cues.includes(106))
  assert.ok(await effectPixels(page,[flash.id])>10,'accepted ground input must produce visible original marker pixels')
  const started=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts');const cursor=w.orderCursor
   w.speed=1;for(let i=0;i<12;i++)advanceGame(w,s.gameClock,1/12);w.speed=0
   s.animate(s.previous);cancelAnimationFrame(s.frame)
   return {cursor,active:w.buildingOrders.active,moved:w.units.every(u=>u.x>-14),ids:w.units[0].native.commands}
  })
  assert.equal(started.cursor,1);assert.equal(started.active,1);assert.ok(started.moved)
  await click({x:-4,z:20},['Control'])
  // Queue mode reads modifiers on release, unlike the selection press latch.
  await click({x:14,z:20},['Control'],true)
  const queued=await page.evaluate(()=>{const w=window.testScene.world;return {cursor:w.orderCursor,active:w.buildingOrders.active,ids:w.units[0].native.commands,selected:w.selected.length}})
  assert.equal(queued.cursor,0);assert.equal(queued.active,3);assert.equal(queued.ids[0],started.ids[0]);assert.equal(queued.selected,6)
  const result=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts'),visited=new Set()
   w.speed=1;for(let i=0;i<384;i++){advanceGame(w,s.gameClock,1/12);visited.add(w.units[0].native.commandCursor)}w.speed=0
   s.focus({x:14,z:20});s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   return {visited:[...visited],active:w.buildingOrders.active,routes:w.motionRoutes.active,
    people:w.units.map(u=>({x:u.x,z:u.z,state:u.native.state,visible:s.unitMeshes.get(u.id)?.visible,frame:s.unitMeshes.get(u.id)?.userData.frame}))}
  })
  assert.deepEqual(result.visited,[0,1,2]);assert.equal(result.active,0);assert.equal(result.routes,0)
  assert.ok(result.people.every(u=>u.x>11&&u.z>17&&u.state===19&&u.visible&&Number.isInteger(u.frame)),JSON.stringify(result))
  const attack=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,m=await import('/app/model.ts')
   window.resetWaypointWorld(w)
   const u=m.addUnit(w,'blue','brave',{x:-15,z:8}),enemy=m.addUnit(w,'red','brave',{x:0,z:20})
   m.setSelection(w,[u.id]);s.focus({x:0,z:12});s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   const r=s.renderer.domElement.getBoundingClientRect(),p=s.unitScreen(enemy.id),frame=s.unitMeshes.get(enemy.id).userData.frameHeight
   return {unit:u.id,enemy:enemy.id,click:{x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2-frame/2}}
  })
  await click({x:-6,z:8},['Control'])
  await page.keyboard.down('Control');await page.mouse.click(attack.click.x,attack.click.y);await page.keyboard.up('Control')
  await click({x:14,z:8})
  const attackResult=await page.evaluate(async({unit,enemy})=>{
   const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts'),{currentPersonOrder}=await import('/app/person-orders.ts')
   const u=w.units.find(u=>u.id===unit),target=w.units.find(u=>u.id===enemy),p=u.native,advance=()=>{w.speed=1;advanceGame(w,s.gameClock,1/12);w.speed=0}
   const models=p.commands.filter(Boolean).map(id=>w.buildingOrders.records[id].model),waiting=u.target===null
   for(let i=0;i<200&&currentPersonOrder(w.buildingOrders,p)?.model!==28;i++)advance()
   advance();const acquired=u.target===enemy,pursuitStart=u.x
   for(let i=0;i<8;i++)advance()
   const pursued=u.x!==pursuitStart
   target.hp=0;advance();const resumed=currentPersonOrder(w.buildingOrders,p)?.model===3,start=u.x
   for(let i=0;i<8;i++)advance()
   s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   const walking=u.x!==start&&s.unitMeshes.get(unit)?.visible
   for(let i=0;i<300&&w.buildingOrders.active;i++)advance()
   return {models,waiting,acquired,pursued,resumed,walking,arrived:u.x>12,active:w.buildingOrders.active}
  },attack)
  assert.deepEqual(attackResult,{models:[3,28,3],waiting:true,acquired:true,pursued:true,resumed:true,walking:true,arrived:true,active:0})
  await click({x:5,z:12},['Control']);await click({x:0,z:12},['Alt'])
  const alt=await page.evaluate(()=>{const w=window.testScene.world;return {selected:w.selected,cursor:w.orderCursor,orders:w.units[0].native.commands.filter(Boolean).length}})
  assert.deepEqual(alt,{selected:[],cursor:0,orders:2})
  // Rejected water clicks must not allocate a marker or play either acknowledgement.
  await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,m=await import('/app/model.ts')
   m.setSelection(w,w.units.map(u=>u.id));w.terrain.fill(-.35);w.terrainVersion++;w.effects=[];window.feedbackCues=[]
   s.animate(s.previous);cancelAnimationFrame(s.frame)
  })
  await click({x:5,z:12})
  assert.deepEqual(await page.evaluate(()=>({cues:window.feedbackCues,markers:window.testScene.world.effects.filter(f=>f.kind==='orderMarker').length})),{cues:[],markers:0})
  await page.evaluate(()=>{
   const s=window.testScene,w=s.world;w.terrain.fill(3);w.terrainVersion++;w.orderCursor=0
   for(const order of w.buildingOrders.records)order.references=1
   w.buildingOrders.active=799;window.feedbackCues=[];s.animate(s.previous);cancelAnimationFrame(s.frame)
  })
  await click({x:5,z:12})
  const full=await page.evaluate(()=>({cues:window.feedbackCues,markers:window.testScene.world.effects.filter(f=>f.kind==='orderMarker').length,active:window.testScene.world.buildingOrders.active}))
  assert.equal(full.markers,1);assert.equal(full.active,799);assert.ok(full.cues.includes(106))
  const seamAttack=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,m=await import('/app/model.ts'),terrain=await import('/app/native-terrain.ts')
   window.resetWaypointWorld(w)
   w.nextId=1000
   w.land.heights.fill(135);w.land.categories.fill(0);w.land.landFlags=0;terrain.queueTerrain(w.land,0,64,1,{surface(){},globe(){}});terrain.updateWalkMasks(w.land,0,64);w.landVersion=w.terrainVersion
   const u=m.addUnit(w,'blue','brave',{x:-127,z:0}),enemy=m.addUnit(w,'red','warrior',{x:127,z:0})
   m.setSelection(w,[u.id]);s.focus({x:127,z:0});s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   const r=s.renderer.domElement.getBoundingClientRect(),p=s.unitScreen(enemy.id),frame=s.unitMeshes.get(enemy.id).userData.frameHeight
   return {unit:u.id,enemy:enemy.id,click:{x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2-frame/2}}
  })
  await page.keyboard.down('Shift');await page.mouse.click(seamAttack.click.x,seamAttack.click.y);await page.keyboard.up('Shift')
  const seamIssued=await page.evaluate(({unit,enemy})=>{const w=window.testScene.world,u=w.units.find(u=>u.id===unit);return {target:u?.target,enemy,message:w.message}},seamAttack)
  assert.equal(seamIssued.target,seamAttack.enemy,JSON.stringify(seamIssued))
  const seamResult=await page.evaluate(async({unit,enemy})=>{
   const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts'),u=w.units.find(u=>u.id===unit),target=w.units.find(u=>u.id===enemy)
   const delta=(a,b)=>(((a-b+128)%256+256)%256)-128,separation=()=>Math.hypot(delta(target.x,u.x),delta(target.z,u.z)),before=separation()
   w.speed=1;advanceGame(w,s.gameClock,1/12);let fought=!!w.fights.length
   const shorter=separation()<before
   for(let i=0;i<47&&!fought;i++){advanceGame(w,s.gameClock,1/12);fought=!!w.fights.length}w.speed=0
   s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   return {shorter,fought,visible:s.unitMeshes.get(unit)?.visible}
  },seamAttack)
  assert.deepEqual(seamResult,{shorter:true,fought:true,visible:true})
  errors.push(...game.errors)
  await page.context().close()
  // Use the current scalable campaign for checkpoint round trips. The Boat
  // and Warrior are relocated test controls, independent of reward acquisition.
  const crossing=await openGame(browser,5)
  page=crossing.page
  await page.setViewportSize(viewport)
  await settleOpeningMessages(page)
  const boat=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,m=await import('/app/model.ts'),routing=await import('/app/vehicle-routing.ts')
   cancelAnimationFrame(s.frame);w.speed=0
   const v=w.vehicles[0],u=w.units.find(u=>u.team==='blue'&&u.kind==='warrior'&&!u.inside&&!u.native?.vehicle),land={flags:w.land.flags,categories:w.land.categories,cellObjects:()=>[]},shores=[]
   const {release}=await import('/app/world-tasks.ts')
   const {createLivePerson,changeLivePersonState}=await import('/app/live-people.ts')
   if(!v||!u)throw Error('Missing Mission 5 Boat or Warrior')
   release(w,u)
   v.active=true
   for(let y=0;y<256;y+=2)for(let x=0;x<256;x+=2){const p={x:(x+1)*256,y:(y+1)*256};if(routing.vehicleCanDisembark(land,v,p))shores.push(p)}
   const start=shores.find(p=>{const q=m.browserPosition(p);return Math.hypot(q.x-u.x,q.z-u.z)<10});Object.assign(v,start,{h:0,speed:-1});Object.assign(u,m.browserPosition(v),{x:m.browserPosition(v).x-1})
   u.native=createLivePerson(w,u)
   changeLivePersonState(w,u)
   m.setSelection(w,[u.id]);s.focus(m.browserPosition(v));s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   const screen=s.view.screen(s.vehicleMeshes.get(v.id).position,s.camera),r=s.container.getBoundingClientRect(),click={x:r.left+(screen.x+1)*r.width/2,y:r.top+(1-screen.y)*r.height/2}
   const target=shores.map(p=>[Math.hypot(((p.x-v.x)<<16>>16),((p.y-v.y)<<16>>16)),p]).filter(([d])=>d>3000&&d<10000).sort((a,b)=>a[0]-b[0])[0][1]
   const group=s.vehicleMeshes.get(v.id),mesh=group.children[0]
   const geometry={parts:group.children.length,model:mesh.userData.nativeModel,stage:mesh.userData.stage,
    triangles:mesh.geometry.getAttribute('position').count/3,visible:group.visible&&mesh.visible}
   s.picking.lastKey='';return {vehicle:v.id,unit:u.id,click,target:m.browserPosition(target),picked:s.pickWorldObject({clientX:click.x,clientY:click.y})?.id,geometry}
  })
  assert.equal(boat.picked,boat.vehicle,JSON.stringify(boat))
  assert.deepEqual(boat.geometry,{parts:1,model:143,stage:4,triangles:81,visible:true})
  await page.mouse.click(boat.click.x,boat.click.y)
  const boarded=await page.evaluate(async({vehicle,unit})=>{const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts');w.speed=1;for(let i=0;i<36&&!w.units.find(u=>u.id===unit).native?.vehicle;i++)advanceGame(w,s.gameClock,1/12);w.speed=0;s.animate(s.previous);cancelAnimationFrame(s.frame);await window.testStore.saveCheckpoint();if(!window.testStore.loadCheckpoint())throw Error('occupied Boat checkpoint did not load');const saved=window.testStore.getWorld();return {vehicle:saved.units.find(u=>u.id===unit).native?.vehicle,passengers:saved.vehicles.find(v=>v.id===vehicle).passengers}},boat)
  assert.deepEqual(boarded,{vehicle:boat.vehicle,passengers:[boat.unit]})
  await page.waitForFunction(()=>window.testSceneRef.current?.world===window.testStore.getWorld())
  await page.evaluate(()=>window.testScene=window.testSceneRef.current)
  const shore=await page.evaluate(async({vehicle,target})=>{
   const s=window.testScene,w=s.world,v=w.vehicles.find(v=>v.id===vehicle)
   const {vehicleCanDisembark}=await import('/app/vehicle-routing.ts')
   const {nativePosition}=await import('/app/model.ts')
   s.focus(target)
   for(let frame=0;s.cameraMotion.active&&frame<64;frame++)s.updateCameraMotion(1/24)
   s.onChange();s.renderer.render(s.scene,s.camera)
   const p=s.screen(target),r=s.container.getBoundingClientRect()
   const x=Math.floor(r.left+(p.x+1)*r.width/2),y=Math.floor(r.top+(1-p.y)*r.height/2)
   const event={clientX:x,clientY:y},picked=s.pick(event)
   const land={flags:w.land.flags,categories:w.land.categories,cellObjects:()=>[]}
   if(document.elementFromPoint(x,y)!==s.renderer.domElement||!picked||
      !vehicleCanDisembark(land,v,nativePosition(w,picked)))throw Error('Missing exposed landing shore')
   return {x,y}
  },boat)
  await page.mouse.click(shore.x,shore.y)
  // A completed water move keeps the crew aboard (91619679). Exercise
  // the separate dry-land route, as in the Mission 5 control in game.test.
  const sailed=await page.evaluate(async({vehicle,unit})=>{
   const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts')
   const v=w.vehicles.find(v=>v.id===vehicle),u=w.units.find(u=>u.id===unit),before=[v.x,v.y]
   const {currentPersonOrder}=await import('/app/person-orders.ts')
   const model=currentPersonOrder(w.buildingOrders,u.native)?.model
   w.speed=1
   for(let i=0;i<24&&v.x===before[0]&&v.y===before[1]&&u.native?.vehicle;i++)advanceGame(w,s.gameClock,1/12)
   const moved=v.x!==before[0]||v.y!==before[1],attachedWhileMoving=u.native?.vehicle===vehicle
   for(let i=0;i<240&&(v.speed!==0||currentPersonOrder(w.buildingOrders,u.native));i++)advanceGame(w,s.gameClock,1/12)
   w.speed=0
   return {model,moved,attachedWhileMoving,aboard:u.native.vehicle,speed:v.speed,passengers:v.passengers,
    finished:!currentPersonOrder(w.buildingOrders,u.native),hp:u.hp}
  },boat)
  assert.deepEqual(sailed,{model:3,moved:true,attachedWhileMoving:true,aboard:boat.vehicle,speed:0,
   passengers:[boat.unit],finished:true,hp:90})
  await click({x:-9,z:-15})
  const landed=await page.evaluate(async({vehicle,unit})=>{
   const s=window.testScene,w=s.world,{advanceGame}=await import('/app/game-clock.ts')
   const {currentPersonOrder}=await import('/app/person-orders.ts'),{supportsFollower}=await import('/app/model.ts')
   const u=w.units.find(u=>u.id===unit),model=currentPersonOrder(w.buildingOrders,u.native)?.model
   w.speed=1
   for(let i=0;i<240&&(u.native?.vehicle||u.flight||currentPersonOrder(w.buildingOrders,u.native));i++)advanceGame(w,s.gameClock,1/12)
   w.speed=0
   await window.testStore.saveCheckpoint()
   if(!window.testStore.loadCheckpoint())throw Error('landed Boat checkpoint did not load')
   const saved=window.testStore.getWorld(),v=saved.vehicles.find(v=>v.id===vehicle),follower=saved.units.find(u=>u.id===unit)
   return {model,aboard:follower.native.vehicle,passengers:v.passengers,count:v.passengerCount,savedVehicle:v.id,
    hp:follower.hp,grounded:!follower.flight&&supportsFollower(saved,follower),
    finished:!currentPersonOrder(saved.buildingOrders,follower.native)}
  },boat)
  assert.deepEqual(landed,{model:3,aboard:0,passengers:[0],count:0,savedVehicle:boat.vehicle,hp:90,grounded:true,finished:true})
  errors.push(...crossing.errors)
 }
 await page.screenshot({path:'/private/tmp/populous-ground-waypoints.png'})
 assert.deepEqual(errors,[])
 console.log('PASS: desktop/ultrawide real mouse Boat boarding/landing/checkpoint, Ctrl waypoints, queued enemy attacks, direct seam combat, target-loss handoff, release modifiers, Alt deselection, original sprites and visible feedback')
}finally{await browser.close()}
