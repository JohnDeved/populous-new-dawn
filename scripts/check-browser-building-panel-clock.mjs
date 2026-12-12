import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, clearSelectionWithEscape } from './browser-game.mjs'
import { waitForHudTexture } from './hud-texture-readiness.mjs'
const out = process.argv[2]
assert.ok(out)
async function renderedBuildingPoint(page, id) {
  return page.evaluate(id => {
    const s = window.testScene,
      building = s.world.buildings.find(candidate => candidate.id === id)
    if (!building) throw new Error(`Missing building ${id}`)
    s.focus(building)
    s.startGroundView(3)
    for (let i = 0; i < 18; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    s.renderer.render(s.scene, s.camera)
    const p = s.screen(building),
      r = s.renderer.domElement.getBoundingClientRect(),
      cx = r.left + ((p.x + 1) * r.width) / 2,
      cy = r.top + ((1 - p.y) * r.height) / 2
    for (let dy = -140; dy <= 60; dy += 3)
      for (let dx = -90; dx <= 90; dx += 3) {
        const event = { clientX: cx + dx, clientY: cy + dy }
        if (
          document.elementFromPoint(event.clientX, event.clientY) === s.renderer.domElement &&
          s.picking.pick(event) === id
        )
          return { x: event.clientX, y: event.clientY }
      }
    throw new Error(`No ScenePicking point for building ${id}`)
  }, id)
}

const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 1)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await waitForHudTexture(page)
  await clearSelectionWithEscape(page)
  const id = await page.evaluate(
    () =>
      window.testScene.world.buildings.find(
        b => b.kind === 'hut' && b.team === 'blue' && b.progress === 1 && b.hp > 0
      ).id
  )
  const p = await renderedBuildingPoint(page, id)
  console.log({ id, p })
  await page.mouse.move(p.x, p.y)
  await page.waitForFunction(id => window.testScene.hoveredObject === id, id)
  const panel = page.locator('.training-panel:not([hidden])')
  const button = panel.locator('.dismantle-control')
  await button.waitFor({ state: 'visible', timeout: 12000 })
  await page.evaluate(() => cancelAnimationFrame(window.testScene.frame))
  await button.click()
  assert.equal(await button.getAttribute('aria-pressed'), 'true')
  const rows = await checkBlink(page, errors, id)
  await button.click()
  assert.equal(await button.getAttribute('aria-pressed'), 'false')
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.keyboard.press('Space')
  const resumed = await page.evaluate(() => {
    const s = window.testScene
    s.animate(s.previous + 1000 / 12)
    cancelAnimationFrame(s.frame)
    return [s.world.paused, s.world.turn]
  })
  assert.deepEqual(resumed, [false, rows[0].turn + 1])
  assert.deepEqual(errors, [])
  await page.context().close()
  await checkWood(browser)
} finally {
  await browser.close()
}

// A fresh Mission 2 with exhausted timber isolates the missing-wood warning.
async function groundBuildPoint(page, kind, preferred) {
  return page.evaluate(
    async ({ kind, preferred }) => {
      const s = window.testScene,
        { placementError } = await import('/app/model.ts')
      let worldPoint
      for (let radius = 0; radius <= 24 && !worldPoint; radius += 2)
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
          const p = {
            x: preferred.x + Math.cos(angle) * radius,
            z: preferred.z + Math.sin(angle) * radius,
          }
          if (!placementError(s.world, kind, p)) {
            worldPoint = p
            break
          }
        }
      if (!worldPoint) throw new Error(`No valid ${kind} placement`)
      s.focus(worldPoint)
      s.onChange()
      s.renderer.render(s.scene, s.camera)
      const r = s.renderer.domElement.getBoundingClientRect()
      for (let radius = 0; radius <= 12; radius += 2)
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
          const candidate = {
              x: worldPoint.x + Math.cos(angle) * radius,
              z: worldPoint.z + Math.sin(angle) * radius,
            },
            projected = s.screen(candidate),
            event = {
              clientX: r.left + ((projected.x + 1) * r.width) / 2,
              clientY: r.top + ((1 - projected.y) * r.height) / 2,
            },
            picked = s.pick(event)
          if (
            document.elementFromPoint(event.clientX, event.clientY) === s.renderer.domElement &&
            s.picking.pick(event) === null &&
            picked &&
            !placementError(s.world, kind, picked) &&
            Math.hypot(picked.x - candidate.x, picked.z - candidate.z) < 2
          )
            return { x: event.clientX, y: event.clientY }
        }
      throw new Error(`No rendered build point for ${kind}`)
    },
    { kind, preferred }
  )
}

async function checkWood(browser) {
  const { page, errors } = await openGame(browser, 2)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await waitForHudTexture(page)
  const before = await page.evaluate(() => {
    const s = window.testScene
    cancelAnimationFrame(s.frame)
    for (const tree of s.world.trees) tree.logs = 0
    return s.world.buildings.map(b => b.id)
  })
  const target = await groundBuildPoint(page, 'camp', { x: -99, z: -105 })
  await page.getByLabel('Select brave').click({ modifiers: ['Shift'] })
  await page.getByLabel('buildings B', { exact: true }).click()
  await page.getByRole('button', { name: 'Warrior Training Hut, 8 wood', exact: true }).click()
  await page.mouse.click(target.x, target.y)
  const plan = await page.evaluate(async before => {
    const s = window.testScene,
      w = s.world,
      b = w.buildings.find(o => !before.includes(o.id) && o.team === 'blue' && o.kind === 'camp')
    if (!b) throw Error('Missing plan')
    const { tick } = await import('/app/model.ts')
    for (let j = 0; j < 800 && !b.woodUnavailable; j++) {
      tick(w, 1 / 12)
    }
    window.testStore.update()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    return {
      id: b.id,
      warning: !!b.woodUnavailable,
      turn: w.turn,
      progress: b.progress,
      builders: b.builders,
    }
  }, before)
  console.log(plan)
  assert.ok(plan.warning)
  await checkBlink(page, errors, plan.id, plan)
}

async function checkBlink(page, errors, id, plan) {
  const wood = !!plan,
    half = wood ? 4 : 2
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.keyboard.press('Space')
  const rows = []
  for (let i = 0; i < 10; i++) {
    const row = await page.evaluate(
      async ({ id, i, wood }) => {
        const s = window.testScene
        s.animate(s.previous + (i === 0 ? 0 : 1000 / 12))
        cancelAnimationFrame(s.frame)
        const panel = s.buildingPanels.get(id),
          canvas = panel.querySelector('canvas'),
          state = JSON.parse(canvas.dataset.layout),
          button = panel.querySelector('.dismantle-control')
        if (!wood && (!button.offsetWidth || !button.offsetHeight))
          throw Error('Missing button bounds')
        const context = canvas.getContext('2d')
        const data = wood
          ? context.getImageData(0, 0, canvas.width, canvas.height).data
          : context.getImageData(
              parseInt(button.style.left),
              parseInt(button.style.top),
              button.offsetWidth,
              button.offsetHeight
            ).data
        const sha = await crypto.subtle.digest('SHA-256', data)
        return {
          i,
          turn: s.world.turn,
          paused: s.world.paused,
          visible: !panel.hidden,
          active: wood ? state.warning : button.getAttribute('aria-pressed') === 'true',
          phase: state.turn,
          hash: [...new Uint8Array(sha)].map(n => n.toString(16).padStart(2, '0')).join(''),
        }
      },
      { id, i, wood }
    )
    rows.push(row)
    console.log(
      row.i,
      row.turn,
      row.paused,
      row.visible,
      row.active,
      row.phase,
      row.hash.slice(0, 12)
    )
    if (i === 0 || i === half)
      await page.screenshot({ path: out + (wood ? '/wood-' : '/hut-') + i + '.png' })
  }
  writeFileSync(
    out + (wood ? '/wood.json' : '/panel.json'),
    JSON.stringify({ id, plan, rows, errors })
  )
  assert.deepEqual(errors, [])
  for (const row of rows) {
    assert.ok(row.visible && row.paused && row.turn === rows[0].turn && row.active)
    if (wood) assert.equal(row.turn, plan.turn)
    if (row.i >= half) {
      const earlier = rows[row.i - half]
      assert.equal(row.phase & half, (earlier.phase & half) ^ half)
      assert.notEqual(row.hash, earlier.hash)
    }
    if (row.i >= half * 2) assert.equal(row.hash, rows[row.i - half * 2].hash)
  }

  return rows
}
