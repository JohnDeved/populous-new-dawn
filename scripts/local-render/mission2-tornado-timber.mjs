import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { bindGame, showAllMissions, settleOpeningMessages } from '../browser-game.mjs'

async function earnAndApproach() {
  const { select, command, tick, spellTargetError } = await import('/app/model.ts')
  const w = window.testStore.getWorld()
  const bridge = w.shrines.find(head => head.kind === 'bridgeEffect')
  const head = w.shrines.find(head => head.kind === 'tornado')
  const target = w.buildings.find(
    b =>
      b.team === 'green' &&
      b.kind === 'hut' &&
      Math.hypot(b.x - 103.1171875, b.z - 117.0703125) < 0.1
  )
  if (head.id !== 56 || !target || w.shots.tornado !== 0)
    throw Error('Unexpected Mission 2 opening')
  const until = (ready, budget, label) => {
    for (let i = 0; i < budget && !ready(); i++) tick(w, 1 / 12)
    if (!ready()) throw Error(label + ' failed at turn ' + w.turn)
  }
  const order = (kind, point) => {
    select(w, kind)
    if (!command(w, point)) throw Error('Failed ' + kind + ' order at ' + w.turn)
  }
  until(() => w.turn >= 122, 200, 'Opening')
  order('shaman', bridge)
  until(() => bridge.uses === 1, 3000, 'Bridge worship')
  until(() => !w.effects.some(fx => fx.kind === 'bridge'), 1000, 'Bridge completion')
  order('shaman', head)
  until(() => w.messages.slots.some(m => m?.stringId === 644), 3000, 'Tornado guidance')
  order('brave', head)
  until(() => w.shots.tornado > 0, 3000, 'Earned Tornado')
  const earned = { turn: w.turn, stock: w.shots.tornado, uses: head.uses, head: head.id }
  if (!earned.uses) throw Error('Tornado stock preceded worship')
  order('shaman', { x: target.x, z: target.z + 8 })
  until(() => !spellTargetError(w, 'tornado', target), 3000, 'Shaman enters casting range')
  for (let i = 0; i < 8; i++) tick(w, 1 / 12)
  window.testStore.update()
  return {
    earned,
    building: { id: target.id, x: target.x, z: target.z, hp: target.hp },
    turn: w.turn,
  }
}

async function castAt(page, point, alignedTurn) {
  const target = await page.evaluate(
    async ({ point: building, alignedTurn }) => {
      const s = window.testScene,
        w = s.world
      const { tick, spellTargetError } = await import('/app/model.ts')
      // Hold the frame clock and explicitly render samples so short-lived fragments are observable.
      cancelAnimationFrame(s.frame)
      if (alignedTurn && w.turn > alignedTurn)
        throw Error('Mission opening passed the comparison turn: ' + w.turn)
      while (alignedTurn && w.turn < alignedTurn) tick(w, 1 / 12)
      s.focus(building)
      s.animate(s.previous)
      cancelAnimationFrame(s.frame)
      const p = s.screen(building),
        box = s.renderer.domElement.getBoundingClientRect()
      const centerX = Math.round(box.left + ((p.x + 1) * box.width) / 2)
      const centerY = Math.round(box.top + ((1 - p.y) * box.height) / 2)
      const candidates = []
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const x = centerX + dx,
            y = centerY + dy,
            point = s.pick({ clientX: x, clientY: y })
          if (
            !point ||
            document.elementFromPoint(x, y) !== s.renderer.domElement ||
            spellTargetError(w, 'tornado', point)
          )
            continue
          candidates.push({
            x,
            y,
            point,
            offset: Math.hypot(point.x - building.x, point.z - building.z),
          })
        }
      const pointer = candidates.sort((a, b) => a.offset - b.offset)[0]
      if (!pointer || pointer.offset > 1)
        throw Error('No castable canvas point near intended target')
      return pointer
    },
    { point, alignedTurn }
  )
  const spells = page.getByRole('button', { name: 'spells', exact: true })
  if ((await spells.getAttribute('aria-pressed')) !== 'true') await spells.click()
  await page.getByRole('button', { name: /^Tornado, / }).click()
  const before = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    if (w.mode !== 'tornado' || w.paused || w.inputMask)
      throw Error('HUD failed to arm the earned spell')

    const s = window.testScene,
      gl = s.renderer.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      turn: w.turn,
      shots: w.shots.tornado,
      casts: w.stats.cast,
      size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    }
  })
  await page.mouse.click(target.x, target.y)
  const cast = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    return {
      turn: w.turn,
      shots: w.shots.tornado,
      casts: w.stats.cast,
      projectiles: w.projectiles.filter(p => p.spell === 'tornado').map(p => p.id),
    }
  })
  assert.equal(cast.casts, before.casts + 1)
  assert.equal(cast.turn, before.turn)
  assert.equal(cast.shots, before.shots - 1)
  assert.equal(cast.projectiles.length, 1)
  return { target, before, cast }
}

export default async function missionTwoTornadoTimber({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 2', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(
    () => window.testScene.world.flyby.flags & 1 || !window.testScene.world.inputMask
  )
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  const route = await page.evaluate(earnAndApproach)
  // Complete any authored cinematic through its normal interaction before the cast.
  const skip = page.locator('.skip-introduction')
  if (await skip.isVisible()) await skip.click()
  await page.waitForFunction(() => !window.testStore.getWorld().inputMask)
  await settleOpeningMessages(page)
  if (await resume.isVisible()) await resume.click()

  const first = await castAt(page, route.building, 1800)
  const target = await page.evaluate(async building => {
    const w = window.testStore.getWorld(),
      { select, command, spellTargetError, tick } = await import('/app/model.ts')
    const hut = w.buildings.find(b => b.id === building.id),
      known = new Set(w.trees.map(t => t.id))
    const until = (ready, budget, label) => {
      for (let i = 0; i < budget && !ready(); i++) tick(w, 1 / 12)
      if (!ready()) throw Error(label + ' at ' + w.turn)
    }
    until(() => hut.hp < building.hp, 260, 'First cast missed hut')
    const impactTurn = w.turn,
      hutHp = hut.hp
    const drops = w.trees.filter(
      t => !known.has(t.id) && t.model === 11 && t.logs > 0 && t.sceneryBirth === 'loose-log'
    )
    if (drops.length !== 1) throw Error('Ambiguous first-hit loose log: ' + JSON.stringify(drops))
    const [tree] = drops
    until(
      () => !w.effects.some(f => f.tornado) && !w.projectiles.some(p => p.spell === 'tornado'),
      300,
      'First Tornado still active'
    )
    const clearTurn = w.turn
    if (!tree.logs || !w.shots.tornado) throw Error('Second cast lacks earned stock or a live log')
    if (spellTargetError(w, 'tornado', tree)) {
      select(w, 'shaman')
      if (!command(w, { x: tree.x, z: tree.z + 8 })) throw Error('Rejected second approach order')
      until(() => !spellTargetError(w, 'tornado', tree), 700, 'Second approach failed')
    }
    window.testStore.update()
    window.timberControl = structuredClone(w)
    return {
      id: tree.id,
      x: tree.x,
      z: tree.z,
      wood: tree.logs,
      hutHp,
      impactTurn,
      clearTurn,
      turn: w.turn,
    }
  }, route.building)
  const second = await castAt(page, target)
  assert.equal(second.before.turn, target.turn)

  await page.evaluate(async id => {
    const { tick } = await import('/app/model.ts')
    window.timberSample = w => {
      const tree = w.trees.find(t => t.id === id)
      if (!tree) throw Error('Original timber disappeared on turn ' + w.turn)
      return {
        turn: w.turn,
        id,
        wood: tree.logs,
        position: [tree.x, tree.z],
        flags4: tree.flags4 ?? 0,
        motion: structuredClone(tree.timberMotion ?? null),
        shots: w.shots.tornado,
        casts: w.stats.cast,
        ownerLive: w.effects.some(f => f.tornado && f.id === tree.timberMotion?.tornadoId),
      }
    }
    window.timberVisit = (w, withControl) => {
      tick(w, 1 / 12)
      if (withControl) {
        const c = window.timberControl
        tick(c, 1 / 12)
        const sample = window.timberSample(c)
        if (
          c.turn !== w.turn ||
          !sample.wood ||
          sample.motion?.tornadoId !== undefined ||
          sample.flags4 & 0x400
        )
          throw Error('First-cast-only control left ground at turn ' + c.turn)
      }
      return window.timberSample(w)
    }
  }, target.id)
  const until = phase =>
    page.evaluate(phase => {
      const w = window.testStore.getWorld(),
        trace = []
      for (let i = 0; i < 300; i++) {
        const row = window.timberVisit(w, true)
        trace.push(row)
        const m = row.motion
        if (phase === 'carry' && row.ownerLive && m.flags2 & 0x4000 && m.phase === 7) return trace
        if (
          phase === 'flight' &&
          m &&
          !row.ownerLive &&
          m.tornadoId === undefined &&
          row.flags4 & 0x400 &&
          (m.flags2 & 0x82000) === 0x82000
        )
          return trace
        if (phase === 'land' && m && !(row.flags4 & 0x400) && row.wood > 0 && m.phase === 0)
          return trace
      }
      throw Error('No ' + phase + ' sample at ' + w.turn)
    }, phase)
  const capture = async label => {
    const observation = await page.evaluate(id => {
      const s = window.testScene,
        w = s.world,
        tree = w.trees.find(t => t.id === id),
        m = tree.timberMotion
      s.animate(s.previous)
      cancelAnimationFrame(s.frame)
      const group = s.decorations.children.find(g => g.userData.point?.id === id)
      if (!group?.visible) throw Error('Missing live log decoration')
      const mesh = group.position.toArray()
      if (mesh[0] !== tree.x || mesh[2] !== tree.z || mesh[1] !== m.h / 128)
        throw Error(
          'Native log and rendered pose disagree: ' +
            JSON.stringify({ mesh, x: tree.x, z: tree.z, h: m.h })
        )
      const p = s.screen(tree, m.h / 45),
        bounds = Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1
      const renderer = s.renderer,
        gl = renderer.getContext(),
        width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight
      const read = () => {
        renderer.render(s.scene, s.camera)
        const pixels = new Uint8Array(width * height * 4)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return pixels
      }
      let visiblePixels = 0
      const before = read()
      try {
        group.visible = false
        const masked = read()
        for (let i = 0; i < masked.length; i += 4)
          if (
            before[i] !== masked[i] ||
            before[i + 1] !== masked[i + 1] ||
            before[i + 2] !== masked[i + 2]
          )
            visiblePixels++
      } finally {
        group.visible = true
        renderer.render(s.scene, s.camera)
      }
      if (!visiblePixels || !bounds)
        throw Error('Loose log has no visible in-bounds pixels at ' + w.turn)
      return {
        turn: w.turn,
        mesh,
        inBounds: bounds,
        projected: [p.x, p.y],
        visiblePixels,
      }
    }, target.id)
    if (observation.inBounds) await page.screenshot({ path: resolve(output, label + '.png') })
    return observation
  }
  const toCarry = await until('carry'),
    saved = toCarry.at(-1),
    carryImage = await capture('carried')
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  const menu = page.locator('dialog[data-original-pause-menu]')
  const row = name => menu.getByRole('button', { name, exact: true })
  await settings.click()
  await row('Save Game').click()
  await row('Save checkpoint').click()
  await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
  const disk = await page.evaluate(async () => {
    const db = await new Promise((ok, fail) => {
      const r = indexedDB.open('populous-new-dawn')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
    try {
      const tx = db.transaction('checkpoints', 'readonly'),
        req = tx.objectStore('checkpoints').get('latest')
      const record = await new Promise((ok, fail) => {
        tx.oncomplete = () => ok(req.result)
        tx.onabort = () => fail(tx.error)
      })
      return window.timberSample(record.world)
    } finally {
      db.close()
    }
  })
  assert.deepEqual(disk, saved)
  await row('Back').click()
  await row('Continue Game').click()
  const toFlight = await until('flight'),
    flightImage = await capture('released')
  const toLand = await until('land'),
    landImage = await capture('landed')
  const control = await page.evaluate(() => window.timberSample(window.timberControl))
  assert.deepEqual(control.position, [target.x, target.z])
  assert.equal(control.wood, target.wood)
  assert.equal(control.casts, first.cast.casts)
  assert.equal(control.turn, toLand.at(-1).turn)
  const expected = [saved, ...toFlight, ...toLand]
  // The synchronous store subscription records the true Load boundary. Sample the live
  // replacement in the same event-loop turn after the menu resumes its clock, before RAF.
  await page.evaluate(n => {
    const store = window.testStore,
      old = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const w = store.getWorld()
      if (w === old) return
      unsubscribe()
      const trace = [window.timberSample(w)]
      queueMicrotask(() => {
        try {
          if (w.paused) throw Error('Menu Load did not resume the clock')
          for (let i = 1; i < n; i++) trace.push(window.timberVisit(w, false))
          window.timberReload = { trace }
        } catch (error) {
          window.timberReload = { error: String(error) }
        }
      })
    })
  }, expected.length)
  await settings.click()
  await row('Load Game').click()
  await row('Load checkpoint').click()
  await page.waitForFunction(() => window.timberReload)
  const loaded = await page.evaluate(() => window.timberReload)
  assert.equal(loaded.error, undefined)
  assert.deepEqual(loaded.trace, expected)
  return {
    route,
    first,
    target,
    second,
    acquisition: toCarry.find(r => r.ownerLive),
    saved,
    disk,
    toFlight,
    toLand,
    control,
    loaded,
    images: { carry: carryImage, flight: flightImage, land: landImage },
  }
}
