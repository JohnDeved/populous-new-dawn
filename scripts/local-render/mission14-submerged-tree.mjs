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
    const { cast, spellTargetError, tick } = await import('/app/model.ts')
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
        corners: [0, 1, 128, 129].map(d => world.land.heights[index + d]),
      }
    }
    const rect = s.renderer.domElement.getBoundingClientRect(),
      probes = []
    for (const aim of [
      { x: 91, z: -67 },
      { x: 91, z: -71 },
      { x: 95, z: -67 },
    ]) {
      const projected = s.screen(aim),
        cx = Math.round(rect.left + ((projected.x + 1) * rect.width) / 2),
        cy = Math.round(rect.top + ((1 - projected.y) * rect.height) / 2),
        candidates = []
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx,
            y = cy + dy,
            p = s.pick({ clientX: x, clientY: y })
          if (
            !p ||
            document.elementFromPoint(x, y) !== s.renderer.domElement ||
            spellTargetError(w, 'earthquake', p)
          )
            continue
          const delta = Math.hypot(p.x - aim.x, p.z - aim.z)
          if (delta < 0.7) candidates.push({ x, y, point: { x: p.x, z: p.z }, delta })
        }
      const pointer = candidates.sort((a, b) => a.delta - b.delta)[0]
      if (!pointer) continue
      // Forecast only the aim on an isolated copy using its genuinely earned charge.
      // The playable world is still uncast when this helper returns.
      const probe = structuredClone(w)
      if (!cast(probe, 'earthquake', pointer.point)) continue
      let orientation
      for (let i = 0; i < 100; i++) {
        tick(probe, 1 / 12)
        orientation ??= probe.effects.find(f => f.earthquake)?.earthquake.orientation
        const t = probe.trees.find(t => t.id === 43)
        if (t && !supportsFollower(probe, t)) {
          const control = probe.trees.find(t => t.id === 72)
          if (control && supportsFollower(probe, control))
            return { aim, pointer, orientation, forecastLoss: probe.turn, priorProbes: probes }
        }
      }
      probes.push({ aim, pointer, orientation })
    }
    throw Error('No earned legal pointer cast submerges target 43: ' + JSON.stringify(probes))
  })
  const image = async name => {
    const row = await page.evaluate(() => {
      const s = window.testScene,
        w = s.world,
        tree = w.trees.find(t => t.id === 43)
      s.animate(s.previous)
      cancelAnimationFrame(s.frame)
      const g = s.decorations.children.find(g => g.userData.point === tree)
      if (!g?.visible) throw Error('Tree 43 has no visible scene group')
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
  const result = await page.evaluate(async prior => {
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
      throw Error('Trusted pointer did not spend the earned charge: ' + JSON.stringify(accepted))
    let loss, orientation, previousSupported
    for (let i = 0; i < 180; i++) {
      tick(w, 1 / 12)
      tick(c, 1 / 12)
      const actual = window.treeRow(w, 43),
        control = window.treeRow(c, 43),
        neighbor = window.treeRow(w, 72)
      if (
        w.turn !== c.turn ||
        c.stats.cast !== prior.casts ||
        c.shots.earthquake !== prior.shots ||
        !control?.support ||
        control.logs !== 4 ||
        !neighbor?.support ||
        neighbor.logs !== prior.neighbor.logs
      )
        throw Error('Control divergence at ' + w.turn)
      orientation ??= w.effects.find(f => f.earthquake)?.earthquake.orientation
      if (!actual || actual.slot !== 44 || actual.model !== 3 || actual.logs !== 4)
        throw Error('Baseline no longer retains the four-log authored tree at ' + w.turn)
      if (!actual.support) {
        loss ??= { turn: w.turn, actual, control, neighbor }
        if (w.turn - loss.turn >= 40)
          return {
            accepted,
            orientation,
            previousSupported,
            loss,
            after: { turn: w.turn, actual, control, neighbor },
          }
      } else {
        if (loss) throw Error('Tree regained support before forty visits')
        previousSupported = { turn: w.turn, actual }
      }
    }
    throw Error('Live cast did not produce the 40-visit submerged-tree witness')
  }, prior)
  assert.equal(result.orientation, setup.orientation)
  assert.equal(result.after.actual.ground, 0)
  assert.equal(result.loss.turn, result.previousSupported.turn + 1)
  const after = await image('unsupported-tree-43-plus-40')
  const report = { route, setup, prior, result, images: { before, after } }
  writeFileSync(resolve(output, 'earned-earthquake.json'), JSON.stringify(report, null, 2))
  return report
}
