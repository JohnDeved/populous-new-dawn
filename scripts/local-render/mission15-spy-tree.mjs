import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearSelectionWithEscape, bindGame } from '../browser-game.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { checkpointObservation, readCommittedCheckpoint } from './checkpoint-observer.mjs'

// Snapshot the first replacement synchronously, before the game resumes.
async function checkpoint(page, report, save, pauseWithSpace) {
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const choose = name => menu.getByRole('button', { name, exact: true }).click()
  const open = () => page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await open()
  await choose('Save Game')
  await choose('Save checkpoint')
  assert.ok(
    await waitForCheckpointReadback(async () => {
      report.saved = await readCommittedCheckpoint(page)
      return report.saved?.level === 15 && report.saved.turn === report.ordered.turn
    })
  )
  save()
  await choose('Back')
  await choose('Continue Game')
  await clearSelectionWithEscape(page)
  await open()
  await choose('Load Game')
  await page.evaluate(version => {
    const store = window.testStore,
      previous = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const world = store.getWorld()
      if (world === previous) return
      unsubscribe()
      window.spyLoad = { version, world: structuredClone(world) }
      window.spyLoadedWorld = world
    })
  }, report.saved.version)
  // Watch the first connected replacement before the click. On slow renderers
  // a late bindGame or digest read can outlast the entire approach.
  const pauseOnResume = async () => {
    const live = await page.waitForFunction(() => {
      const state = window.spyRead?.info()
      return state?.same && !state.paused && !document.querySelector('.loading-world') && state
    })
    await pauseWithSpace()
    await page.waitForFunction(() => window.spyRead.info().paused)
    return live.jsonValue()
  }
  const [rebound, ready] = await Promise.all([
    page.waitForFunction(observe, true),
    pauseOnResume(),
    choose('Load checkpoint'),
  ])
  report.rebound = await rebound.jsonValue()
  report.ready = ready
  await bindGame(page)
  report.loaded = await page.evaluate(checkpointObservation, { observationName: 'spyLoad' })
  report.replacement = await page.evaluate(() => {
    const w = window.spyLoad.world,
      u = w.units.find(u => u.kind === 'spy' && u.team === 'blue'),
      p = u.native
    const slot = p.immediateCommand || p.commands[p.commandCursor]
    return {
      turn: w.turn,
      paused: w.paused,
      selected: [...w.selected],
      unit: u.id,
      slot,
      order: { ...w.buildingOrders.records[slot] },
      target: p.workTarget,
      repl: w.replants.length,
    }
  })
  save()
}

// The only clock hook is an observer. Delegate every turn to the installed owner.
function observe(loading = false) {
  const s = window.testSceneRef.current
  if (
    loading &&
    (!window.spyLoad ||
      !s?.renderer?.domElement?.isConnected ||
      s.world !== window.spyLoadedWorld ||
      s.world !== window.testStore.getWorld())
  )
    return false
  const w = s.world
  const school = w.buildings.find(b => b.id === 112)
  const tree = w.trees.find(t => t.authoredSlot === 92)
  const canvas = s.renderer.domElement
  const live = u =>
    u.team === 'blue' && u.hp > 0 && u.inside === null && !u.entry && u.work === null
  const spies = () => w.units.filter(u => u.kind === 'spy' && live(u))
  const braves = () =>
    w.units
      .filter(u => u.kind === 'brave' && live(u))
      .sort(
        (a, b) =>
          Math.hypot(a.x - school.x, a.z - school.z) - Math.hypot(b.x - school.x, b.z - school.z)
      )
  const actor = u => {
    const p = u?.native
    const slot = p && (p.immediateCommand || p.commands[p.commandCursor])
    return u
      ? {
          id: u.id,
          kind: u.kind,
          x: u.x,
          z: u.z,
          inside: u.inside,
          work: u.work,
          tree: u.tree,
          state: p?.state,
          substate: p?.substate,
          vehicle: p?.vehicle,
          target: p?.workTarget,
          timer: p?.timer,
          object: p?.object,
          draw: p?.draw,
          slot,
          order: slot ? { ...w.buildingOrders.records[slot] } : null,
        }
      : null
  }
  const info = () => ({
    same: w === window.testStore.getWorld() && w === s.world && s === window.testSceneRef.current,
    turn: w.turn,
    mode: w.mode,
    mask: w.inputMask,
    paused: w.paused,
    selected: [...w.selected],
    spy: actor(w.units.find(u => u.kind === 'spy' && u.team === 'blue')),
    school: { id: school.id, kind: school.kind, x: school.x, z: school.z },
    tree: {
      id: tree.id,
      x: tree.x,
      z: tree.z,
      logs: tree.logs,
      burning: !!tree.burn,
      replant: !!tree.burn?.replantOnExpiry,
    },
    replants: w.replants.map(r => [r.x, r.y, r.model]),
  })
  const projected = obj => {
    const rect = canvas.getBoundingClientRect(),
      p = s.screen(obj)
    return {
      x: Math.round(rect.left + ((p.x + 1) * rect.width) / 2),
      y: Math.round(rect.top + ((1 - p.y) * rect.height) / 2),
    }
  }
  const hit = (x, y) => {
    const event = { clientX: x, clientY: y }
    return {
      unit: s.pickUnit(event)?.id ?? null,
      person: s.picking.pickPerson(event) ?? null,
      building: s.pickWorldObject(event)?.id ?? null,
      model: s.picking.pick(event) ?? null,
    }
  }
  const pick = what => {
    const candidates =
      what === 'school' ? [school] : what === 'tree' ? [tree] : what === 'spy' ? spies() : braves()
    for (const obj of candidates.slice(0, 20)) {
      const center = projected(obj)
      const person = what === 'brave' || what === 'spy'
      let anchor = center
      if (person) {
        const rect = canvas.getBoundingClientRect()
        const b = s.picking.personBounds(obj.id, rect)
        if (!b) continue
        anchor = {
          x: Math.round(rect.left + b.x + b.width / 2),
          y: Math.round(rect.top + b.y + b.height / 2),
        }
      }
      for (const dy of person
        ? [0, -4, 4, -8, 8, 11, -11]
        : what === 'tree'
          ? [-38, -47, -30, -24, -15, -9, -5, 0]
          : [-40, -26, -55, -13, -5, 0, -66, 10])
        for (const dx of person ? [0, 3, -3] : [0, -6, 6, -14, 14, -24, 24, -33, 33, -42, 42]) {
          const x = anchor.x + dx,
            y = anchor.y + dy
          if (document.elementFromPoint(x, y) !== canvas) continue
          const h = hit(x, y)
          if (
            person
              ? h.unit === obj.id
              : !h.unit &&
                !h.person &&
                (what === 'tree' ? !h.building && h.model === obj.id : h.building === obj.id)
          )
            return { what, turn: w.turn, id: obj.id, x, y, h, center }
        }
    }
    return {
      what,
      turn: w.turn,
      id: null,
      candidates: candidates.slice(0, 8).map(o => [o.id, projected(o)]),
    }
  }
  const clicks = [],
    stages = []
  let last, down
  const before = e => {
    if (e.target !== canvas || e.button !== 0) return
    down = e
    clicks.push({
      x: e.clientX,
      y: e.clientY,
      h: hit(e.clientX, e.clientY),
      trusted: e.isTrusted,
      before: info(),
    })
  }
  const after = e => {
    if (e === down) {
      down = null
      clicks.at(-1).after = info()
    }
  }
  const saved = s.gameClock.afterTurn
  const sample = () => {
    const state = info()
    const key = JSON.stringify([
      !!state.spy,
      state.spy?.inside,
      state.spy?.order?.model,
      state.spy?.substate,
      state.spy?.target,
      state.spy?.timer > 0,
      state.tree.burning,
      state.tree.logs === 0,
      state.replants.length,
    ])
    if (key !== last && stages.length < 140) {
      stages.push(state)
      last = key
    }
  }
  s.gameClock.afterTurn = (...args) => {
    const result = saved?.apply(s.gameClock, args)
    sample()
    return result
  }
  document.addEventListener('pointerup', before, true)
  document.addEventListener('pointerup', after)
  window.spyRead = {
    info,
    pick,
    spies,
    clicks,
    stages,
    close() {
      s.gameClock.afterTurn = saved
      document.removeEventListener('pointerup', before, true)
      document.removeEventListener('pointerup', after)
      delete window.spyLoadedWorld
      delete window.spyRead
    },
  }
  return info()
}

// The selector and a newly loaded game center on the Shaman. Cross
// the minimap in two ordinary clicks when the hut is out of reach.
async function frameTree(page, input) {
  const start = await page.evaluate(() => {
    const s = window.testSceneRef.current
    return {
      turn: s.world.turn,
      preset: s.viewPreset,
      center: { x: s.viewPoint.x, z: s.viewPoint.z },
      angle: s.cameraPosition.angle,
    }
  })
  const wrap = v => ((v + 384) % 256) - 128
  const dx = wrap(-25 - start.center.x),
    dz = wrap(-27 - start.center.z)
  if (Math.max(Math.abs(dx), Math.abs(dz)) > 84)
    await input.view({ x: start.center.x + dx / 2, z: start.center.z + dz / 2 })
  await input.view({ x: -25, z: -27 })
  const want = ((1504 - start.angle + 3072) % 2048) - 1024,
    from = want < 0 ? 1320 : 286
  // Keep both wheel and drag above the hut's hover controls after Load.
  const y = 154
  await page.mouse.move(from, y)
  assert.ok(
    await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y) === window.testSceneRef.current.renderer.domElement,
      { x: from, y }
    )
  )
  if (start.preset !== 3) {
    await page.mouse.wheel(0, -120)
    await page.waitForFunction(
      () =>
        window.testSceneRef.current.viewPreset === 3 && !window.testSceneRef.current.viewTransition
    )
  }
  if (want) {
    await page.mouse.down({ button: 'right' })
    try {
      await page.mouse.move(from + want, y)
    } finally {
      await page.mouse.up({ button: 'right' })
    }
  }
  await page.waitForFunction(() => window.testSceneRef.current.cameraPosition.angle === 1504)
  const camera = await page.evaluate(() => {
    const s = window.testSceneRef.current
    return {
      turn: s.world.turn,
      preset: s.viewPreset,
      center: { x: s.viewPoint.x, z: s.viewPoint.z },
      angle: s.cameraPosition.angle,
    }
  })
  const point = await page.evaluate(() => window.spyRead.pick('tree'))
  assert.equal(point.id, 90)
  assert.ok(
    point.center.x > 375 && point.center.x < 1270 && point.center.y > 205 && point.center.y < 830
  )
  return { start, camera, point }
}

// Complete the entire route on the failing parent too. A successful Load
// alone is insufficient if the checkpoint preserved the wrong order.
function verify(r) {
  const [brave, school, unit, target] = r.picks
  const hits = r.orderClicks
  assert.equal(hits.length, 4)
  assert.deepEqual(
    r.picks.map(p => p.what),
    ['brave', 'school', 'spy', 'tree']
  )
  for (const [i, event] of hits.entries()) {
    assert.ok(event.trusted && event.before.same && event.after.same)
    assert.equal(event.before.turn, event.after.turn)
    assert.deepEqual([event.x, event.y], [r.picks[i].x, r.picks[i].y])
  }
  assert.equal(hits[0].h.unit, brave.id)
  assert.deepEqual(hits[1].before.selected, [brave.id])
  assert.equal(hits[1].h.building, 112)
  assert.equal(school.id, 112)
  assert.equal(hits[2].h.unit, unit.id)
  assert.equal(r.trained.spy.id, unit.id)
  const press = hits[3]
  assert.deepEqual(press.h, { unit: null, person: null, building: null, model: 90 })
  assert.equal(target.id, 90)
  for (const state of [press.before, press.after, r.ordered, r.resumed]) {
    assert.ok(state.same)
    // The synchronous store replacement restores the actual saved selection.
    // resumeLoadedCheckpoint then clears the selection, leaving the order live.
    assert.deepEqual(state.selected, state === r.resumed ? [] : [unit.id])
    assert.equal(state.spy.id, unit.id)
    assert.equal(state.spy.vehicle, 0)
    assert.equal(state.spy.inside, null)
    assert.equal(state.tree.logs, 4)
    assert.equal(state.tree.burning, false)
  }
  assert.deepEqual(r.loaded, r.saved)
  const slot = press.after.spy.slot,
    order = press.after.spy.order
  assert.ok(slot > 0)
  assert.equal(r.replacement.unit, unit.id)
  assert.deepEqual(r.replacement.selected, [unit.id])
  assert.ok(!r.resumed.paused)
  assert.equal(r.replacement.turn, r.ordered.turn)
  assert.ok(r.replacement.paused && r.resumed.turn > r.ordered.turn)
  for (const actor of [r.ordered.spy, r.replacement, r.resumed.spy]) {
    assert.equal(actor.slot, slot)
    assert.deepEqual(actor.order, order)
  }
  assert.equal(r.treeAfter.id, 90)
  assert.equal(r.ordered.spy.target, 0)
  assert.equal(r.replacement.target, 0)
  assert.equal(r.replacement.repl, 0)
  assert.equal(r.saved.level, 15)
  assert.equal(r.camera.preset, 3)
  assert.equal(r.rec.preset, 3)
  assert.deepEqual(r.ordered.replants, [])
  assert.equal(order.model, 13, 'grounded Spy must keep the tree order across Save and Load')
  assert.deepEqual(
    [order.flags, order.references, order.object, order.a, order.b],
    [0, 1, 0, 61312, 4992]
  )
  assert.ok(r.rebound.same && r.rebound.turn <= r.resumed.turn)
  const stages = [r.rebound, ...r.stages, r.resumed]
  const targeted = stages.find(s => s.spy.target === 90 && s.spy.substate === 2)
  const animation = stages.find(s => s.spy.target === 90 && s.spy.substate === 3 && s.spy.timer > 0)
  const ignition = stages.find(s => s.tree.burning)
  assert.ok(targeted && animation && ignition, 'approach, Spy action and ignition required')
  for (const state of [targeted, animation]) {
    assert.ok(state.same && !state.tree.burning)
    assert.deepEqual(state.spy.order, order)
    assert.equal(state.spy.id, unit.id)
  }
  assert.deepEqual([animation.spy.object, animation.spy.draw], [136, 22])
  assert.ok(targeted.turn < animation.turn && animation.turn < ignition.turn)
  assert.equal(ignition.tree.replant, true)
  assert.notEqual(ignition.spy.order?.model, 13)
  assert.ok(r.working.tree.burning && r.working.tree.logs > 0 && r.working.tree.logs < 4)
  assert.deepEqual(r.working.replants, [])
  assert.ok(r.end.same && r.end.turn > r.working.turn)
  assert.equal(r.end.tree.logs, 0)
  assert.deepEqual(r.end.replants, [[-4352, 4864, 1]])
}

export default async function mission15SpyTree({ page, output, signal, receipt, openMission }) {
  const report = { actions: [], picks: [] }
  const save = () => writeFileSync(join(output, 'spy.json'), JSON.stringify(report, null, 2))
  const input = createMission1VaultInput({ page, signal, report, save, originalShamanId: null })
  const pauseWithSpace = () =>
    input.action('Pause with Space', () => page.keyboard.press('Space'), false)
  const read = () => page.evaluate(() => window.spyRead.info())
  const flush = async () => {
    Object.assign(
      report,
      await page.evaluate(() => ({ clicks: window.spyRead.clicks, stages: window.spyRead.stages }))
    )
    save()
  }
  const capture = async (name, pt) => {
    await page.mouse.move(1311, 602)
    const clip = {
      width: 590,
      height: 396,
      x: Math.round(Math.max(204, Math.min(850, pt.x - 295))),
      y: Math.round(Math.max(10, Math.min(604, pt.y - 213))),
    }
    report.clips ??= {}
    report.clips[name] = clip
    await page.screenshot({ path: join(output, name + '.png'), clip })
  }
  const click = async what => {
    const pt = await page.evaluate(what => window.spyRead.pick(what), what)
    report.picks.push(pt)
    save()
    assert.ok(pt.id, 'pick ' + what)
    await page.mouse.click(pt.x, pt.y)
    // Stop before serializing the trace. The pointerup listener has already
    // recorded the order on the exact turn the game accepted it.
    if (what === 'tree') await pauseWithSpace()
    await flush()
    return pt
  }
  page.setDefaultTimeout(50000)
  await openMission(15, { settleMessages: true })
  await input.resume()
  await page.waitForFunction(() => window.testScene.world.turn >= 80)
  await input.pause()
  await input.view({ x: 44, z: -24 })
  await input.view({ x: -19, z: -24 })
  await clearSelectionWithEscape(page)
  try {
    report.initial = await page.evaluate(observe)
    save()
    assert.equal(report.initial.spy, null)
    assert.equal(report.initial.tree.id, 90)
    assert.equal(report.initial.school.kind, 'spyHut')
    const brave = await click('brave')
    assert.deepEqual((await read()).selected, [brave.id])
    await input.resume()
    await click('school')
    await page.waitForFunction(() => window.spyRead.spies().length === 1, null, { timeout: 85000 })
    await input.pause()
    await clearSelectionWithEscape(page)
    report.trained = await read()
    await flush()
    const unit = await click('spy')
    assert.deepEqual((await read()).selected, [unit.id])
    const framed = await frameTree(page, input)
    report.camera = framed.camera
    report.treePick = framed.point
    await capture('ready', framed.point.center)
    await input.resume()
    await click('tree')
    report.accepted = report.clicks.at(-1).after
    assert.ok(!report.accepted.paused)
    report.ordered = await read()
    await flush()
    assert.ok(report.ordered.paused)
    await capture('order', framed.point.center)
    await page.evaluate(() => window.spyRead.close())
    report.orderClicks = report.clicks
    report.untilSave = report.stages
    await checkpoint(page, report, save, pauseWithSpace)
    report.paused = await read()
    await flush()
    assert.ok(report.paused.same && report.paused.paused && !report.paused.tree.burning)
    assert.ok(report.ready.same && !report.ready.paused)
    assert.deepEqual(report.ready.selected, [])
    assert.deepEqual(report.ready.spy.order, report.ordered.spy.order)
    assert.equal(report.paused.spy.slot, report.ordered.spy.slot)
    const recovered = await frameTree(page, input)
    report.loadView = recovered.start
    report.rec = recovered.camera
    report.treeAfter = recovered.point
    await capture('recovered', recovered.point.center)
    await input.resume()
    await page.waitForFunction(
      t => {
        const state = window.spyRead.info()
        return (state.tree.burning && state.tree.logs <= 3.35) || state.turn >= t + 116
      },
      report.accepted.turn,
      { timeout: 75000 }
    )
    await pauseWithSpace()
    report.working = await read()
    assert.ok(report.working.paused)
    await flush()
    // A single render frame can span the whole approach. Take the first actual
    // unpaused turn from the observer, even when Pause beat the first tick.
    report.resumed = report.stages[0]
    assert.equal(report.resumed.turn, report.rebound.turn + 1)
    await capture('working', recovered.point.center)
    await input.resume()
    await page.waitForFunction(t => window.testScene.world.turn >= t + 185, report.accepted.turn, {
      timeout: 75000,
    })
    await input.pause()
    report.end = await read()
    await flush()
    await capture('end', recovered.point.center)
    save()
    verify(report)
    assert.deepEqual(receipt.errors, [])
    return report
  } finally {
    await page.evaluate(() => window.spyRead?.close())
  }
}
