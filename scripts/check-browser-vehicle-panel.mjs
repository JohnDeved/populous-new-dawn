import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {bindGame,showAllMissions,settleOpeningMessages} from './browser-game.mjs'
import {waitForCheckpointReadback} from './checkpoint-readback.mjs'
import {readCommittedCheckpoint} from './local-render/checkpoint-observer.mjs'
import {vehiclePanel as nativePairedLayout} from '../app/vehicle-panel.ts'
import hud from '../app/original-hud.json' with {type:'json'}

export async function vehiclePoint(page,id){
 return page.evaluate(async id=>{
  const s=window.testSceneRef.current,{browserPosition}=await import('/app/model.ts'),v=s.world.vehicles.find(v=>v.id===id)
  s.focus(browserPosition(v));for(let i=0;s.cameraMotion.active&&i<64;i++)s.updateCameraMotion(1/24)
  s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
  const p=s.view.screen(s.vehicleMeshes.get(id).position,s.camera),r=s.container.getBoundingClientRect(),center={x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2}
  s.picking.lastKey=''
  for(let dy=-100;dy<=40;dy+=3)for(let dx=-50;dx<=50;dx+=3){const e={clientX:center.x+dx,clientY:center.y+dy};if(document.elementFromPoint(e.clientX,e.clientY)===s.renderer.domElement&&!s.pickUnit(e)&&s.pickWorldObject(e)?.id===id)return{x:e.clientX,y:e.clientY}}
  throw Error(`No exposed vehicle geometry ${id}`)
 },id)
}
const render=page=>page.evaluate(()=>{const s=window.testSceneRef.current;s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)})
const selection=page=>page.evaluate(()=>window.testSceneRef.current.world.selected)
async function escapeInteraction(page) {
  // Neutral Escape opens the Game Menu. Cancel targeting before selection.
  const targeting = () => page.evaluate(() => !!window.testSceneRef.current.world.mode)
  if (await targeting()) await page.keyboard.press('Escape')
  if ((await selection(page)).length) await page.keyboard.press('Escape')
  assert.equal(await targeting(), false)
  assert.deepEqual(await selection(page), [])
}
async function resizeViewport(page,viewport) {
 await page.setViewportSize(viewport)
 // ResizeObserver updates/clears the drawing buffer asynchronously while this
 // checker owns a frozen RAF. Wait for real dimensions before the normal draw.
 await page.waitForFunction(()=>{
  const s=window.testSceneRef.current,r=s.container.getBoundingClientRect(),dpr=s.renderer.getPixelRatio(),canvas=s.renderer.domElement
  return canvas.width===Math.floor(r.width*dpr)&&canvas.height===Math.floor(r.height*dpr)
 })
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 return page.evaluate(()=>{
  const s=window.testSceneRef.current,r=s.container.getBoundingClientRect(),dpr=s.renderer.getPixelRatio()
  return{backing:[s.renderer.domElement.width,s.renderer.domElement.height],expected:[Math.floor(r.width*dpr),Math.floor(r.height*dpr)],dpr}
 })
}
async function save(page, id, roster, airborne, retain) {
 const button=name=>page.getByRole('button',{name,exact:true})
 await button('Menu').click();await button('Save Game').click();await button('Save checkpoint').click()
 await page.getByText('Checkpoint saved in this browser.',{exact:true}).waitFor()
 let state
 const readbackDeadline=performance.now()+45000
 const committed=await waitForCheckpointReadback(async()=>{
  if(performance.now()>=readbackDeadline)throw Error('Vehicle checkpoint readback exceeded existing 45000ms timeout')
  state=await page.evaluate(async({id,roster})=>{
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('populous-new-dawn',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
   try {
    const saved=await new Promise((resolve,reject)=>{const t=db.transaction('checkpoints','readonly'),r=t.objectStore('checkpoints').get('latest');t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error??Error('Checkpoint read aborted'))})
    const v=saved?.world?.vehicles.find(v=>v.id===id)
    return {turn:saved?.world?.turn,count:v?.passengerCount,ids:v?.passengers,people:roster.map(({id})=>{
     const u=saved?.world?.units.find(u=>u.id===id)
     return u?{id,present:true,hp:u.hp,kind:u.kind,team:u.team,cargo:u.cargo,vehicle:u.native?.vehicle??0,flight:!!u.flight}:{id,present:false}
    })}
   } finally {db.close()}
  },{id,roster})
  return (airborne?state.count===0:state.count===2)&&state.people.every((u,i)=>u.present&&u.hp>0&&u.kind===roster[i].kind&&u.team===roster[i].team&&u.cargo===roster[i].cargo&&(airborne?u.flight&&!u.vehicle:u.vehicle===id))
 },{attempts:450,pause:()=>page.waitForTimeout(Math.max(0,Math.min(100,readbackDeadline-performance.now())))})
 retain(`vehicle${id}: committed ${airborne?'airborne':'occupied'} save`,{committed,state})
 assert.equal(committed,true,JSON.stringify(state))
 const readback=await readCommittedCheckpoint(page)
 assert.ok(readback?.checkpointSha256)
 await button('Back').click();await button('Continue Game').click()
 return {state,readback}
}
async function restore(page) {
 await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('button',{name:'Load Game',exact:true}).click();await page.getByRole('button',{name:'Load checkpoint',exact:true}).click();await bindGame(page)
 await page.waitForFunction(()=>window.testSceneRef.current?.world===window.testStore.getWorld())
 await page.evaluate(()=>{const s=window.testSceneRef.current;s.world.speed=0;cancelAnimationFrame(s.frame)})
 assert.deepEqual(await selection(page), [])
}
const rosterState=(page,id,roster)=>page.evaluate(async({id,roster})=>{
 const {vehicleRosterSnapshot}=await import('/scripts/browser-vehicle-fixture.mjs'),w=window.testSceneRef.current.world
 return vehicleRosterSnapshot(w,w.vehicles.find(v=>v.id===id),roster)
},{id,roster})
async function progressRoster(page,id,roster,phase) {
 return page.evaluate(async({id,roster,phase})=>{
  const {advanceVehicleRoster}=await import('/scripts/browser-vehicle-fixture.mjs'),s=window.testSceneRef.current,w=s.world
  const result=advanceVehicleRoster(w,w.vehicles.find(v=>v.id===id),roster,phase)
  s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame);return result
 },{id,roster,phase})
}
async function sourcePixels(panel,model,people,ready,output,name,hover=-1,pressed=false) {
 const layout=nativePairedLayout(model,people,ready,hover,pressed), canvas=panel.locator('canvas')
 const result=await canvas.evaluate(async(canvas,{layout,hud})=>{
  const image=await createImageBitmap(await(await fetch('/original/hud.png')).blob()),expected=document.createElement('canvas');expected.width=layout.width;expected.height=layout.height
  const c=expected.getContext('2d');c.imageSmoothingEnabled=false
  for(const draw of layout.events){
   if(draw[0]==='sprite'){const[,id,x,y,tint,faded]=draw,r=hud.rects[tint===130?`vehicle-${id}-pressed`:tint<0?id:`panel-${id}-${faded?'empty':'shadow'}`];c.globalAlpha=id===52?170/255:tint<0&&faded?85/255:1;c.drawImage(image,r.x,r.y,r.w,r.h,x,y,r.w,r.h);c.globalAlpha=1}
   else{const[k,color,[l,t,r,b]]=draw;c.fillStyle=hud.colors[color];c.globalAlpha=k==='fill'?draw[3]/255:1;c.fillRect(l,t,k==='fill'?r-l:Math.max(1,r-l),k==='fill'?b-t:Math.max(1,b-t));c.globalAlpha=1}
  }
  image.close();const actual=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,want=c.getImageData(0,0,expected.width,expected.height).data
  let mismatches=0;for(let i=0;i<actual.length;i++)if(actual[i]!==want[i])mismatches++
  return{width:canvas.width,height:canvas.height,mismatches}
 },{layout,hud})
 assert.deepEqual(result,{width:layout.width,height:layout.height,mismatches:0})
 await canvas.screenshot({path:resolve(output,name+'.png')});return result
}
export default async function vehiclePanels({browser,page,openMission,output,receipt,url}){
 await openMission(22)
 await settleOpeningMessages(page)
 const ids=await page.evaluate(()=>{const s=window.testSceneRef.current;s.world.speed=0;cancelAnimationFrame(s.frame);return s.world.vehicles.map(v=>({id:v.id,model:v.model}))})
 await escapeInteraction(page)
 const graphics=await page.evaluate(()=>{const gl=window.testSceneRef.current.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return{renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),devicePixelRatio,turn:window.testSceneRef.current.world.turn}})
 const result={graphics,method:'Authored Mission22 craft identities and shipped mesh/panel controls. Supplied Boat relocation to documented coast 6912/11520 on unchanged terrain, mixed-class crew at supported vehicleExit, and bounded direct ticks. No natural Mission22 voyage/acquisition, native execution or hardware-performance claim.',vehicles:[],layouts:[],pixels:[],checkpoints:[],diagnostics:[]}
 const retain=(phase,state)=>{result.diagnostics.push({phase,state});writeFileSync(resolve(output,'vehicle-panel-results.json'),JSON.stringify(result,null,2)+'\n');return state}
 let priorCrew=[]
 for(const model of [1,3]){
  const id=ids.find(v=>v.model===model).id,p=await vehiclePoint(page,id)
  await page.mouse.click(p.x,p.y,{button:'right'});await render(page)
  const panel=page.getByRole('group',{name:new RegExp(`^${model===1?'Boat':'Balloon'}: [0-9]+ passengers$`)})
  await panel.waitFor({state:'visible'})
  assert.equal(await panel.getByRole('button',{name:'Unload all passengers',exact:true}).isDisabled(),true)
  await page.mouse.move(900,400);await render(page)
  result.pixels.push(await sourcePixels(panel,model,[],false,output,`vehicle-${model}-empty-pixels`))
  await page.screenshot({path:resolve(output,`vehicle-${model}-empty.png`)})
  const prepared=await page.evaluate(async({id,remove})=>{
   const {prepareVehiclePanelFixture}=await import('/scripts/browser-vehicle-fixture.mjs'),s=window.testSceneRef.current,w=s.world
   s.objectPanels.dispose()
   const state=prepareVehiclePanelFixture(w,w.vehicles.find(v=>v.id===id),remove)
   s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame);return state
  },{id,remove:priorCrew})
  retain(`model${model}: staged supported crew`,prepared)
  assert.deepEqual(prepared.errors,[],JSON.stringify(prepared))
  assert.deepEqual(prepared.staged.errors,[],JSON.stringify(prepared))
  const crew=prepared.roster,roster=crew.map(u=>u.id)
  priorCrew=roster
  await page.getByRole('button',{name:'Select follower',exact:true}).click({modifiers:['Shift']})
  assert.deepEqual((await selection(page)).toSorted(),roster.toSorted())
  retain(`model${model}: before public boarding click`,await rosterState(page,id,crew))
  const boardingPoint=await vehiclePoint(page,id);await page.mouse.click(boardingPoint.x,boardingPoint.y)
  const clicked=retain(`model${model}: after public boarding click`,await rosterState(page,id,crew))
  assert.deepEqual(clicked.errors,[],JSON.stringify(clicked))
  const boarded=retain(`model${model}: bounded boarding`,await progressRoster(page,id,crew,'boarding'))
  assert.deepEqual(boarded.errors,[],JSON.stringify(boarded))
  assert.equal(boarded.count,2,JSON.stringify(boarded))
  assert.deepEqual(boarded.ids,roster)
  assert.ok(boarded.people.every(p=>p.present&&p.hp>0&&p.vehicle===id),JSON.stringify(boarded))
  await escapeInteraction(page)
  const focusPoint=await vehiclePoint(page,id);await page.mouse.click(focusPoint.x,focusPoint.y,{button:'right'});await render(page)
  await panel.waitFor({state:'visible'});assert.equal(await panel.getByRole('button',{name:'Unload all passengers',exact:true}).isEnabled(),true)
  await page.mouse.move(900,400);await render(page)
  result.pixels.push(await sourcePixels(panel,model,[{model:2,selected:false,own:true},{model:3,selected:false,own:true}],true,output,`vehicle-${model}-occupied-pixels`))
  await page.screenshot({path:resolve(output,`vehicle-${model}-occupied.png`)})
  const first=panel.getByRole('button',{name:'Toggle passenger 1; Shift selects the group',exact:true}),second=panel.getByRole('button',{name:'Toggle passenger 2; Shift selects the group',exact:true})
  await first.hover();await render(page)
  result.pixels.push(await sourcePixels(panel,model,[{model:2,selected:false,own:true},{model:3,selected:false,own:true}],true,output,`vehicle-${model}-hover-pixels`,0))
  await page.mouse.down();await render(page)
  result.pixels.push(await sourcePixels(panel,model,[{model:2,selected:false,own:true},{model:3,selected:false,own:true}],true,output,`vehicle-${model}-pressed-pixels`,0,true))
  await page.mouse.up();assert.deepEqual(await selection(page),[roster[0]])
  await second.click({modifiers:['Shift']});assert.deepEqual((await selection(page)).toSorted(),roster.toSorted())
  await first.click();assert.deepEqual(await selection(page),[])
  const camera=await page.evaluate(()=>({...window.testSceneRef.current.cameraPosition}))
  await second.click({button:'right'});await render(page)
  assert.deepEqual(await page.evaluate(()=>({...window.testSceneRef.current.cameraPosition})),camera)
  assert.equal(await page.evaluate(id=>window.testSceneRef.current.objectPanels.panels.has(id),roster[1]),true)
  assert.equal(await panel.isVisible(),true,'passenger and vehicle panels coexist')
  for(const viewport of [{width:1280,height:720},{width:1920,height:1080},{width:3440,height:1440}]){
   const dimensions=await resizeViewport(page,viewport);assert.deepEqual(dimensions.backing,dimensions.expected);await vehiclePoint(page,id);await render(page)
   const bounds=await panel.boundingBox(),geometry=await panel.evaluate(element=>{
    const s=window.testSceneRef.current,canvas=element.querySelector('canvas'),style=getComputedStyle(element),canvasStyle=getComputedStyle(canvas)
    const rect=node=>{const r=node.getBoundingClientRect();return{x:r.x,y:r.y,left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}
    return{group:rect(element),canvas:rect(canvas),intrinsic:[canvas.width,canvas.height],offset:[element.offsetWidth,element.offsetHeight],
     inline:{left:element.style.left,top:element.style.top,cssText:element.style.cssText},
     computed:{left:style.left,top:style.top,width:style.width,height:style.height,hudScale:style.getPropertyValue('--hud-scale'),transform:style.transform,transformOrigin:style.transformOrigin,canvasDisplay:canvasStyle.display},
     container:rect(s.container),renderer:rect(s.renderer.domElement),rendererBacking:[s.renderer.domElement.width,s.renderer.domElement.height],
     viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,rendererDpr:s.renderer.getPixelRatio()},
     view:{config:{...s.view.config},cameraAspect:s.camera.aspect,cameraMotionActive:s.cameraMotion.active}}
   })
   const layout={model,id,viewport,bounds,dimensions,geometry};result.layouts.push(layout);retain(`model${model}: viewport ${viewport.width}x${viewport.height}`,layout)
   assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=viewport.width&&bounds.y+bounds.height<=viewport.height,JSON.stringify(layout))
  }
  await resizeViewport(page,{width:1440,height:1000});await render(page)
  result.checkpoints.push({model,phase:'occupied',...await save(page,id,crew,false,retain)});await restore(page)
  const occupied=retain(`model${model}: restored occupied`,await rosterState(page,id,crew));assert.deepEqual(occupied.errors,[],JSON.stringify(occupied));assert.deepEqual(occupied.vehicle.ids,roster)
  assert.equal(await page.evaluate(id=>window.testSceneRef.current.world.vehicles.find(v=>v.id===id).passengerCount,id),2)
  await escapeInteraction(page);let point=await vehiclePoint(page,id);await page.mouse.click(point.x,point.y,{button:'right'});await render(page)
  await panel.waitFor({state:'visible'});await panel.screenshot({path:resolve(output,`vehicle-${model}-checkpoint.png`)})
  const unload=panel.getByRole('button',{name:'Unload all passengers',exact:true})
  await unload.click({button:'right'});assert.equal(await page.evaluate(id=>window.testSceneRef.current.world.vehicles.find(v=>v.id===id).passengerCount,id),2)
  // Supporting state changes intentionally occur after the enabled frame and before click.
  const speed=await page.evaluate(id=>{const v=window.testSceneRef.current.world.vehicles.find(v=>v.id===id),old=v.speed;v.speed=12;return old},id)
  await unload.click();assert.equal(await page.evaluate(id=>window.testSceneRef.current.world.vehicles.find(v=>v.id===id).passengerCount,id),2)
  await page.evaluate(({id,speed})=>{window.testSceneRef.current.world.vehicles.find(v=>v.id===id).speed=speed},{id,speed});await render(page)
  const cell=await page.evaluate(id=>{const w=window.testSceneRef.current.world,v=w.vehicles.find(v=>v.id===id),index=((v.y&65535)>>9)*128+((v.x&65535)>>9),flags=w.land.flags[index];w.land.flags[index]|=4;return{index,flags}},id)
  await unload.click();assert.equal(await page.evaluate(id=>window.testSceneRef.current.world.vehicles.find(v=>v.id===id).passengerCount,id),2)
  await page.evaluate(({index,flags})=>{window.testSceneRef.current.world.land.flags[index]=flags},cell);await render(page)
  await unload.click();await render(page)
  assert.equal(await page.evaluate(id=>window.testSceneRef.current.world.vehicles.find(v=>v.id===id).passengerCount,id),0)
  result.checkpoints.push({model,phase:'airborne',...await save(page,id,crew,true,retain)});await restore(page)
  const airborne=retain(`model${model}: restored airborne`,await rosterState(page,id,crew));assert.deepEqual(airborne.errors,[],JSON.stringify(airborne));assert.ok(airborne.people.every(p=>p.flight&&!p.vehicle),JSON.stringify(airborne))
  assert.equal(await page.evaluate(()=>window.testSceneRef.current.world.units.some(u=>u.flight)),true)
  const landed=retain(`model${model}: bounded landing`,await progressRoster(page,id,crew,'landing'))
  assert.deepEqual(landed.errors,[],JSON.stringify(landed))
  assert.ok(landed.turns>1,JSON.stringify(landed));assert.ok(landed.people.every(p=>p.present&&p.hp>0&&!p.flight&&!p.vehicle&&p.supported),JSON.stringify(landed))
  await escapeInteraction(page);point=await vehiclePoint(page,id);await page.mouse.click(point.x,point.y,{button:'right'});await render(page)
  await panel.waitFor({state:'visible'});assert.equal(await unload.isDisabled(),true)
  await page.evaluate(()=>{window.testSceneRef.current.world.inputMask=1});await render(page);assert.equal(await panel.isVisible(),false)
  await page.evaluate(()=>{window.testSceneRef.current.world.inputMask=0});await render(page);assert.equal(await panel.isVisible(),true)
  await page.evaluate(id=>{window.testSceneRef.current.world.vehicles.find(v=>v.id===id).active=false},id);await render(page);assert.equal(await panel.count(),0,'destroyed target panel is removed')
  await page.evaluate(()=>window.testSceneRef.current.objectPanels.dispose())
  result.vehicles.push({model,id,boarded,landed})
 }
 const dpr=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:2}),dp=await dpr.newPage()
 dp.setDefaultTimeout(45000);dp.on('pageerror',error=>receipt.errors.push(String(error)))
 await dp.goto(url,{waitUntil:'domcontentloaded'});await showAllMissions(dp)
 await dp.getByRole('button',{name:'Mission 22',exact:true}).focus();await dp.keyboard.press('Enter');await bindGame(dp)
 await dp.evaluate(()=>{window.testScene=window.testSceneRef.current})
 const skip=dp.locator('.skip-introduction');await skip.waitFor({state:'visible',timeout:45000}).catch(()=>{});if(await skip.isVisible())await skip.click()
 await dp.waitForFunction(()=>!window.testStore.getWorld().inputMask)
 await settleOpeningMessages(dp)
 const did=await dp.evaluate(()=>{const s=window.testSceneRef.current;s.world.speed=0;cancelAnimationFrame(s.frame);return s.world.vehicles.find(v=>v.model===1).id})
 await escapeInteraction(dp);const dpoint=await vehiclePoint(dp,did);await dp.mouse.click(dpoint.x,dpoint.y,{button:'right'});await render(dp)
 const dpanel=dp.getByRole('group',{name:/^Boat: 0 passengers$/});await dpanel.waitFor({state:'visible'});await dp.mouse.move(900,400);await render(dp)
 assert.equal(await dp.evaluate(()=>devicePixelRatio),2);result.pixels.push(await sourcePixels(dpanel,1,[],false,output,'vehicle-dpr2-pixels'))
 await dp.screenshot({path:resolve(output,'vehicle-dpr2.png')});await dpr.close()
 assert.deepEqual(receipt.errors,[])
 writeFileSync(resolve(output,'vehicle-panel-results.json'),JSON.stringify(result,null,2)+'\n')
 return result
}
