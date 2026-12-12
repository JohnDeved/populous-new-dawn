import { bindGame, openGame, settleOpeningMessages } from './browser-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
// Stock Mission 14, with a controlled camera and simulation clock. The
// spell, inspection and checkpoint actions all use the rendered controls.
const output = process.argv[2]
assert.ok(output, 'Supply an output directory for the canvases and trace')
mkdirSync(output, { recursive: true })
async function terrainClickPoint(page, point) {
  return page.evaluate(point => {
    const scene = window.testScene
    scene.focus(point)
    for (let frame = 0; scene.cameraMotion.active && frame < 64; frame++)
      scene.updateCameraMotion(1 / 24)
    scene.onChange()
    scene.renderer.render(scene.scene, scene.camera)
    const p = scene.screen(point),
      r = scene.container.getBoundingClientRect()
    const x = r.left + ((p.x + 1) * r.width) / 2,
      y = r.top + ((1 - p.y) * r.height) / 2
    const event = { clientX: x, clientY: y },
      picked = scene.pick(event)
    if (
      document.elementFromPoint(x, y) !== scene.renderer.domElement ||
      scene.pickUnit(event) ||
      scene.pickWorldObject(event) ||
      !picked ||
      Math.hypot(picked.x - point.x, picked.z - point.z) >= 2
    )
      throw new Error('Expected exposed terrain')
    return { x, y, picked }
  }, point)
}

const browser = await chromium.launch({ headless: true })
try {
  const game = await openGame(browser, 14),
    { page } = game
  page.setDefaultTimeout(30000)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.evaluate(() => {
    const s = window.testScene
    cancelAnimationFrame(s.frame)
    s.world.speed = 0
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
  })
  await page.getByRole('button', { name: 'Select shaman', exact: true }).click()
  await page.locator('.dock-tabs').getByRole('button', { name: 'spells', exact: true }).click()
  const card = page.getByRole('button', { name: /^Swamp,/ })

  await card.click({ button: 'right', modifiers: ['Control'] })
  const charge = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world,
      { tick } = await import('/app/model.ts')
    for (let i = 0; i < 6500 && !w.shots.swamp; i++) tick(w, 1 / 12)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    return [w.turn, w.shots.swamp]
  })
  console.log('charged', JSON.stringify(charge))
  assert.ok(charge[1])
  const target = await terrainClickPoint(page, { x: 87, z: -33 })
  console.log('target', JSON.stringify(target))
  await card.click()
  await page.mouse.click(target.x, target.y)
  const trap = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world,
      { tick } = await import('/app/model.ts')
    for (let i = 0; i < 140 && !w.effects.find(f => f.swamp); i++) tick(w, 1 / 12)
    for (let i = 0; i < 5; i++) tick(w, 1 / 12)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    const f = w.effects.find(f => f.swamp)
    return f && { x: f.x, z: f.z, id: f.id, swamp: f.swamp, turn: w.turn }
  })
  console.log('trap', JSON.stringify(trap))
  assert.equal(trap.swamp.tribe, 0)
  await page.keyboard.press('Escape')
  const point = await terrainClickPoint(page, { x: trap.x - 2, z: trap.z })
  console.log('inspect', JSON.stringify(point))
  await page.mouse.move(point.x, point.y)
  await page.mouse.down({ button: 'right' })
  const read = async n =>
    page.evaluate(n => {
      const s = window.testScene,
        w = s.world,
        f = w.effects.find(f => f.swamp)
      for (let i = 0; i < n; i++) {
        s.animate(s.previous + 50)
        cancelAnimationFrame(s.frame)
      }
      return {
        t: w.turn,
        selected: w.selected,
        mode: w.mode,
        mask: w.inputMask,
        paused: w.paused,
        inspected: s.objectPanels.inspected,
        panels: [...s.objectPanels.panels].map(([id, p]) => [
          id,
          p.kind,
          p.offset,
          p.phase,
          p.element.hidden,
          p.element.getAttribute('aria-label'),
          p.canvas.width,
          p.canvas.height,
        ]),
        kills: f?.swamp.kills,
        remaining: f?.swamp.remaining,
      }
    }, n)
  const held = await read(12)
  console.log('held', JSON.stringify(held))
  const displayed = await page.evaluate(
    id => window.testScene.objectPanels.panels.get(id)?.canvas.toDataURL().split(',')[1],
    trap.id
  )
  await page.screenshot({ path: join(output, 'held.png') })
  await page.mouse.up({ button: 'right' })
  const released = await read(2)
  await page.mouse.move(1100, 300)
  const expired = await read(36)
  const frames = await page.evaluate(async () => {
    const { swampPanel } = await import('/app/swamp-panel.ts'),
      { paintPanel } = await import('/app/training-panel.ts')
    const atlas = new Image()
    atlas.src = '/original/hud.png'
    await atlas.decode()
    return Array.from({ length: 11 }, (_, kills) => {
      const canvas = document.createElement('canvas'),
        result = swampPanel(kills)
      paintPanel(canvas, atlas, result)
      return { kills, png: canvas.toDataURL().split(',')[1] }
    })
  })
  writeFileSync(join(output, 'pixels.json'), JSON.stringify(frames))
  const trace = { charge, target, trap, point, held, released, expired, errors: game.errors }
  writeFileSync(join(output, 'trace.json'), JSON.stringify(trace))

  assert.deepEqual(game.errors, [])
  assert.deepEqual(held.selected, [])
  assert.equal(held.mode, null)
  assert.equal(held.mask, 0)
  assert.equal(held.paused, false)
  assert.equal(trap.swamp.kills, 4)
  assert.equal(held.inspected, trap.id)
  assert.equal(displayed, frames[trap.swamp.kills].png)
  assert.deepEqual(held.panels, [
    [trap.id, 'swamp', 0, 1, false, 'Swamp, 6 of 10 uses remaining', 96, 90],
  ])
  assert.equal(released.inspected, null)
  assert.deepEqual(expired.panels, [])
  assert.equal(expired.remaining, trap.swamp.remaining)
  const advance = async count =>
    page.evaluate(async count => {
      const s = window.testScene,
        w = s.world,
        { tick } = await import('/app/model.ts')
      const row = () => ({ turn: w.turn, ...w.effects.find(f => f.swamp)?.swamp })
      const visits = [row()]
      for (let i = 0; i < count; i++) {
        tick(w, 1 / 12)
        visits.push(row())
      }
      s.onChange()
      s.animate(s.previous)
      cancelAnimationFrame(s.frame)
      return visits
    }, count)
  const button = (locator, name) => locator.getByRole('button', { name, exact: true })
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  await button(page, 'Menu').click()
  await button(menu, 'Save Game').click()
  await button(menu, 'Save checkpoint').click()
  await page.waitForFunction(async () => {
    const db = await new Promise((ok, fail) => {
      const r = indexedDB.open('populous-new-dawn', 1)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
    const saved = await new Promise((ok, fail) => {
      const r = db.transaction('checkpoints', 'readonly').objectStore('checkpoints').get('latest')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
    db.close()
    return saved?.world?.effects.find(f => f.swamp)?.swamp?.kills === 4
  })
  console.log('persisted')
  await button(menu, 'Back').click()
  await button(menu, 'Continue Game').click()
  await menu.waitFor({ state: 'hidden' })
  const control = await advance(4)
  assert.equal(control.at(-1).remaining, trap.swamp.remaining - 4)
  await button(page, 'Menu').click()
  await button(menu, 'Load Game').click()
  await button(menu, 'Load checkpoint').click()
  await menu.waitFor({ state: 'hidden' })
  await bindGame(page)
  await page.waitForFunction(
    () => window.testSceneRef.current?.world === window.testStore.getWorld()
  )
  await page.evaluate(() => {
    window.testScene = window.testSceneRef.current
    cancelAnimationFrame(window.testScene.frame)
  })

  const restored = await read(1)
  assert.deepEqual(restored.panels, [])
  const second = await advance(4)

  assert.deepEqual(second, control)
  const again = await terrainClickPoint(page, { x: trap.x - 2, z: trap.z })
  await page.mouse.move(again.x, again.y)
  await page.mouse.down({ button: 'right' })
  const reheld = await read(12)
  await page.mouse.up({ button: 'right' })
  console.log('reheld', JSON.stringify(reheld))
  assert.deepEqual(reheld.panels, held.panels)
  await page.mouse.move(1100, 300)
  await read(36)
  await page.keyboard.down('Shift')
  await page.mouse.click(again.x, again.y, { button: 'right' })
  await page.keyboard.up('Shift')
  const removed = await read(1)
  assert.equal(removed.remaining, 0)
  assert.deepEqual(removed.panels, [])
  assert.deepEqual(game.errors, [])
  writeFileSync(
    join(output, 'continuation.json'),
    JSON.stringify({ control, restored, second, again, reheld, removed })
  )
} finally {
  await browser.close()
}
