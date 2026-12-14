import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { bindGame, settleOpeningMessages, showAllMissions } from './browser-game.mjs'
import hud from '../app/original-hud.json' with { type: 'json' }
import tasks from '../app/original-follower-tasks.json' with { type: 'json' }
import { followerNumber } from '../app/hud-population.ts'

const columns = ['Followers', 'Braves', 'Warriors', 'Firewarriors', 'Preachers', 'Spies']
const rows = ['Currently selected', 'Idle', 'Housed', 'Busy']
const button = (page, row, column) => page.getByRole('button', { name: `${rows[row]} ${columns[column]}`, exact: true })
const selection = page => page.evaluate(() => [...window.testSceneRef.current.world.selected])

async function pausePanel(page) {
  const pause = page.getByRole('button', { name: 'Pause game', exact: true })
  if (await pause.isVisible()) await pause.click()
  await page.waitForFunction(() => window.testSceneRef.current.world.paused)
}

async function openPanel(page) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  await page.locator('.dock-tabs').getByRole('button', { name: 'followers', exact: true }).click()
  // Two new Braves appear during the opening and enter their huts. Wait for
  // both so a population change cannot be mistaken for a Guard transition.
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => Number(document.querySelector(
    '[aria-label="Housed Braves"] .follower-number'
  )?.getAttribute('aria-label')) >= 2)
  await pausePanel(page)
}

const snapshot = page => page.locator('.follower-tasks button').evaluateAll(buttons => buttons.map(button => ({
  label: button.getAttribute('aria-label'), disabled: button.disabled,
  count: Number(button.querySelector('.follower-number').getAttribute('aria-label')),
})))

// Pixel check is against original source atlas/frame pixels at the regular logical
// grid. It does not claim legacy fixed-point rounding or full Windows painter order.
async function checkPixels(page, output, row, column, pressed = false, variant = '') {
  const control = button(page, row, column), name = `task-${row}-${column}-${pressed ? 'pressed' : 'normal'}${variant ? `-${variant}` : ''}`
  if (pressed) await control.hover()
  else await page.mouse.move(900, 400)
  const bytes = await control.screenshot({ path: resolve(output, `${name}.png`) })
  const state = await control.evaluate(button => ({ disabled: button.disabled,
    glyphs: [...button.querySelectorAll('.follower-number .hud-sprite')].map(n => n.style.backgroundPosition),
    glyphX: parseInt(button.querySelector('.follower-number').style.left, 10) }))
  const result = await page.evaluate(async ({ bytes, row, column, pressed, state, hud, tasks }) => {
    const load = async source => createImageBitmap(source instanceof Blob ? source : await (await fetch(source)).blob())
    const [actual, panel, frame, atlas, font] = await Promise.all([
      load(new Blob([new Uint8Array(bytes)], { type: 'image/png' })), load('/original/follower-task-panel.png'),
      load(`/original/follower-task-${pressed ? 'pressed' : 'normal'}.png`), load('/original/follower-tasks.png'), load('/original/hud.png'),
    ])
    const reference = document.createElement('canvas'); reference.width = 15; reference.height = 34
    const ctx = reference.getContext('2d'); ctx.imageSmoothingEnabled = false
    ctx.drawImage(panel, column * 16, 6 + row * 41, 15, 34, 0, 0, 15, 34)
    ctx.globalAlpha = state.disabled ? 85 / 255 : 1; ctx.drawImage(frame, 0, 0); ctx.globalAlpha = 1
    const id = column === 0 ? 639 + row * 2 + Number(pressed) : 1084 + row,
      icon = tasks.rects[id]
    ctx.drawImage(atlas, icon.x, icon.y, icon.w, icon.h, 7 - Math.trunc(icon.w / 2), 17 - Math.trunc((icon.h + 8) / 2), icon.w, icon.h)
    let left = state.glyphX
    for (const position of state.glyphs) {
      const [x,y] = position.match(/-?\d+/g).map(Number).map(Math.abs)
      const rect = Object.entries(hud.rects).find(([id,r]) => id.startsWith('f00t') && r.x === x && r.y === y)?.[1]
      if (!rect) throw new Error(`Unknown glyph ${position}`)
      ctx.drawImage(font, rect.x, rect.y, rect.w, rect.h, left, 24, rect.w, rect.h); left += rect.w
    }
    const canvas = document.createElement('canvas'); canvas.width = actual.width; canvas.height = actual.height
    const out = canvas.getContext('2d'); out.imageSmoothingEnabled = false
    out.drawImage(actual,0,0); const got = out.getImageData(0,0,actual.width,actual.height).data
    out.clearRect(0,0,actual.width,actual.height); out.drawImage(reference,0,0,actual.width,actual.height)
    const expected = out.getImageData(0,0,actual.width,actual.height).data
    let mismatches = 0, maxError = 0
    for (let i=0;i<got.length;i++) { const error = Math.abs(got[i]-expected[i]); maxError=Math.max(maxError,error); if(error>1)mismatches++ }
    for (const image of [actual,panel,frame,atlas,font]) image.close()
    return { width: canvas.width, height: canvas.height, mismatches, maxError }
  }, { bytes: [...bytes], row, column, pressed, state, hud, tasks })
  assert.equal(result.mismatches, 0, `${name}: ${JSON.stringify(result)}`)
  return { name, ...result }
}

// Run with the reviewed sandboxed local-render harness. Mission1 is the real
// opening/UI path; later injected classes are explicitly supporting fixtures.
export default async function followerTasks({ browser, page, url, output, receipt }) {
  await openPanel(page)
  await page.mouse.move(900, 400)
  await page.locator('.native-hud').screenshot({ path: resolve(output, 'followers-mission1.png') })
  const state = await page.evaluate(() => {
    const scene = window.testSceneRef.current, gl = scene.renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info')
    return { turn: scene.world.turn, renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) }
  })
  assert.equal(await page.locator('.follower-tasks button').count(), 24)
  const opening = await snapshot(page)
  assert.deepEqual(opening.map(c => c.label), rows.flatMap(row => columns.map(column => `${row} ${column}`)))
  assert.equal(await page.locator('.tribe-classes button').count(), 6, 'persistent strip stays separate')
  assert.ok(opening[7].count > 0, 'ordinary Mission1 reaches native resting before capture')
  assert.equal(opening[8].disabled, true)
  assert.equal(await button(page, 1, 2).locator('.follower-task-icon').count(), 1)
  assert.equal(await button(page, 1, 2).locator('.follower-number .hud-sprite').count(), 0)
  const pixels = []
  for (const row of [0,1,2,3]) for (const column of [0,1,2]) pixels.push(await checkPixels(page, output, row, column))
  pixels.push(await checkPixels(page, output, 1, 0, true))
  pixels.push(await checkPixels(page, output, 1, 1, true))

  writeFileSync(resolve(output, 'opening-pixels.json'), JSON.stringify({ state, opening, pixels }, null, 2) + '\n')

  // Mission1 starts with the Shaman selected. Clear through the shipped cancel
  // control so the following assertions measure only the task-button additions.
  await page.keyboard.press('Escape')
  assert.deepEqual(await selection(page), [])
  // Actual native-backed idle followers selected by shipped controls.
  await button(page, 1, 1).click()
  assert.equal((await selection(page)).length, 1)
  await button(page, 1, 1).click({ modifiers: ['Control'] })
  assert.equal((await selection(page)).length, Math.min(6, opening[7].count))
  const selected = await selection(page)
  await button(page, 0, 1).click({ modifiers: ['Control'] })
  assert.deepEqual(await selection(page), selected, 'Selected Ctrl does not deselect five')
  await button(page, 0, 1).click()
  assert.equal((await selection(page)).length, selected.length - 1)
  await button(page, 0, 1).click({ modifiers: ['Shift'] })
  assert.deepEqual(await selection(page), [])
  await button(page, 1, 1).click({ modifiers: ['Shift','Control'] })
  assert.equal((await selection(page)).length, opening[7].count, 'Shift wins over Ctrl')
  await button(page, 0, 1).click({ modifiers: ['Shift'] })

  // Focus memory is separate by task and from the persistent class strip.
  await button(page, 1, 1).click({ button: 'right' })
  const firstFocus = await page.evaluate(() => window.testSceneRef.current.hudTaskFocus[14])
  await button(page, 1, 1).click({ button: 'right' })
  const nextFocus = await page.evaluate(() => window.testSceneRef.current.hudTaskFocus[14])
  assert.ok(firstFocus && nextFocus && firstFocus !== nextFocus)
  assert.equal(await page.evaluate(id => window.testSceneRef.current.objectPanels.panels.has(id), nextFocus), true)
  await page.getByRole('button', { name: 'Select brave', exact: true }).click({ button: 'right' })
  assert.equal(await page.evaluate(() => window.testSceneRef.current.hudTaskFocus[14]), nextFocus)
  for (const tab of ['spells','buildings','followers','spells','followers']) await page.locator('.dock-tabs').getByRole('button', { name: tab === 'buildings' ? 'buildings B' : tab, exact: true }).click()
  assert.equal(await page.locator('.follower-tasks button').count(), 24)
  assert.equal(await page.evaluate(() => window.testSceneRef.current.hudTaskFocus[14]), nextFocus)

  // Shipped tab changes cancel targeting. A supporting mode-state fixture then
  // verifies inherited camera focus cancellation without mutating orders or selection.
  await page.locator('.dock-tabs').getByRole('button', { name: 'spells', exact: true }).click()
  await page.getByRole('button', { name: /^Blast,/ }).click()
  assert.equal(await page.evaluate(() => window.testSceneRef.current.world.mode), 'blast')
  await page.locator('.dock-tabs').getByRole('button', { name: 'followers', exact: true }).click()
  assert.equal(await page.evaluate(() => window.testSceneRef.current.world.mode), null)
  await page.evaluate(() => window.testStore.change(w => { w.mode = 'blast' }))
  const beforeFocus = await page.evaluate(() => {const w=window.testSceneRef.current.world;return {selected:w.selected,orders:w.buildingOrders,rng:w.randomState}})
  await button(page, 1, 1).click({ button: 'right' })
  assert.equal(await page.evaluate(() => window.testSceneRef.current.world.mode), null)
  assert.deepEqual(await page.evaluate(() => {const w=window.testSceneRef.current.world;return {selected:w.selected,orders:w.buildingOrders,rng:w.randomState}}),beforeFocus)
  await page.evaluate(() => window.testStore.change(w => { w.mode = 'blast' }))
  await button(page, 1, 1).click()
  assert.equal(await page.evaluate(() => window.testSceneRef.current.world.mode), null)
  await button(page, 0, 1).click({ modifiers: ['Shift'] })

  // Disrupted Ctrl release cannot select through a replaced tab or cancelled press.
  const target = await button(page, 1, 1).boundingBox()
  await page.keyboard.down('Control'); await page.mouse.move(target.x+target.width/2,target.y+target.height/2); await page.mouse.down()
  await page.locator('.dock-tabs').getByRole('button', { name: 'spells', exact: true }).evaluate(button => button.click())
  await page.mouse.up(); await page.keyboard.up('Control')
  assert.deepEqual(await selection(page), [])
  assert.equal(await page.locator('.dock-tabs').getByRole('button', { name: 'spells', exact: true }).getAttribute('aria-pressed'), 'true')
  await page.locator('.dock-tabs').getByRole('button', { name: 'followers', exact: true }).click()
  await page.keyboard.down('Control'); await button(page, 1, 1).hover(); await page.mouse.down()
  await button(page, 1, 1).dispatchEvent('pointercancel')
  await page.mouse.up(); await page.keyboard.up('Control')
  assert.deepEqual(await selection(page), [])

  // G is an ordinary shipped command whose task classification is native-grounded.
  await button(page, 1, 1).click({ modifiers: ['Shift'] })
  const guardPeople = () => page.evaluate(async () => {
    const w = window.testSceneRef.current.world
    const { hudTaskPeople } = await import('/app/follower-tasks-runtime.ts')
    return hudTaskPeople(w).map(({ id, model, category }) => ({
      id, model, category, guard: w.units.find(u => u.id === id).guard,
    }))
  })
  const beforeGuard = await snapshot(page), guardIds = await selection(page), guardBefore = await guardPeople()
  assert.equal(guardIds.length, 6, 'Mission 1 has six original idle Braves')
  assert.equal(guardIds.length, beforeGuard[7].count)
  assert.ok(guardIds.every(id => guardBefore.find(p => p.id === id)?.category === 2))
  const guardOrders = () => page.evaluate(ids => {
    const w = window.testSceneRef.current.world
    const shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman').id
    const people = ids.map(id => {
      const u = w.units.find(u => u.id === id), p = u.native
      const slot = p.immediateCommand || p.commands[p.commandCursor]
      const order = w.buildingOrders.records[slot]
      return { id, slot, state: p.state, status: p.commandStatus, pending: !!p.guardInputPending,
        guard: u.guard, command: order?.model, target: order?.a, refs: order?.references }
    })
    return { turn: w.turn, shaman, people }
  }, guardIds)
  // 00443b40 queues a shared order. Only 004d42a0 and the movement
  // initializer adopt it. The legacy guard boolean stays false in both phases.
  await page.keyboard.press('g')
  const queued = await guardOrders()
  writeFileSync(resolve(output, 'guard-queued.json'), JSON.stringify(queued, null, 2))
  assert.deepEqual(await guardPeople(), guardBefore)
  assert.deepEqual(await snapshot(page), beforeGuard)
  const shared = queued.people[0].slot
  assert.ok(shared > 0)
  for (const person of queued.people) {
    assert.equal(person.slot, shared)
    assert.equal(person.command, 30)
    assert.equal(person.target, queued.shaman)
    assert.equal(person.refs, guardIds.length)
    assert.equal(person.state, 19)
    assert.equal(person.status, 0)
    assert.equal(person.pending, true)
    assert.equal(person.guard, false)
  }
  await page.locator('.native-hud').screenshot({ path: resolve(output, 'guard-queued.png') })
  await page.getByRole('button', { name: 'Resume game', exact: true }).click()
  await page.waitForFunction(turn => window.testSceneRef.current.world.turn > turn, queued.turn)
  await pausePanel(page)
  const adopted = await guardOrders(), guardAfter = await guardPeople()
  writeFileSync(resolve(output, 'guard-transition.json'), JSON.stringify({
    guardIds, before: guardBefore, queued, adopted, after: guardAfter,
  }, null, 2))
  assert.ok(adopted.turn > queued.turn)
  assert.deepEqual(adopted.people, queued.people.map(person => ({
    ...person, state: 10, status: 30, pending: false,
  })))
  assert.deepEqual(await selection(page), guardIds)
  for (const before of guardBefore) {
    const after = guardAfter.find(p => p.id === before.id)
    assert.deepEqual(after, guardIds.includes(before.id) ? { ...before, category: 4 } : before)
  }
  assert.equal((await snapshot(page))[19].count, beforeGuard[19].count + guardIds.length)
  await page.locator('.native-hud').screenshot({ path: resolve(output, 'guard-adopted.png') })
  const guarded = await snapshot(page), savedSelection = await selection(page)
  await page.getByRole('button', { name: 'Game settings', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  await menu.getByRole('button', { name: 'Save Game', exact: true }).click()
  await menu.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
  await page.waitForFunction(() => window.testStore.hasCheckpoint())
  // Verify the completed IndexedDB transaction directly before the shipped
  // load action, without relying on the notice or performing a second save.
  await page.waitForFunction(async ({ selected, shared, shaman, turn }) => {
    const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('populous-new-dawn',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
    const saved=await new Promise((resolve,reject)=>{const request=db.transaction('checkpoints','readonly').objectStore('checkpoints').get('latest');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
    db.close()
    return saved?.world?.turn === turn && JSON.stringify(saved.world.selected) === JSON.stringify(selected) && selected.every(id => {
      const unit = saved.world.units.find(u => u.id === id), p = unit.native
      const order = saved.world.buildingOrders.records[shared]
      return !unit.guard && p.state === 10 && p.commandStatus === 30 &&
        (p.immediateCommand || p.commands[p.commandCursor]) === shared &&
        order.model === 30 && order.a === shaman && order.references === selected.length
    })
  }, { selected: savedSelection, shared, shaman: queued.shaman, turn: adopted.turn })
  await menu.getByRole('button', { name: 'Back', exact: true }).click()
  await menu.getByRole('button', { name: 'Continue Game', exact: true }).click()
  await menu.waitFor({ state: 'hidden' })
  await button(page, 0, 1).click({ modifiers: ['Shift'] })
  assert.deepEqual(await selection(page), [])
  await page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await menu.getByRole('button', { name: 'Load Game', exact: true }).click()
  // Load resumes automatically. Capture the replacement synchronously before
  // its first turn, then verify the visible panel again after pausing normally.
  await page.evaluate(() => {
    const store = window.testStore, original = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const current = store.getWorld()
      if (current === original) return
      window.guardLoad = { turn: current.turn, selected: [...current.selected] }
      unsubscribe()
    })
  })
  await menu.getByRole('button', { name: 'Load checkpoint', exact: true }).click()
  await menu.waitFor({ state: 'hidden' })
  await bindGame(page)
  await page.waitForFunction(() => window.testSceneRef.current?.world === window.testStore.getWorld())
  const loaded = await page.evaluate(() => window.guardLoad)
  assert.deepEqual(loaded, {
    turn: adopted.turn, selected: savedSelection,
  })
  await pausePanel(page)
  await page.locator('.dock-tabs').getByRole('button', { name: 'followers', exact: true }).click()
  // 00443260 clears active selection on successful player Load, after the
  // exact checkpoint publication above. Guard orders must remain busy.
  const resumedSelection = await selection(page), resumed = await snapshot(page)
  assert.deepEqual(resumedSelection, [])
  assert.deepEqual(resumed, guarded.map((cell, index) =>
    index < columns.length ? { ...cell, count: 0 } : cell))
  const restored = await guardOrders()
  writeFileSync(resolve(output, 'guard-restored.json'), JSON.stringify(restored, null, 2))
  assert.ok(restored.turn >= adopted.turn)
  assert.deepEqual(restored.people, adopted.people)
  assert.equal(restored.shaman, adopted.shaman)
  await page.locator('.native-hud').screenshot({ path: resolve(output, 'guard-restored.png') })
  assert.ok(await page.evaluate(() => window.testSceneRef.current.hudTaskFocus.every(value => value === 0)), 'scene-local focus memory resets after world replacement')
  await button(page, 3, 1).click({ modifiers: ['Shift'] })
  const reselected = await selection(page)
  assert.deepEqual(reselected, savedSelection)
  assert.deepEqual(await snapshot(page), guarded)
  assert.deepEqual((await guardOrders()).people, adopted.people)
  await page.locator('.native-hud').screenshot({ path: resolve(output, 'guard-reselected.png') })

  // Keep the synthetic camera and occupancy fixtures below on a fixed frame.
  await page.evaluate(() => cancelAnimationFrame(window.testSceneRef.current.frame))

  // Supporting fixture: native class disappearance/return and housed/tower categories.
  const fixture = await page.evaluate(async () => {
    const scene=window.testSceneRef.current, world=scene.world,
      { addUnit, addBuilding } = await import('/app/model.ts'),
      { createLivePerson } = await import('/app/live-people.ts'),
      shaman=world.units.find(u=>u.team==='blue'&&u.kind==='shaman'),
      warrior=addUnit(world,'blue','warrior',{x:shaman.x+2,z:shaman.z}),
      hut=addBuilding(world,'blue','hut',{x:shaman.x+12,z:shaman.z},true),
      housed=addUnit(world,'blue','brave',{x:shaman.x+12,z:shaman.z})
    warrior.native=createLivePerson(world,warrior);warrior.native.state=19
    housed.inside=hut.id;housed.work=hut.id
    scene.onChange();return {warrior:warrior.id,housed:housed.id,hut:hut.id}
  })
  assert.equal(await button(page, 1, 2).isEnabled(), true)
  assert.equal((await snapshot(page))[8].count, 1)
  assert.equal((await snapshot(page))[14].count, 0, 'a zero task count does not disable a globally existing class')
  assert.equal(await button(page, 2, 2).isEnabled(), true)
  assert.equal((await snapshot(page))[13].count, guarded[13].count + 1)
  const beforeTower = await snapshot(page)
  await page.evaluate(({warrior,hut})=>{const s=window.testSceneRef.current;s.world.units.find(u=>u.id===warrior).hp=0;s.world.buildings.find(b=>b.id===hut).kind='tower';s.onChange()},fixture)
  assert.equal(await button(page, 1, 2).isDisabled(), true)
  assert.equal((await snapshot(page))[13].count, guarded[13].count)
  assert.equal((await snapshot(page))[19].count, beforeTower[19].count + 1)

  // Supporting nearby fixture: a non-cell-aligned raw camera crosses the strict
  // radius by one native unit. Publish through the real scene/UI update owner.
  const nearbyFixture = await page.evaluate(async () => {
    const scene=window.testSceneRef.current,world=scene.world,
      {addUnit,browserPosition}=await import('/app/model.ts'),
      {createLivePerson}=await import('/app/live-people.ts'),
      center={x:1234,y:5678}, personPoint={x:center.x+6144,y:center.y},
      unit=addUnit(world,'blue','spy',browserPosition(personPoint))
    unit.native=createLivePerson(world,unit);unit.native.state=19
    const previous={camera:{...scene.cameraPosition},flags:world.castingTribes[0].flags}
    world.castingTribes[0].flags|=128
    scene.focus(browserPosition(center));scene.onChange()
    return {id:unit.id,center,previous,units:JSON.stringify(world.units),orders:JSON.stringify(world.buildingOrders),rng:world.randomState}
  })
  await page.waitForFunction(()=>document.querySelector('[aria-label="Idle Spies"] .follower-number')?.getAttribute('aria-label')==='0')
  const cameraAfter = await page.evaluate(async center => {
    const scene=window.testSceneRef.current,{browserPosition}=await import('/app/model.ts')
    scene.focus(browserPosition({x:center.x+1,y:center.y}));scene.onChange()
    return {...scene.cameraPosition}
  },nearbyFixture.center)
  assert.deepEqual([cameraAfter.x,cameraAfter.y],[nearbyFixture.center.x+1,nearbyFixture.center.y])
  await page.waitForFunction(()=>document.querySelector('[aria-label="Idle Spies"] .follower-number')?.getAttribute('aria-label')==='1')
  pixels.push(await checkPixels(page,output,1,5,false,'nearby'))
  pixels.push(await checkPixels(page,output,1,0,false,'nearby'))
  const totalNearby = (await snapshot(page))[6].count
  assert.ok(totalNearby > 0)
  assert.deepEqual(await button(page,1,0).locator('.follower-number .hud-sprite').evaluateAll(nodes=>nodes.map(n=>n.style.backgroundPosition)),
    followerNumber(totalNearby,false,true).ids.map(id=>`-${hud.rects[id].x}px -${hud.rects[id].y}px`), 'nearby Total uses the alternate native number font too')
  await page.mouse.move(900,400);await page.keyboard.down('ArrowUp')
  const movingCamera = await page.evaluate(async id => {
    const scene=window.testSceneRef.current,{positionDistanceSquared}=await import('/app/native-math.ts')
    for(let i=0;i<8;i++)scene.updateCameraMotion(1/24)
    scene.onChange()
    return {camera:{...scene.cameraPosition},count:Number(positionDistanceSquared(scene.cameraPosition,scene.world.units.find(u=>u.id===id).native)<0x2400000)}
  },nearbyFixture.id)
  await page.keyboard.up('ArrowUp')
  assert.notDeepEqual([movingCamera.camera.x,movingCamera.camera.y],[cameraAfter.x,cameraAfter.y])
  await page.waitForFunction(count=>Number(document.querySelector('[aria-label="Idle Spies"] .follower-number')?.getAttribute('aria-label'))===count,movingCamera.count)
  const unchanged=await page.evaluate(()=>{const w=window.testSceneRef.current.world;return {units:JSON.stringify(w.units),orders:JSON.stringify(w.buildingOrders),rng:w.randomState}})
  assert.deepEqual(unchanged,{units:nearbyFixture.units,orders:nearbyFixture.orders,rng:nearbyFixture.rng})
  await page.evaluate(async ({id,previous})=>{
    const scene=window.testSceneRef.current,{browserPosition}=await import('/app/model.ts')
    scene.world.units=scene.world.units.filter(u=>u.id!==id)
    scene.world.castingTribes[0].flags=previous.flags
    scene.focus(browserPosition(previous.camera));scene.onChange()
  },nearbyFixture)
  writeFileSync(resolve(output,'nearby-camera.json'),JSON.stringify({start:nearbyFixture.center,boundary:cameraAfter,movingCamera},null,2)+'\n')

  const layouts=[]
  for (const viewport of [{width:1280,height:720},{width:1920,height:1080},{width:3440,height:1440}]) {
    await page.setViewportSize(viewport)
    for (const size of ['auto','1','2','4']) {
      await page.getByRole('button', { name: 'Game settings', exact: true }).click()
      const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
      await menu.getByRole('button', { name: 'Options', exact: true }).click()
      await menu.getByRole('button', { name: 'Browser compatibility and help', exact: true }).click()
      await menu.getByRole('combobox', { name: 'HUD size', exact: true }).selectOption(size)
      await menu.getByRole('button', { name: 'Back to Options', exact: true }).click()
      await menu.getByRole('button', { name: 'Back', exact: true }).click()
      await menu.getByRole('button', { name: 'Continue Game', exact: true }).click()
      await menu.waitFor({ state: 'hidden' })
      const rects=await page.locator('.follower-tasks button').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}))
      for(const r of rects){assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=viewport.width&&r.y+r.h<=viewport.height);assert.ok(Math.abs(r.w/r.h-15/34)<0.001)}
      assert.equal(rects.length,24);layouts.push({viewport,size,first:rects[0],last:rects.at(-1)})
    }
  }
  const dprContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }),
    dprPage = await dprContext.newPage()
  dprPage.setDefaultTimeout(45000)
  dprPage.on('pageerror', error => receipt.errors.push(String(error)))
  dprPage.on('console', message => { if(message.type()==='error')receipt.errors.push(message.text()) })
  await dprPage.goto(url, { waitUntil: 'domcontentloaded' })
  await openPanel(dprPage)
  assert.equal(await dprPage.evaluate(() => window.devicePixelRatio), 2)
  assert.equal(await dprPage.locator('.follower-tasks button').count(), 24)
  await dprPage.locator('.native-hud').screenshot({ path: resolve(output, 'followers-mission1-dpr2.png') })
  await dprContext.close()
  assert.deepEqual(receipt.errors, [])
  return { ...state, opening, guarded, guardTransition:{ids:guardIds,before:guardBefore,queued,adopted,after:guardAfter,loaded,resumedSelection,resumed,restored,reselected}, nearbyCamera:{boundary:cameraAfter,moving:movingCamera}, pixels, layouts, fixtureLimits:'Injected class/occupancy, nearby-camera and targeting-mode state fixtures check presentation/adapters only; opening/selection/focus/G/checkpoint and tab-mode cancellation use real Mission1 followers.' }
}
