import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { bindGame, settleOpeningMessages, showAllMissions } from '../browser-game.mjs'

// The pointer selects the Brave and orders the harvest. Advance complete World turns
// between observations so the 15-minute wait fits in the local browser check.
export default async function timberExpiry({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(
    () => window.testScene.world.flyby.flags & 1 || !window.testScene.world.inputMask
  )
  await settleOpeningMessages(page)
  const targets = await page.evaluate(async () => {
    const scene = window.testScene,
      w = scene.world
    w.speed = 0
    const { tick } = await import('/app/model.ts')
    if (w.turn < 96) tick(w, (96 - w.turn) / 12)
    const tree = w.trees.find(t => t.x === 3 && t.z === 25 && t.model === 1)
    const braves = w.units.filter(u => u.team === 'blue' && u.kind === 'brave')
    scene.focus(tree)
    const gl = scene.renderer.getContext(),
      debug = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      tree: tree.id,
      braves: braves.map(u => u.id),
      renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      viewport: [window.innerWidth, window.innerHeight],
    }
  })
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
  async function clickObject(ids) {
    const hit = await page.evaluate(ids => {
      const s = window.testScene,
        canvas = s.renderer.domElement,
        rect = canvas.getBoundingClientRect()
      for (const id of ids) {
        const unit = s.world.units.find(u => u.id === id)
        const p = unit ? s.unitScreen(id) : s.screen(s.world.trees.find(t => t.id === id))
        if (!p) continue
        const x = rect.left + ((p.x + 1) * rect.width) / 2,
          y = rect.top + ((1 - p.y) * rect.height) / 2
        for (let dy = 0; dy >= -110; dy -= 2) {
          for (let dx = -24; dx <= 24; dx += 2) {
            const point = { clientX: x + dx, clientY: y + dy }
            if (
              document.elementFromPoint(point.clientX, point.clientY) === canvas &&
              s.picking.pick(point) === id
            )
              return { x: point.clientX, y: point.clientY, id }
          }
        }
      }
    }, ids)
    assert.ok(hit, `No exposed render pick for ${ids}`)
    await page.mouse.click(hit.x, hit.y)
    return hit.id
  }
  const brave = await clickObject(targets.braves)
  assert.deepEqual(await page.evaluate(() => window.testScene.world.selected), [brave])
  await clickObject([targets.tree])
  const log = await page.evaluate(
    async ({ brave, tree }) => {
      const w = window.testScene.world,
        actor = w.units.find(u => u.id === brave)
      if (actor.tree !== tree) throw Error('Pointer did not issue the harvest order')
      const { tick } = await import('/app/model.ts')
      const known = new Set(w.trees.map(t => t.id))
      for (let visit = 0; visit < 240; visit++) {
        tick(w, 1 / 12)
        const drop = w.trees.find(
          t => !known.has(t.id) && t.model === 11 && t.x === 3 && t.z === 25
        )
        if (drop) return { id: drop.id, birth: w.turn }
      }
      throw Error('The Brave never dropped the harvested log')
    },
    { brave, tree: targets.tree }
  )
  const observe = visits =>
    page.evaluate(
      async ({ visits, id }) => {
        const s = window.testScene,
          { tick } = await import('/app/model.ts')
        for (let i = 0; i < visits; i++) tick(s.world, 1 / 12)
        const tree = s.world.trees.find(t => t.id === id)
        cancelAnimationFrame(s.frame)
        s.animate(performance.now())
        return {
          turn: s.world.turn,
          present: !!tree,
          logs: tree?.logs ?? 0,
          visible: s.decorations.children.some(g => g.visible && g.userData.point?.id === id),
          status: s.world.status,
        }
      },
      { visits, id: log.id }
    )
  const before = await observe(10799)
  assert.deepEqual(before, {
    turn: log.birth + 10799,
    present: true,
    logs: 1,
    visible: true,
    status: 'playing',
  })
  await page.screenshot({ path: resolve(output, 'last-active.png') })
  const after = await observe(1)
  assert.deepEqual(after, {
    turn: log.birth + 10800,
    present: false,
    logs: 0,
    visible: false,
    status: 'playing',
  })
  await page.screenshot({ path: resolve(output, 'retired.png') })
  return {
    brave,
    sourceTree: targets.tree,
    log,
    before,
    after,
    renderer: targets.renderer,
    viewport: targets.viewport,
  }
}
