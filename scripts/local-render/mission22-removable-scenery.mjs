import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame, collapseCampaignMessages, showAllMissions } from '../browser-game.mjs'

async function openAtFirstTurn(page) {
  await showAllMissions(page)
  // Charging on the first mana allocation changes which turn Land Bridge becomes available.
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame.bind(window)
    const start = performance.now()
    window.requestAnimationFrame = callback => raf(() => callback(start))
    window.restoreOpeningClock = () => {
      window.requestAnimationFrame = raf
    }
  })
  await page.getByRole('button', { name: 'Mission 22', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(() => testScene.world.flyby.flags & 1 || !testScene.world.inputMask)
  if (await page.evaluate(() => !!testScene.messageModal)) await collapseCampaignMessages(page)
  await page.waitForFunction(() => !testScene.world.inputMask && !testScene.messageModal)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => !testScene.world.paused && !testScene.world.inputMask)
  await page.evaluate(() => {
    cancelAnimationFrame(testScene.frame)
    window.m22Inputs = []
    for (const type of ['pointerup', 'contextmenu']) {
      document.addEventListener(
        type,
        event => {
          m22Inputs.push({
            type,
            trusted: event.isTrusted,
            ctrl: event.ctrlKey,
            button: event.button,
            tag: event.target.tagName,
            turn: testScene.world.turn,
          })
        },
        true
      )
    }
  })
}

async function stepClock({ until, limit }) {
  const { tick } = await import('/app/model.ts')
  const s = testScene,
    w = s.world
  const reached = () => {
    switch (until) {
      case 'bridge':
        return w.shots.bridge > 0
      case 'hypnotise':
        return w.shots.hypnotise > 0
      case 'castEnd':
        return !w.units.find(u => u.id === 89).casting
      case 'headUsed':
        return w.shrines.find(h => h.id === 102).uses === 1
      default:
        return false
    }
  }
  for (let i = 0; i < limit && !reached(); i++) tick(w, 1 / 12)
  testStore.update()
  s.onChange()
  s.animate(s.previous)
  cancelAnimationFrame(s.frame)
  if (until && !reached()) throw Error(`Missing ${until} at turn ${w.turn}`)
  return w.turn
}

// Camera assistance only. The caller arms the HUD after focus, then delivers a real pointer event.
async function findCanvasInput({ point, id, kind, spell }) {
  const { spellTargetError, liveCommandContext } = await import('/app/live-command.ts')
  const s = testScene,
    w = s.world
  const target =
    id == null ? point : [...w.units, ...w.shrines, ...w.buildings].find(e => e.id === id)
  s.focus(target)
  for (let i = 0; i < 80 && s.cameraMotion.active; i++) s.updateCameraMotion(1 / 24)
  s.animate(s.previous)
  cancelAnimationFrame(s.frame)
  s.renderer.render(s.scene, s.camera)
  const v = s.screen(target),
    rect = s.container.getBoundingClientRect()
  const cx = rect.left + ((v.x + 1) * rect.width) / 2,
    cy = rect.top + ((1 - v.y) * rect.height) / 2
  let best
  for (let radius = 0; radius < 85; radius += 2) {
    for (let k = 0; k < 32; k++) {
      const x = Math.round(cx + radius * Math.cos((k * Math.PI) / 16)),
        y = Math.round(cy + radius * Math.sin((k * Math.PI) / 16))
      if (document.elementFromPoint(x, y) !== s.renderer.domElement) continue
      const event = { clientX: x, clientY: y }
      const person = s.picking.pickPerson(event)
      if (kind === 'unit') {
        if (s.pickUnit(event)?.id === id || person === id) return { x, y, id }
        continue
      }
      const object = s.pickWorldObject(event)
      const ground = s.pick(event)
      if (id != null) {
        if (person || s.pickUnit(event)) continue
        if (object?.id === id) return { x, y, id }
        if (
          kind === 'hut' &&
          !object &&
          ground &&
          liveCommandContext(w, ground)?.building?.id === id
        )
          return { x, y, id, ground }
        continue
      }
      if (!ground || person || object || s.pickUnit(event)) continue
      if (spell && spellTargetError(w, spell, ground)) continue
      const distance = Math.hypot(ground.x - point.x, ground.z - point.z)
      if (!best || distance < best.distance) best = { x, y, ground, distance }
      if (distance < 0.08) return best
    }
  }
  if (best && best.distance < (spell ? 2 : 1)) return best
  throw Error('No matching canvas input ' + JSON.stringify({ turn: w.turn, kind, id, point, best }))
}

async function nextAction({ assigned, deadline }) {
  const { tick } = await import('/app/model.ts')
  const { spellTargetError } = await import('/app/live-command.ts')
  const { clearanceCellRecord } = await import('/app/removable-clearance.ts')
  const s = testScene,
    w = s.world,
    shaman = w.units.find(u => u.id === 89)
  const target = w.clearance.decorations.find(d => d.slot === 39),
    neighbor = w.clearance.decorations.find(d => d.slot === 38)
  const distance = u => Math.hypot(u.x - target.x, u.z - target.z)
  let action
  while (w.turn <= deadline && shaman.hp > 0) {
    if (target.status !== 'active') {
      const workers = w.units.filter(
        u => assigned.includes(u.id) && u.builder?.person?.target === target.id
      )
      action = {
        kind: 'transition',
        turn: w.turn,
        status: target.status,
        visit: target.visit,
        budget: target.budget,
        linked: !!clearanceCellRecord(w, target.id),
        neighbor: neighbor.status,
        neighborLinked: !!clearanceCellRecord(w, neighbor.id),
        workers: workers.map(u => ({ id: u.id, hp: u.hp, cargo: u.cargo })),
      }
      break
    }
    const converts = w.units.filter(
      u => u.team === 'blue' && u.kind === 'brave' && u.hypnotise && u.hp > 0
    )
    const fresh = converts.filter(u => !assigned.includes(u.id))
    if (fresh.length) {
      action = { kind: 'workers', ids: fresh.map(u => u.id) }
      break
    }
    if (
      !converts.length &&
      w.shots.hypnotise &&
      !shaman.casting &&
      !w.effects.some(e => e.kind === 'hypnotise')
    ) {
      const brave = w.units
        .filter(
          u =>
            u.team === 'red' &&
            u.hp > 0 &&
            u.kind === 'brave' &&
            !spellTargetError(w, 'hypnotise', u)
        )
        .sort((a, b) => distance(a) - distance(b))[0]
      if (brave) {
        action = { kind: 'cast', id: brave.id, point: { x: brave.x, z: brave.z } }
        break
      }
    }
    tick(w, 1 / 12)
  }
  if (!action) throw Error(`No builder clearance by turn ${w.turn}, Shaman HP ${shaman.hp}`)
  s.onChange()
  s.animate(s.previous)
  cancelAnimationFrame(s.frame)
  return action
}

async function observeSlots() {
  const { clearanceCellRecord } = await import('/app/removable-clearance.ts')
  const w = testScene.world
  return w.clearance.decorations
    .filter(d => d.slot === 38 || d.slot === 39)
    .map(d => ({ ...d, linked: !!clearanceCellRecord(w, d.id) }))
}

async function captureScenery(page, output, label, retired) {
  const image = await page.evaluate(async retired => {
    const { markerAtlas } = await import('/app/clearance-art.ts')
    const s = testScene,
      w = s.world
    const row = slot => w.clearance.decorations.find(d => d.slot === slot)
    s.focus(row(39))
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    const sprite = d =>
      s.ground.children.find(
        o => o.name === 'clearance-hfx-' + d.model && o.position.x === d.x && o.position.z === d.z
      )
    const target = sprite(row(39)),
      neighbor = sprite(row(38))
    if (!!target === retired || !neighbor || row(38).status !== 'active')
      throw Error('Unexpected clearance sprites at ' + w.turn)
    const subject = target ?? neighbor,
      data = subject.material.map.image.data
    const atlasSha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), b =>
      b.toString(16).padStart(2, '0')
    ).join('')
    const markers = markerAtlas(),
      defaultMarkers = markers.length === data.length && markers.every((v, i) => v === data[i])
    const gl = s.renderer.getContext(),
      width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight
    function pixels() {
      s.renderer.render(s.scene, s.camera)
      const buffer = new Uint8Array(width * height * 4)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
      return buffer
    }
    const before = pixels()
    let changed = 0
    try {
      subject.visible = false
      const masked = pixels()
      for (let i = 0; i < before.length; i += 4)
        if (
          masked[i] !== before[i] ||
          masked[i + 1] !== before[i + 1] ||
          masked[i + 2] !== before[i + 2]
        )
          changed++
    } finally {
      subject.visible = true
      s.renderer.render(s.scene, s.camera)
    }
    return {
      turn: w.turn,
      targetVisible: !!target,
      neighborVisible: !!neighbor,
      maskedSlot: target ? 39 : 38,
      changed,
      width,
      height,
      defaultMarkers,
      atlasSha256,
    }
  }, retired)
  assert.ok(image.changed > 0, `Invisible slot ${image.maskedSlot} at turn ${image.turn}`)
  await page.screenshot({ path: join(output, label + '.png') })
  return image
}

async function committedScenery() {
  const { checkEnvelope } = await import('/app/clearance-checkpoint-codec.ts')
  if (!(await indexedDB.databases()).some(db => db.name === 'populous-new-dawn'))
    throw Error('Missing checkpoint database')
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('populous-new-dawn')
    req.onupgradeneeded = () => {
      req.transaction.abort()
      reject(Error('Missing checkpoint database'))
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    const saved = await new Promise((resolve, reject) => {
      const tx = db.transaction('checkpoints', 'readonly')
      const req = tx.objectStore('checkpoints').get('latest')
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () => reject(tx.error ?? Error('Checkpoint read failed'))
    })
    const { world, version, removableScenery } = checkEnvelope(saved)
    return {
      version,
      turn: world.turn,
      level: world.outcome.level,
      rows: removableScenery.length,
      slots: removableScenery.filter(d => d.slot === 38 || d.slot === 39),
    }
  } finally {
    db.close()
  }
}

export default async function mission22Clearance({ page, context, url, output }) {
  await openAtFirstTurn(page)
  const button = (name, pg = page) =>
    pg.getByRole('button', { name, exact: typeof name === 'string' })
  const actions = []
  async function record(action, details = {}) {
    const { inputs, turn } = await page.evaluate(() => ({
      turn: testScene.world.turn,
      inputs: m22Inputs.splice(0),
    }))
    assert.ok(
      inputs.every(e => e.trusted),
      'Synthetic pointer event'
    )
    actions.push({ turn, action, ...details, inputs })
    return inputs
  }
  async function focus(name) {
    await button(new RegExp('^' + name + ',')).click({ button: 'right', modifiers: ['Control'] })
    const events = await record('focus ' + name)
    assert.ok(
      events.some(e => e.type === 'contextmenu' && e.button === 2 && e.ctrl && e.tag === 'BUTTON')
    )
  }
  async function clickAt(kind, point, id, arm) {
    const hit = await page.evaluate(findCanvasInput, {
      kind,
      point,
      id,
      spell: kind === 'cast' ? arm.id : null,
    })
    if (arm) {
      await button(arm.name).click()
      await page.waitForFunction(mode => testScene.world.mode === mode, arm.id)
    }
    const stock = () =>
      page.evaluate(
        spell => ({ casts: testScene.world.stats.cast, shots: testScene.world.shots[spell] }),
        arm.id
      )
    const before = kind === 'cast' ? await stock() : null
    await page.mouse.click(hit.x, hit.y)
    const events = await record(kind, { id, hit })
    assert.ok(events.some(e => e.type === 'pointerup' && e.button === 0 && e.tag === 'CANVAS'))
    if (kind === 'cast')
      assert.deepEqual(await stock(), { casts: before.casts + 1, shots: before.shots - 1 })
    if (kind === 'unit') assert.deepEqual(await page.evaluate(() => testScene.world.selected), [id])
    if (kind === 'hut')
      assert.equal(
        await page.evaluate(() => testScene.world.message),
        'Braves assigned to construction.'
      )
  }
  const step = (until, limit) => page.evaluate(stepClock, { until, limit })
  await focus('Land Bridge')
  const firstFocus = await page.evaluate(() => {
    const w = testScene.world
    window.restoreOpeningClock()
    return {
      turn: w.turn,
      model: w.manaTribes[0].chargeFocusModel,
      blueBraves: w.units.filter(u => u.team === 'blue' && u.kind === 'brave').length,
    }
  })
  assert.deepEqual(firstFocus, { turn: 0, model: 12, blueBraves: 0 })
  assert.equal(await step('bridge', 5000), 4328)
  await clickAt('cast', { x: -29, z: -49 }, null, { id: 'bridge', name: /^Land Bridge,/ })
  await focus('Hypnotise')
  await step('castEnd', 100)
  await step(null, 160)
  await button('Select shaman').click()
  await clickAt('worship', null, 102)
  assert.equal(await step('headUsed', 1500), 4650)
  await step('hypnotise', 4000)
  const images = { before: await captureScenery(page, output, 'before-clearance', false) }
  assert.ok(images.before.defaultMarkers)
  const atlas = process.env.POPULOUS_CLEARANCE_ATLAS
  if (atlas) {
    await button('Game settings').click()
    await button('Options').click()
    await button('Browser compatibility and help').click()
    await page.getByLabel('Local marker atlas').setInputFiles(atlas)
    await page.getByText('Local artwork applied.', { exact: true }).waitFor()
    await button('Back to Options').click()
    await button('Back').click()
    await button('Continue Game').click()
    images.original = await captureScenery(page, output, 'local-art-before-clearance', false)
    assert.equal(
      images.original.atlasSha256,
      '6619354d44926ca7f242f152581cedb187aef4aba5245ea6428280101bf2bd56'
    )
  }
  await button('buildings B').click()
  await clickAt('place', { x: -19.5, z: -32.5 }, null, { id: 'hut', name: 'Hut, 3 wood' })
  const hut = await page.evaluate(async () => {
    const { buildingFootprintCells, buildingPose } = await import('/app/building-shapes.ts')
    const { clearanceRefsInCell } = await import('/app/removable-clearance.ts')
    const w = testScene.world,
      b = w.buildings.filter(b => b.team === 'blue' && b.kind === 'hut').at(-1)
    const target = w.clearance.decorations.find(d => d.slot === 39)
    if (
      !b ||
      !buildingFootprintCells(buildingPose(b)).some(i =>
        clearanceRefsInCell(w, i).includes(target.id)
      )
    )
      throw Error('Hut footprint misses slot 39')
    return b.id
  })
  await button('Select shaman').click()
  await clickAt('approach', { x: 1, z: -23 }, null)
  if (!(await button(/^Hypnotise,/).isVisible())) await button('spells').click()
  const assigned = new Set(),
    visits = []
  const deadline = await page.evaluate(() => testScene.world.turn + 3200)
  for (let count = 0; count < 45; count++) {
    const action = await page.evaluate(nextAction, { assigned: [...assigned], deadline })
    if (action.kind === 'cast') {
      await clickAt('cast', action.point, null, { id: 'hypnotise', name: /^Hypnotise,/ })
    } else if (action.kind === 'workers') {
      if (!assigned.size) {
        await button('Select shaman').click()
        await clickAt('retreat', { x: -24, z: -39 }, null)
      }
      for (const id of action.ids) {
        await clickAt('unit', null, id)
        await clickAt('hut', null, hut)
        assigned.add(id)
      }
    } else {
      visits.push(action)
      assert.ok(
        action.workers.some(u => u.hp > 0 && u.cargo === 0),
        'Missing live builder with zero timber'
      )
      assert.ok(action.neighbor === 'active' && action.neighborLinked)
      if (action.status === 'retired') break
      await step(null, 1)
    }
  }
  assert.deepEqual(
    visits.map(v => [v.turn, v.status, v.visit, v.budget, v.linked]),
    [
      [5773, 'burn-requested', undefined, undefined, true],
      [5774, 'burning', 1, 100, true],
      [5775, 'retired', 2, 96, false],
    ]
  )
  const slots = await page.evaluate(observeSlots)
  assert.deepEqual(
    slots.map(d => [d.slot, d.status, d.linked]),
    [
      [38, 'active', true],
      [39, 'retired', false],
    ]
  )
  images.retired = await captureScenery(page, output, 'retired', true)
  assert.equal(images.retired.atlasSha256, (images.original ?? images.before).atlasSha256)
  await button('Game settings').click()
  const menu = page.locator('dialog[data-original-pause-menu]')
  await menu.getByRole('button', { name: 'Save Game', exact: true }).click()
  await menu.getByRole('button', { name: 'Save checkpoint', exact: true }).click()
  await page.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  const saved = await page.evaluate(committedScenery)
  assert.deepEqual(saved, {
    version: 5,
    turn: 5775,
    level: 22,
    rows: 33,
    slots: [
      { type: 5, owner: 255, slot: 38, model: 7, status: 'active' },
      { type: 5, owner: 255, slot: 39, model: 7, status: 'retired', visit: 2, budget: 96 },
    ],
  })
  const fresh = await context.newPage()
  await fresh.goto(url)
  await fresh
    .getByRole('dialog', { name: 'Main menu', exact: true })
    .getByRole('button', { name: 'Load Game', exact: true })
    .click()
  await bindGame(fresh)
  assert.equal(await fresh.evaluate(() => testScene.world.outcome.level), 22)
  assert.deepEqual(await fresh.evaluate(observeSlots), slots)
  images.loaded = await captureScenery(fresh, output, 'loaded', true)
  assert.equal(images.loaded.atlasSha256, images.before.atlasSha256)
  writeFileSync(join(output, 'orders.json'), JSON.stringify(actions, null, 2) + '\n')
  return { firstFocus, hut, assigned: [...assigned], visits, saved, slots, images }
}
