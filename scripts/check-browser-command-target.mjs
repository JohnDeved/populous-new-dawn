import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {
  openTimberGame,
  resumeUntilTimberInterruption,
  timberBrowserOptions,
} from './browser-timber.mjs'

const browser = await chromium.launch(timberBrowserOptions(process.env.POPULOUS_BROWSER))
try {
 const { page, errors } = await openTimberGame(browser)
 for(const [width,height] of [[1440,1000],[3440,1440]]){
  await page.setViewportSize({width,height})
  await page.waitForFunction(()=>{
   const s=window.testScene,r=s.container.getBoundingClientRect()
   return Math.abs(s.camera.aspect-r.width/r.height)<1e-8
  })
  const fixture=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world
   cancelAnimationFrame(s.frame)
   const m=await import('/app/model.ts')
   w.units=[];w.buildings=[];w.trees=[];w.shrines=[];w.selected=[];s.treeSignature=''
   w.terrain.fill(3);w.terrainVersion++;w.manaWorld.gameFlags=32;w.levelFlags2=0;w.speed=0
   const follower=m.addUnit(w,'blue','brave',{x:-12,z:8})
   m.addUnit(w,'red','brave',{x:0,z:10.8})
   const enemy=m.addUnit(w,'red','brave',{x:0,z:10.8})
   const hut=m.addBuilding(w,'blue','hut',{x:0,z:8},true)
   const tree={id:w.nextId++,x:-6,z:14,model:1,logs:4};w.trees.push(tree)
   s.focus({x:0,z:8});s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   const r=s.renderer.domElement.getBoundingClientRect()
   const p=s.unitScreen(enemy.id),frame=s.unitMeshes.get(enemy.id).userData.frameHeight
   const person={x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2-frame/2}
   if(s.picking.pick({clientX:person.x,clientY:person.y})!==enemy.id)throw Error('Enemy body is not visible')
   const mesh=s.buildingMeshes.get(hut.id).children.find(c=>c.userData.nativeModel!==undefined)
   let building
   for(const face of s.picking.model(mesh,'command-test').filter(c=>c.kind==='model')){
    const x=r.left+Math.trunc(face.points.reduce((a,p)=>a+p.x,0)/3)
    const y=r.top+Math.trunc(face.points.reduce((a,p)=>a+p.y,0)/3)
    if(s.picking.pick({clientX:x,clientY:y})===hut.id){building={x,y};break}
   }
   if(!building)throw Error('Hut face is not visible')
   const treeMesh=s.decorations.children.find(g=>g.userData.point?.id===tree.id)?.children[0]
   let treePoint
   for(const face of s.picking.model(treeMesh,'command-tree-test').filter(c=>c.kind==='model')){
    const x=r.left+Math.trunc(face.points.reduce((a,p)=>a+p.x,0)/3)
    const y=r.top+Math.trunc(face.points.reduce((a,p)=>a+p.y,0)/3)
    if(s.picking.pick({clientX:x,clientY:y})===tree.id){treePoint={x,y};break}
   }
   if(!treePoint)throw Error('Tree face is not visible')
   w.selected=[follower.id]
   window.extraWorldLookups=0
   if(!window.originalWorldLookup)window.originalWorldLookup=s.pickWorldObject.bind(s)
   s.pickWorldObject=event=>{window.extraWorldLookups++;return window.originalWorldLookup(event)}
   return {follower:follower.id,enemy:enemy.id,hut:hut.id,tree:tree.id,treeSize:treeMesh.userData.nativeSize,person,building,treePoint}
  })
  const order=()=>page.evaluate(id=>{
   const u=window.testScene.world.units.find(u=>u.id===id)
   return {target:u.target,work:u.work}
  },fixture.follower)
  await page.mouse.click(fixture.person.x,fixture.person.y)
  assert.deepEqual(await order(),{target:fixture.enemy,work:null},'the clicked enemy wins over its overlapping neighbour and nearby hut')
  await page.mouse.click(fixture.building.x,fixture.building.y)
  assert.deepEqual(await order(),{target:null,work:fixture.hut},'the clicked hut wins over nearby enemies')
  await page.evaluate(()=>{
   const s=window.testScene;s.world.units.reverse();s.world.buildings.reverse()
   s.animate(s.previous);cancelAnimationFrame(s.frame);window.extraWorldLookups=0
  })
  await page.mouse.click(fixture.person.x,fixture.person.y)
  assert.deepEqual(await order(),{target:fixture.enemy,work:null},'reordering arrays does not change the clicked target')
  assert.equal(await page.evaluate(()=>window.extraWorldLookups),0,'pointer release must reuse the chosen hit instead of running another world lookup')
  const ground=await page.evaluate(async id=>{
   const s=window.testScene,w=s.world,b=w.buildings.find(b=>b.id===id)
   const {liveCommandContext}=await import('/app/live-command.ts')
   const r=s.renderer.domElement.getBoundingClientRect(),p=s.screen(b)
   const cx=r.left+(p.x+1)*r.width/2,cy=r.top+(1-p.y)*r.height/2
   let closest=Infinity,detail
   for(let dy=-120;dy<=120;dy+=3)for(let dx=-120;dx<=120;dx+=3){
    const event={clientX:cx+dx,clientY:cy+dy}
    if(s.picking.pick(event))continue
    const point=s.pick(event)
    if(point&&Math.hypot(point.x-b.x,point.z-b.z)<closest){closest=Math.hypot(point.x-b.x,point.z-b.z);detail={point,model:liveCommandContext(w,point)?.model,b:{x:b.x,z:b.z},cx,cy}}
    if(point&&Math.hypot(point.x-b.x,point.z-b.z)<3.1&&liveCommandContext(w,point)?.model===3)
     return {x:event.clientX,y:event.clientY}
   }
   throw Error('No visible ground beside the hut exercises the old proximity radius '+JSON.stringify({closest,detail}))
  },fixture.hut)
  await page.mouse.click(ground.x,ground.y)
  assert.deepEqual(await order(),{target:null,work:null},'ground beside the hut must move rather than enter it')
  assert.equal(await page.evaluate(id=>window.testScene.world.units.find(u=>u.id===id).native?.commandStatus,fixture.follower),3)
  await page.mouse.click(fixture.treePoint.x,fixture.treePoint.y)
  assert.equal(await page.evaluate(id=>window.testScene.world.units.find(u=>u.id===id).tree,fixture.follower),fixture.tree)
  await page.evaluate(id=>{
   const s=window.testScene
   window.commandTreeFollower=id;window.treeOrderSawHarvest=false;window.directDeliverySaw=null
   window.commandTargetAfterTurn??=s.gameClock.afterTurn
   s.gameClock.afterTurn=()=>{
    window.commandTargetAfterTurn()
    const u=s.world.units.find(u=>u.id===window.commandTreeFollower)
    if(u?.delivery)window.directDeliverySaw={target:u.delivery.target,cargo:u.cargo}
    if(!window.treeOrderSawHarvest&&u?.harvest){window.treeOrderSawHarvest=true;s.world.speed=0}
   }
   s.world.speed=2;s.animate(performance.now())
  },fixture.follower)
  await page.waitForFunction(()=>window.treeOrderSawHarvest)
  const combat=await page.evaluate(async({follower})=>{
   const s=window.testScene,w=s.world,u=w.units.find(u=>u.id===follower),m=await import('/app/model.ts')
   w.speed=0
   const enemy=m.addUnit(w,'red','shaman',{x:u.x+2.5,z:u.z})
   m.addUnit(w,'red','brave',{x:20,z:20})
   w.turn=((w.turn+4)&~3)-1
   return { enemy: enemy.id, remaining: u.harvest.remaining, order: u.native.immediateCommand }
  },fixture)
  assert.ok(combat.remaining > 0)
  assert.equal(combat.order, 0)
  await page.evaluate(resumeUntilTimberInterruption, fixture.follower)
  await page.waitForFunction(
    id => window.testScene.world.units.find(u => u.id === id).native?.immediateCommand,
    fixture.follower
  )
  const readTimber = () =>
    page.evaluate(({ follower, tree }) => {
      const w = window.testScene.world,
        u = w.units.find(unit => unit.id === follower),
        t = w.trees.find(point => point.id === tree)
      return {
        turn: w.turn,
        order: u.native?.immediateCommand,
        timber: { speed: w.speed, target: u.tree, harvest: u.harvest, cargo: u.cargo, logs: t.logs },
      }
    }, fixture)
  const interrupted = await readTimber()
  const retained = { speed: 0, target: fixture.tree, harvest: undefined, cargo: 0, logs: 4 }
  assert.ok(interrupted.order > 0)
  assert.deepEqual(interrupted.timber, retained)
  await page.evaluate(() => { window.testScene.world.speed = 2 })
  await page.waitForFunction(turn => window.testScene.world.turn >= turn + 4, interrupted.turn)
  const held = await readTimber()
  assert.equal(held.turn, interrupted.turn + 4)
  assert.deepEqual(held.timber, retained)
  console.log('Timber interruption', {
    width,
    height,
    order: interrupted.order,
    start: interrupted.turn,
    held: held.turn,
  })
  const plan=await page.evaluate(async id=>{
   const w=window.testScene.world,m=await import('/app/model.ts')
   w.units.find(u=>u.id===id).hp=0
   const plan=m.addBuilding(w,'blue','hut',{x:-14,z:20},false,{plan:true})
   w.speed=2
   return plan.id
  },combat.enemy)
  await page.waitForFunction(()=>window.directDeliverySaw).catch(async error=>{
   console.error(await page.evaluate(id=>{
    const s=window.testScene,u=s.world.units.find(u=>u.id===id)
    return {unit:u,speed:s.world.speed,status:s.world.status}
   },fixture.follower))
   throw error
  })
  const timber=await page.evaluate(({follower,tree,plan})=>{
   const s=window.testScene,u=s.world.units.find(u=>u.id===follower),t=s.world.trees.find(t=>t.id===tree)
   s.world.speed=0
   const mesh=s.decorations.children.find(g=>g.userData.point===t)?.children[0]
   return {cargo:u.cargo,logs:t.logs,size:mesh?.userData.nativeSize,harvested:!!window.treeOrderSawHarvest,delivery:window.directDeliverySaw,plan}
  },{...fixture,plan})
  assert.ok(timber.logs<4);assert.ok(timber.size<fixture.treeSize);assert.ok(timber.harvested)
  assert.deepEqual(timber.delivery,{target:timber.plan,cargo:1})
  await page.evaluate(()=>{window.testScene.world.speed=2})
  await page.waitForFunction(({follower,plan})=>{
   const w=window.testScene.world,u=w.units.find(u=>u.id===follower),b=w.buildings.find(b=>b.id===plan)
   return !u.delivery&&!u.cargo&&w.trees.some(t=>t.model===11&&Math.hypot(t.x-b.x,t.z-b.z)<6)
  },{follower:fixture.follower,plan})

  const queued=await page.evaluate(async()=>{
   const s=window.testScene,w=s.world,m=await import('/app/model.ts')
   w.speed=0;w.units=[];w.buildings=[];w.trees=[];w.shrines=[];w.selected=[];w.orderCursor=0;s.treeSignature=''
   const follower=m.addUnit(w,'blue','brave',{x:-12,z:8})
   const tree={id:w.nextId++,x:-8,z:8,model:1,logs:4};w.trees.push(tree);w.selected=[follower.id]
   s.focus({x:0,z:8});s.onChange();s.animate(s.previous);cancelAnimationFrame(s.frame)
   const r=s.renderer.domElement.getBoundingClientRect(),treeMesh=s.decorations.children.find(g=>g.userData.point?.id===tree.id)?.children[0]
   let treePoint
   for(const face of s.picking.model(treeMesh,'queued-tree-test').filter(c=>c.kind==='model')){
    const x=r.left+Math.trunc(face.points.reduce((a,p)=>a+p.x,0)/3),y=r.top+Math.trunc(face.points.reduce((a,p)=>a+p.y,0)/3)
    if(s.picking.pick({clientX:x,clientY:y})===tree.id){treePoint={x,y};break}
   }
   if(!treePoint)throw Error('Queued tree is not visible')
   const target={x:12,z:8},screen=s.screen(target),cx=r.left+(screen.x+1)*r.width/2,cy=r.top+(1-screen.y)*r.height/2
   let ground
   for(let radius=0;radius<=30&&!ground;radius+=3)for(let dy=-radius;dy<=radius&&!ground;dy+=3)for(let dx=-radius;dx<=radius;dx+=3){
    const event={clientX:cx+dx,clientY:cy+dy},point=s.pick(event)
    if(!s.picking.pick(event)&&point&&Math.hypot(point.x-target.x,point.z-target.z)<2)ground={x:event.clientX,y:event.clientY}
   }
   if(!ground)throw Error('Queued waypoint ground is not visible')
   return {follower:follower.id,tree:tree.id,treeSize:treeMesh.userData.nativeSize,treePoint,ground}
  })
  await page.keyboard.down('Control')
  await page.mouse.click(queued.treePoint.x,queued.treePoint.y)
  await page.keyboard.up('Control')
  assert.deepEqual(await page.evaluate(id=>{
   const w=window.testScene.world,p=w.units.find(u=>u.id===id).native
   return {cursor:w.orderCursor,models:p?.commands.filter(Boolean).map(id=>w.buildingOrders.records[id].model)??[]}
  },queued.follower),{cursor:1,models:[7]})
  await page.mouse.click(queued.ground.x,queued.ground.y)
  const records=await page.evaluate(id=>{
   const w=window.testScene.world,p=w.units.find(u=>u.id===id).native,ids=p.commands.filter(Boolean)
   return {ids,models:ids.map(id=>w.buildingOrders.records[id].model),flags:ids.map(id=>w.buildingOrders.records[id].flags)}
  },queued.follower)
  assert.deepEqual(records.models,[7,3]);assert.equal(records.flags[0],0x84)
  await page.evaluate(id=>{
   const s=window.testScene
   s.gameClock.afterTurn=()=>{
    window.commandTargetAfterTurn()
    const w=s.world,u=w.units.find(u=>u.id===id),order=u?.native&&w.buildingOrders.records[u.native.commands[u.native.commandCursor]]
    if(!window.queuedTimberAdvanced&&u?.cargo===1&&order?.model===3){window.queuedTimberAdvanced=true;w.speed=0}
   }
   window.queuedTimberAdvanced=false;s.world.speed=2;s.animate(performance.now())
  },queued.follower)
  await page.waitForFunction(()=>window.queuedTimberAdvanced)
  const advanced=await page.evaluate(({follower,tree})=>{
   const s=window.testScene,w=s.world,u=w.units.find(u=>u.id===follower),t=w.trees.find(t=>t.id===tree)
   s.animate(s.previous);cancelAnimationFrame(s.frame)
   const mesh=s.decorations.children.find(g=>g.userData.point===t)?.children[0]
   return {cargo:u.cargo,logs:t.logs,size:mesh?.userData.nativeSize,commands:u.native.commands.slice(),cursor:u.native.commandCursor,x:u.x}
  },queued)
  assert.equal(advanced.cargo,1);assert.equal(advanced.logs,3);assert.ok(advanced.size<queued.treeSize)
  assert.equal(advanced.commands[0],0);assert.equal(advanced.commands[1],records.ids[1]);assert.equal(advanced.cursor,1)
  await page.evaluate(()=>{const s=window.testScene;s.world.speed=2;s.animate(performance.now())})
  await page.waitForFunction(({id,x})=>window.testScene.world.units.find(u=>u.id===id).x>x+2,{id:queued.follower,x:advanced.x})

 }
 assert.deepEqual(errors,[])
 console.log('PASS: actual overlapping targets, direct timber delivery, and queued tree-to-waypoint continuation at desktop and ultrawide sizes')
} finally {await browser.close()}
