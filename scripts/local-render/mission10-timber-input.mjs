import assert from 'node:assert/strict'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'

export async function openMission10(page) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 10', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => !testScene.world.paused && !testScene.world.inputMask)
}

export async function queueMission10Trees(page) {
  async function pick(id, isUnit) {
    const hit = await page.evaluate(
      async ({ id, isUnit }) => {
        const s = testScene,
          w = s.world,
          obj = (isUnit ? w.units : w.trees).find(o => o.id === id)
        s.focus(obj)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const rect = s.renderer.domElement.getBoundingClientRect(),
          screen = s.screen(obj)
        const good = (x, y) => {
          const e = { clientX: x, clientY: y }
          return (
            document.elementFromPoint(x, y) === s.renderer.domElement &&
            (isUnit
              ? s.pickUnit(e)?.id === id || s.picking.pickPerson(e) === id
              : !s.pickUnit(e) && s.picking.pick(e) === id)
          )
        }
        if (!isUnit) {
          const mesh = s.decorations.children.find(g => g.userData.point === obj)?.children[0]
          if (mesh)
            for (const face of s.picking
              .model(mesh, 'm10-prequeued-' + w.turn)
              .filter(f => f.kind === 'model')) {
              const x = rect.left + Math.trunc(face.points.reduce((n, p) => n + p.x, 0) / 3),
                y = rect.top + Math.trunc(face.points.reduce((n, p) => n + p.y, 0) / 3)
              if (good(x, y)) return { x, y, id, turn: w.turn }
            }
        }
        const cx = rect.left + ((screen.x + 1) * rect.width) / 2,
          cy = rect.top + ((1 - screen.y) * rect.height) / 2
        for (let radius = 0; radius < 85; radius += 2)
          for (let k = 0; k < 32; k++) {
            const x = Math.round(cx + radius * Math.cos((k * Math.PI) / 16)),
              y = Math.round(cy + radius * Math.sin((k * Math.PI) / 16))
            if (good(x, y)) return { x, y, id, turn: w.turn }
          }
        throw Error('Cannot pick ' + id + ' turn ' + w.turn)
      },
      { id, isUnit }
    )
    if (!isUnit) await page.keyboard.down('Control')
    try {
      await page.mouse.click(hit.x, hit.y)
    } finally {
      if (!isUnit) await page.keyboard.up('Control')
    }
    return hit
  }
  const picked = []
  for (const id of [108, 109]) {
    if (!(await page.evaluate(() => testScene.world.selected.includes(120))))
      picked.push(await pick(120, true))
    assert.deepEqual(await page.evaluate(() => testScene.world.selected), [120])
    picked.push(await pick(id, false))
    const orders = await page.evaluate(() => {
      const u = testScene.world.units.find(u => u.id === 120)
      return u.native.commands.filter(Boolean)
    })
    assert.equal(orders.length, id === 108 ? 1 : 2)
  }
  const orders = await page.evaluate(() => {
    const w = testScene.world,
      u = w.units.find(u => u.id === 120)
    m10Trace.orderIds = u.native.commands.filter(Boolean)
    return m10Trace.orderIds.map(id => ({ id, model: w.buildingOrders.records[id].model }))
  })
  assert.deepEqual(
    orders.map(o => o.model),
    [7, 7]
  )
  await page.keyboard.press('Escape')
  return { picked, orders, pick }
}
