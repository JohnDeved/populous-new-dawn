import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame, clearSelectionWithEscape } from '../browser-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { checkpointObservation, readCommittedCheckpoint } from './checkpoint-observer.mjs'
import { createMission1VaultInput } from './mission1-vault-input.mjs'

// Search near each projected base. Only use exposed points that the game's
// own picker resolves to the requested actor or resource.
function pointFor(id) {
  const scene = window.testSceneRef.current,
    unit = id === 120
  const obj = (unit ? scene.world.units : scene.world.trees).find(t => t.id === id)
  const canvas = scene.renderer.domElement,
    rect = canvas.getBoundingClientRect(),
    pos = scene.screen(obj)
  const cx = rect.left + ((pos.x + 1) * rect.width) / 2,
    cy = rect.top + ((1 - pos.y) * rect.height) / 2
  // A Brave walking across the trunk can intercept a low click between
  // preflight and release. Aim into the crown in both normal and close view.
  const rise = unit ? 0 : scene.viewPreset === 3 ? 100 : 38
  for (let dy = -rise; dy >= -rise - 36; dy -= 3)
    for (const dx of [0, -3, 3, -8, 8, -14, 14]) {
      const x = Math.round(cx + dx),
        y = Math.round(cy + dy)
      if (document.elementFromPoint(x, y) !== canvas) continue
      const event = { clientX: x, clientY: y }
      if (
        unit
          ? scene.pickUnit(event)?.id === id
          : !scene.picking.pickPerson(event) &&
            scene.picking.pick(event) === id &&
            !scene.pickWorldObject(event)
      )
        return { id, x, y, turn: scene.world.turn }
    }
  throw Error('No visible pick for ' + id + ' on turn ' + scene.world.turn)
}

// The canvas owns the game handler. Capture and bubble observe both sides
// of one trusted release synchronously, including the first placement cue.
function observeGather() {
  const scene = window.testSceneRef.current,
    w = scene.world
  const brave = world => world.units.find(u => u.id === 120)
  const u = brave(w)
  const canvas = scene.renderer.domElement
  const read = world => {
    const actor = brave(world)
    const p = actor.native
    const slot = p.immediateCommand || p.commands[p.commandCursor]
    const record = slot ? world.buildingOrders.records[slot] : null
    return {
      turn: world.turn,
      paused: world.paused,
      mask: world.inputMask,
      mode: world.mode,
      selected: world.selected.slice(),
      x: actor.x,
      z: actor.z,
      tree: actor.tree,
      work: actor.harvest?.remaining ?? 0,
      cargo: actor.cargo,
      native: p.cargo,
      assignment: p.assignment,
      slot,
      order: record && { ...record },
      stock: [108, 109].map(id => world.trees.find(t => t.id === id).logs),
      loose: world.trees
        .filter(t => t.model === 11 && t.sceneryBirth === 'loose-log')
        .map(({ id, logs, x, z }) => ({ id, logs, x, z })),
      serial: world.soundSerial,
      randomState: world.randomState,
    }
  }
  const pinned = () =>
    scene === window.testSceneRef.current &&
    w === scene.world &&
    w === window.testStore.getWorld() &&
    u === brave(w) &&
    u.hp > 0 &&
    canvas.isConnected
  if (!pinned() || w.outcome.level !== 10 || u.team !== 'blue' || u.kind !== 'brave')
    throw Error('Missing authored Brave 120')
  const clicks = []
  let release, order
  const before = event => {
    if (event.target !== canvas || event.button !== 0) return
    release = event
    clicks.push({
      trusted: event.isTrusted && event.isPrimary && event.pointerType === 'mouse',
      ctrl: event.ctrlKey,
      x: event.clientX,
      y: event.clientY,
      pinned: pinned(),
      before: read(w),
    })
  }
  const after = event => {
    if (event !== release) return
    release = undefined
    const click = clicks.at(-1)
    click.after = read(w)
    click.pinned = click.pinned && pinned()
    click.cues = w.sounds
      .filter(e => e.serial > click.before.serial && e.cue === 11)
      .map(e => ({ ...e }))
    if (click.ctrl) order = w.buildingOrders.records[click.after.slot]
  }
  canvas.addEventListener('pointerup', before, true)
  canvas.addEventListener('pointerup', after)
  window.gatherObservation = {
    read,
    clicks,
    finish() {
      canvas.removeEventListener('pointerup', before, true)
      canvas.removeEventListener('pointerup', after)
      const route = read(w)
      return {
        clicks,
        route,
        same: pinned() && !!order && w.buildingOrders.records[route.slot] === order,
      }
    },
  }
  return read(w)
}

// The scene can place the new sprite right behind the trunk in the
// travel view. Use a second real camera drag to show the other side.
async function logDetail(page, output) {
  await page.mouse.move(300, 440)
  await page.mouse.down({ button: 'right' })
  try {
    await page.mouse.move(1324, 440)
  } finally {
    await page.mouse.up({ button: 'right' })
  }
  await page.waitForFunction(() => window.testSceneRef.current.cameraPosition.angle === 480)
  const detail = await page.evaluate(() => {
    const s = window.testSceneRef.current
    const log = s.world.trees.find(t => t.sceneryBirth === 'loose-log' && t.model === 11)
    const group = log && s.decorations.children.find(g => g.userData.point === log)
    const sprite = group?.userData.sprite
    return {
      turn: s.world.turn,
      camera: { ...s.cameraPosition },
      id: log?.id,
      submitted: !!(
        group?.visible &&
        sprite?.visible &&
        sprite.material.visible &&
        s.view.painter.source(sprite)
      ),
    }
  })
  await page.screenshot({
    path: join(output, 'detail.png'),
    clip: { x: 810, y: 495, width: 210, height: 155 },
  })
  return detail
}

// Compare the IndexedDB entry with the store publication before the public
// Load action resumes the clock and clears the active selection.
async function checkpoint(page, report, save) {
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const choose = name => menu.getByRole('button', { name, exact: true }).click()
  const open = () => page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await open()
  await choose('Save Game')
  await choose('Save checkpoint')
  assert.ok(
    await waitForCheckpointReadback(async () => {
      report.saved = await readCommittedCheckpoint(page)
      return report.saved?.level === 10 && report.saved.turn === report.work.turn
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
      window.gatherLoad = { version, world: structuredClone(world) }
    })
  }, report.saved.version)
  await choose('Load checkpoint')
  await bindGame(page)
  await page.waitForFunction(
    () => {
      const w = window.testStore.getWorld(),
        p = w.units.find(u => u.id === 120).native
      return !!window.gatherLoad && !p.immediateCommand && !p.commands[p.commandCursor]
    },
    null,
    { timeout: 30000 }
  )
  await page.keyboard.press('Space')
  report.finished = await page.evaluate(() =>
    window.gatherObservation.read(window.testStore.getWorld())
  )
  report.loaded = await page.evaluate(checkpointObservation, { observationName: 'gatherLoad' })
  save()
  assert.deepEqual(report.loaded, report.saved)
}

export default async function ({ page, openMission, signal, output, deadlineAt }) {
  const report = { actions: [] }
  const save = () => writeFileSync(join(output, 'gather.json'), JSON.stringify(report, null, 2))
  const input = createMission1VaultInput({
    page,
    signal,
    report,
    save,
    originalShamanId: 63,
    deadlineAt,
  })
  const sample = () =>
    page.evaluate(() => window.gatherObservation.read(window.testStore.getWorld()))
  const capture = async name => {
    save()
    await page.mouse.move(1100, 465)
    await page.screenshot({
      path: join(output, name + '.png'),
      clip: { x: 550, y: 355, width: 540, height: 345 },
    })
  }
  await openMission(10, { settleMessages: true })
  await input.pause()
  await input.view({ x: 23, z: -15 })
  await clearSelectionWithEscape(page)
  report.start = await page.evaluate(observeGather)
  assert.deepEqual(report.start.stock, [4, 4])
  assert.equal(report.start.cargo, 0)
  const unit = await page.evaluate(pointFor, 120)
  await page.mouse.click(unit.x, unit.y)
  assert.deepEqual((await sample()).selected, [120])
  await input.resume()
  const first = await page.evaluate(pointFor, 108)
  report.hits = [unit, first]
  await page.mouse.click(first.x, first.y)
  report.accepted = await sample()
  report.clicks = await page.evaluate(() => window.gatherObservation.clicks)
  save()
  assert.equal(report.accepted.tree, 108)
  await page.waitForFunction(
    () => window.testStore.getWorld().units.find(u => u.id === 120).cargo === 1,
    null,
    { timeout: 35000 }
  )
  await page.keyboard.press('Space')
  report.earned = await sample()
  save()
  assert.ok(report.earned.paused)
  assert.deepEqual(report.earned.selected, [120])
  assert.equal(report.earned.native, 100)
  assert.equal(report.earned.slot, 0)
  assert.ok(report.earned.stock[0] >= 3 && report.earned.stock[0] < 4)
  // Look back along the shoreline so the nearest hut does not hide the log.
  await input.view({ x: 22, z: -19 })
  await page.mouse.move(1110, 440)
  await page.mouse.wheel(0, -120)
  await page.waitForFunction(
    () =>
      window.testSceneRef.current.viewPreset === 3 && !window.testSceneRef.current.viewTransition
  )
  await page.mouse.down({ button: 'right' })
  try {
    await page.mouse.move(566, 440)
  } finally {
    await page.mouse.up({ button: 'right' })
  }
  await page.waitForFunction(() => window.testSceneRef.current.cameraPosition.angle === 1504)
  report.camera = await page.evaluate(() => ({ ...window.testSceneRef.current.cameraPosition }))
  await capture('carrying')
  const second = await page.evaluate(pointFor, 109)
  report.hits.push(second)
  save()
  await page.keyboard.press('Space')
  await page.keyboard.down('Control')
  try {
    await page.mouse.click(second.x, second.y)
  } finally {
    await page.keyboard.up('Control')
  }
  await page.waitForFunction(
    () => {
      const clicks = window.gatherObservation.clicks
      return clicks.length === 3 && window.testStore.getWorld().turn > clicks[2].after.turn
    },
    null,
    { timeout: 5000 }
  )
  await page.keyboard.press('Space')
  const { clicks, route, same } = await page.evaluate(() => window.gatherObservation.finish())
  Object.assign(report, { clicks, route, same })
  save()
  assert.deepEqual(
    clicks.map(c => c.ctrl),
    [false, false, true]
  )
  for (const [index, c] of clicks.entries()) {
    const hit = report.hits[index]
    assert.ok(c.trusted && c.pinned)
    assert.deepEqual([c.x, c.y], [hit.x, hit.y])
    assert.equal(c.before.turn, c.after.turn)
  }
  assert.equal(clicks[1].after.tree, 108)
  const { before, after, cues } = clicks[2]
  assert.deepEqual(before.selected, [120])
  assert.ok(!before.paused && !before.mask && !before.mode && !before.slot)
  assert.equal(before.assignment & 0x8000, 0)
  assert.deepEqual([before.native, before.cargo, before.stock[1]], [100, 1, 4])
  assert.deepEqual(before.loose, [])
  assert.deepEqual(
    [after.order.model, after.order.flags, after.order.a, after.order.b],
    [7, 132, 8064, 3456]
  )
  assert.ok(route.paused && same && route.turn > after.turn && route.slot === after.slot)
  assert.equal(route.tree, 109)
  await capture('route')
  await page.keyboard.press('Space')
  await page.waitForFunction(
    () => window.testStore.getWorld().units.find(u => u.id === 120).harvest?.remaining > 0,
    null,
    { timeout: 30000 }
  )
  await page.keyboard.press('Space')
  report.work = await sample()
  await capture('working')
  const work = report.work
  assert.ok(work.paused && work.turn > route.turn && work.work > 0)
  assert.deepEqual([work.tree, work.slot, work.stock[1]], [109, after.slot, 4])
  report.detail = await logDetail(page, output)
  save()
  await checkpoint(page, report, save)

  // Keep the entire route and checkpoint control even on the failing parent.
  assert.deepEqual(
    [after.native, after.cargo],
    [0, 0],
    'old load must drop during the Ctrl release'
  )
  assert.equal(cues.length, 1)
  assert.deepEqual([cues[0].turn, cues[0].x, cues[0].z], [before.turn, before.x, before.z])
  assert.equal(after.loose.length, 1)
  assert.equal(after.loose[0].logs, 1)
  assert.ok(
    report.detail.submitted &&
      report.detail.id === after.loose[0].id &&
      report.detail.turn === work.turn
  )
  const { finished } = report
  for (const stage of [route, work, finished]) assert.deepEqual(stage.loose, after.loose)
  assert.equal(route.cargo, 0)
  assert.equal(work.cargo, 0)
  assert.ok(finished.turn > work.turn && finished.paused)
  assert.deepEqual([finished.slot, finished.native, finished.cargo], [0, 100, 1])
  assert.ok(finished.stock[1] >= 3 && finished.stock[1] < 4)
  return report
}
