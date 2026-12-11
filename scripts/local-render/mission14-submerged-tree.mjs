import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { bindGame, showAllMissions, settleOpeningMessages } from '../browser-game.mjs'

export default async function earnedSubmergedTree({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 14', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(
    () => window.testScene.world.flyby.flags & 1 || !window.testScene.world.inputMask
  )
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  const route = await page.evaluate(async () => {
    const { tick, select, command } = await import('/app/model.ts')
    const s = window.testScene,
      w = s.world
    cancelAnimationFrame(s.frame)
    const head = w.shrines.find(h => h.id === 47),
      original = w.trees.find(t => t.id === 43)
    if (
      w.turn > 96 ||
      w.paused ||
      w.inputMask ||
      w.outcome.level !== 14 ||
      w.shots.earthquake !== 0 ||
      head?.uses !== 0 ||
      original?.authoredSlot !== 44 ||
      original.model !== 3
    )
      throw Error('Unexpected opening ' + w.turn)
    while (w.turn < 96) tick(w, 1 / 12)
    select(w, 'brave')
    const braves = [...w.selected]
    if (!command(w, head)) throw Error('Braves cannot worship the linked head')
    select(w, 'shaman')
    const shaman = [...w.selected]
    if (!command(w, { x: 91, z: -67 })) throw Error('Rejected Shaman approach')
    for (let i = 0; i < 10000 && !w.shots.earthquake; i++) tick(w, 1 / 12)
    if (w.shots.earthquake !== 1 || w.giftCounts.earthquake !== 1 || head.uses !== 1)
      throw Error('Failed to earn one Earthquake from the linked head')
    window.testStore.update()
    s.focus(original)
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    return {
      turn: w.turn,
      braves,
      shaman,
      head: head.id,
      uses: head.uses,
      gifts: w.giftCounts.earthquake,
      shots: w.shots.earthquake,
    }
  })
  assert.deepEqual(route.braves, [50, 51, 52, 53, 54, 55])
  assert.deepEqual(route.shaman, [258])
  const setup = await page.evaluate(async () => {
    const { spellTargetError } = await import('/app/model.ts')
    const { nativePosition, supportsFollower } = await import('/app/world-terrain-runtime.ts')
    const s = window.testScene,
      w = s.world
    window.treeRow = (world, id) => {
      const t = world.trees.find(t => t.id === id)
      if (!t) return null
      const p = nativePosition(world, t),
        index = ((p.y >>> 9) & 127) * 128 + ((p.x >>> 9) & 127)
      return {
        id: t.id,
        slot: t.authoredSlot,
        model: t.model,
        x: t.x,
        z: t.z,
        logs: t.logs,
        ground: p.h,
        support: supportsFollower(world, t),
        motion: t.submergence ? { ...t.submergence } : null,
        corners: [0, 1, 128, 129].map(d => world.land.heights[index + d]),
      }
    }
    const aim = { x: 91, z: -67 }
    const rect = s.renderer.domElement.getBoundingClientRect()
    const projected = s.screen(aim)
    const cx = Math.round(rect.left + ((projected.x + 1) * rect.width) / 2)
    const cy = Math.round(rect.top + ((1 - projected.y) * rect.height) / 2)
    const candidates = []
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx,
          y = cy + dy
        const point = s.pick({ clientX: x, clientY: y })
        if (
          !point ||
          document.elementFromPoint(x, y) !== s.renderer.domElement ||
          spellTargetError(w, 'earthquake', point)
        )
          continue
        const delta = Math.hypot(point.x - aim.x, point.z - aim.z)
        if (delta < 0.7) candidates.push({ x, y, point: { x: point.x, z: point.z }, delta })
      }
    const pointer = candidates.sort((a, b) => a.delta - b.delta)[0]
    if (!pointer) throw Error('No castable point on the authored tree cell')
    return { aim, pointer }
  })
  const image = async name => {
    const row = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world,
        tree = w.trees.find(t => t.id === 43)
      s.animate(s.previous)
      cancelAnimationFrame(s.frame)
      const g = s.decorations.children.find(g => g.userData.point?.id === 43)
      if (!tree) {
        if (g) throw Error('Retired tree still has a rendered target')
        return { turn: w.turn, groupId: null, pixels: 0 }
      }
      if (!g?.visible || g.userData.point !== tree)
        throw Error('Live tree 43 has no matching scene group')
      if (
        g.position.y !== tree.submergence.h / 128 ||
        g.userData.nativeTilt !== tree.submergence.tilt ||
        g.userData.nativeRoll !== tree.submergence.roll
      )
        throw Error('Rendered tree pose differs from the original scenery state')
      const gl = s.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info'),
        width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight
      const read = () => {
        s.renderer.render(s.scene, s.camera)
        const pixels = new Uint8Array(width * height * 4)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return pixels
      }
      const original = read()
      let contribution = 0
      try {
        g.visible = false
        const masked = read()
        for (let i = 0; i < masked.length; i += 4)
          if (
            original[i] !== masked[i] ||
            original[i + 1] !== masked[i + 1] ||
            original[i + 2] !== masked[i + 2]
          )
            contribution++
      } finally {
        g.visible = true
        s.renderer.render(s.scene, s.camera)
      }
      return {
        turn: w.turn,
        groupId: g.userData.point.id,
        visible: g.visible,
        meshPosition: g.position.toArray(),
        pixels: contribution,
        viewport: [width, height],
        renderer: gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      }
    })
    await page.screenshot({ path: resolve(output, name + '.png') })
    return row
  }
  const before = await image('supported-tree-43')
  const spells = page.getByRole('button', { name: 'spells', exact: true })
  if ((await spells.getAttribute('aria-pressed')) !== 'true') await spells.click()
  await page.getByRole('button', { name: 'Earthquake, 1 shots', exact: true }).click()
  const prior = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    if (w.mode !== 'earthquake' || w.inputMask || w.paused)
      throw Error('Live Earthquake card is not armed')
    window.noEarthquake = structuredClone(w)
    return {
      turn: w.turn,
      casts: w.stats.cast,
      shots: w.shots.earthquake,
      tree: window.treeRow(w, 43),
      neighbor: window.treeRow(w, 72),
    }
  })
  assert.equal(prior.tree.support, true)
  assert.equal(prior.tree.logs, 4)
  assert.equal(prior.neighbor.support, true)
  await page.mouse.click(setup.pointer.x, setup.pointer.y)
  const admission = await page.evaluate(async prior => {
    const { tick } = await import('/app/model.ts')
    const w = window.testStore.getWorld(),
      c = window.noEarthquake
    const accepted = {
      turn: w.turn,
      casts: w.stats.cast,
      shots: w.shots.earthquake,
      projectiles: w.projectiles.filter(p => p.spell === 'earthquake').map(p => p.id),
    }
    if (
      accepted.turn !== prior.turn ||
      accepted.casts !== prior.casts + 1 ||
      accepted.shots !== prior.shots - 1 ||
      accepted.projectiles.length !== 1
    )
      throw Error('The live click did not spend the earned charge')
    window.sampleSubmergence = world => ({
      turn: world.turn,
      tree: window.treeRow(world, 43),
      neighbor: window.treeRow(world, 72),
      shadow: world.sceneryShadows.has(43),
      shots: world.shots.earthquake,
      casts: world.stats.cast,
    })
    window.visitSubmergence = (world, withControl) => {
      tick(world, 1 / 12)
      if (withControl) {
        tick(c, 1 / 12)
        const control = window.treeRow(c, 43)
        const neighbor = window.treeRow(world, 72)
        if (
          world.turn !== c.turn ||
          c.stats.cast !== prior.casts ||
          c.shots.earthquake !== prior.shots ||
          !control?.support ||
          control.ground !== 23 ||
          control.logs !== 4 ||
          !neighbor?.support ||
          neighbor.logs !== 4
        )
          throw Error('Control divergence at ' + world.turn)
      }
      return window.sampleSubmergence(world)
    }
    let loss, orientation
    const descent = []
    for (let i = 0; i < 160; i++) {
      const row = window.visitSubmergence(w, true)
      orientation ??= w.effects.find(f => f.earthquake)?.earthquake.orientation
      if (!row.tree?.support && !loss) loss = row
      if (row.tree?.motion?.state !== 2) continue
      descent.push(row)
      if (row.tree.motion.h === -64) return { accepted, orientation, loss, descent }
    }
    throw Error('The unsupported model-3 tree never descended to height −64')
  }, prior)
  assert.equal(admission.orientation, 2)
  assert.equal(admission.loss.tree.ground, 0)
  assert.deepEqual(admission.loss.tree.motion, { state: 1, h: 0, dirty: false, tilt: 0, roll: 0 })
  assert.deepEqual(admission.loss.tree.corners, [0, 0, 0, 0])
  assert.deepEqual(
    admission.descent.map(row => row.tree.motion.h),
    [0, -16, -32, -48, -64]
  )
  assert.equal(admission.descent[0].turn, admission.loss.turn + 1)
  assert.equal(admission.descent[1].tree.motion.tilt, 16)
  assert.equal(admission.descent[1].tree.motion.roll, 0)
  assert.ok(admission.descent.every(row => row.tree.logs === 4 && !row.tree.support))
  const sinking = await image('sinking-tree-43')
  assert.ok(before.pixels > 0 && sinking.pixels > 0)
  const saved = admission.descent.at(-1)
  const settings = page.getByRole('button', { name: 'Game settings', exact: true })
  const menu = page.locator('dialog[data-original-pause-menu]')
  const button = name => menu.getByRole('button', { name, exact: true })
  await settings.click()
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
  const disk = await page.evaluate(async () => {
    const db = await new Promise((ok, fail) => {
      const request = indexedDB.open('populous-new-dawn')
      request.onsuccess = () => ok(request.result)
      request.onerror = () => fail(request.error)
    })
    try {
      const tx = db.transaction('checkpoints', 'readonly')
      const request = tx.objectStore('checkpoints').get('latest')
      const record = await new Promise((ok, fail) => {
        tx.oncomplete = () => ok(request.result)
        tx.onabort = () => fail(tx.error)
      })
      return window.sampleSubmergence(record.world)
    } finally {
      db.close()
    }
  })
  assert.deepEqual(disk, saved)
  await button('Back').click()
  await button('Continue Game').click()
  const continuation = await page.evaluate(() => {
    const w = window.testStore.getWorld(),
      rows = []
    for (let i = 0; i < 40; i++) {
      const row = window.visitSubmergence(w, true)
      rows.push(row)
      if (!row.tree) return rows
    }
    throw Error('Tree did not retire at the native cutoff')
  })
  const live = [...admission.descent, ...continuation.slice(0, -1)]
  assert.deepEqual(
    live.map(row => row.tree.motion.h),
    Array.from({ length: 32 }, (_, i) => 0 - 16 * i)
  )
  assert.ok(live.every(row => row.tree.id === 43 && row.tree.slot === 44 && row.tree.logs === 4))
  const retired = continuation.at(-1)
  assert.equal(retired.turn, live[0].turn + 32)
  assert.equal(retired.shadow, false)
  const after = await image('retired-tree-43')
  assert.equal(after.groupId, null)
  const expected = [saved, ...continuation]
  await page.evaluate(length => {
    const store = window.testStore,
      before = store.getWorld()
    const unsubscribe = store.subscribe(() => {
      const loaded = store.getWorld()
      if (loaded === before) return
      unsubscribe()
      const rows = [window.sampleSubmergence(loaded)]
      queueMicrotask(() => {
        try {
          if (loaded.paused) throw Error('Loaded game did not resume')
          while (rows.length < length) rows.push(window.visitSubmergence(loaded, false))
          window.treeReload = { rows }
        } catch (error) {
          window.treeReload = { error: String(error) }
        }
      })
    })
  }, expected.length)
  await settings.click()
  await button('Load Game').click()
  await button('Load checkpoint').click()
  await page.waitForFunction(() => window.treeReload)
  const loaded = await page.evaluate(() => window.treeReload)
  assert.equal(loaded.error, undefined)
  assert.deepEqual(loaded.rows, expected)
  const control = await page.evaluate(() => window.treeRow(window.noEarthquake, 43))
  assert.equal(control.logs, 4)
  assert.equal(control.support, true)
  const report = {
    route,
    setup,
    prior,
    admission,
    saved,
    disk,
    continuation,
    loaded,
    control,
    images: { before, sinking, after },
  }
  writeFileSync(resolve(output, 'earned-earthquake.json'), JSON.stringify(report, null, 2))
  return report
}
