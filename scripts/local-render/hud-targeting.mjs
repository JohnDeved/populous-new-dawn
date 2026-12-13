import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame, settleOpeningMessages, selectShamanByPortrait } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'

// A real right release here used to hit the web banner instead of the battlefield.
const top = { x: 602, y: 30 }
export default async function ({ page, output }) {
  await page.setViewportSize({ width: 1024, height: 768 })
  await openCampaignFromMainMenu(page)
  const button = name => page.getByRole('button', { name })
  await button(/^Start Mission 1$/).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = button(/^Resume game$/)
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => {
    const s = window.testScene
    return !s.cameraMotion.active && !s.world.paused && !s.world.inputMask
  })
  const blast = button(/^Blast, [1-9] shots/),
    hut = button(/^Hut, 3 wood$/)
  await blast.hover()
  await page.waitForFunction(() => {
    const s = window.testScene
    return s.tooltipController.category === 'hud' && s.tooltip.draw === 1
  })
  const hover = await page.evaluate(async () => {
    const s = window.testScene,
      canvas = s.tooltipCanvas,
      box = canvas.getBoundingClientRect()
    const bytes = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    const sha = await crypto.subtle.digest('SHA-256', bytes)
    return {
      owner: s.tooltipController.output.kind,
      text: s.tooltip.text,
      pointer: s.tooltipController.output.pointer,
      hidden: s.tooltipElement.hidden,
      label: s.tooltipElement.getAttribute('aria-label'),
      rect: [box.x, box.y, box.width, box.height],
      pixels: Array.from(new Uint8Array(sha), b => b.toString(16).padStart(2, '0')).join(''),
    }
  })
  await page.screenshot({ path: join(output, 'hover.png') })
  writeFileSync(join(output, 'hover.json'), JSON.stringify(hover, null, 2))
  assert.equal(hover.owner, 'hud')
  assert.equal(hover.hidden, false)
  assert.equal(await blast.getAttribute('title'), null)
  await expect(blast).toHaveAccessibleDescription(/Right-click to pause or resume charging/)
  assert.equal(hover.text, 'Blast: {}select. |}toggle on/off.')
  assert.equal(hover.label, 'Blast: Left-click select. Right-click toggle on/off.')
  // Original 0044a2f0 at 1024×768. F00T pixels exclude the four-pixel frame.
  assert.deepEqual(hover.rect, [0, Math.trunc(hover.pointer.clientY) + 20, 168, 38])
  assert.equal(hover.pixels, 'c267207830c3dfa1ed7c50c56e571ddecbec85f87f9148c74bebb61bcc8d64fa')
  await page.mouse.move(top.x, top.y)
  await page.waitForFunction(() => window.testScene.tooltipElement.hidden)
  await selectShamanByPortrait(page)
  const status = page.locator('[data-target-announcement]')
  const inspect = () =>
    page.evaluate(({ x, y }) => {
      const s = window.testScene
      return {
        canvas: document.elementFromPoint(x, y) === s.renderer.domElement,
        mode: s.world.mode,
        direction: s.world.buildingDirections.hut,
        shots: s.world.shots.blast,
        plan: s.cursor.visible,
        paused: s.world.paused,
      }
    }, top)
  const rows = []
  async function checkTarget(card, mode) {
    await card.click()
    await page.mouse.move(510, 450)
    await page.waitForFunction(m => {
      const s = window.testScene
      return s.world.mode === m && (m !== 'hut' || s.cursor.visible)
    }, mode)
    assert.equal(await card.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('.target-prompt,.hud-description').count(), 0)
    assert.equal(await status.getAttribute('role'), 'status')
    assert.equal(
      await status.textContent(),
      mode === 'hut'
        ? 'Choose where to build Hut. With battlefield focus, Space rotates the plan. Right-click the battlefield or press Escape to cancel.'
        : 'Choose where to cast Blast. Right-click the battlefield or press Escape to cancel.'
    )
    const before = await inspect()
    await page.screenshot({ path: join(output, mode + '.png') })
    if (mode === 'hut') {
      await page.keyboard.press('Space')
      const rotated = await inspect()
      assert.notEqual(rotated.direction, before.direction)
      assert.equal(rotated.mode, 'hut')
      assert.equal(rotated.paused, false)
    }
    await page.mouse.click(top.x, top.y, { button: 'right' })
    const after = await inspect()
    rows.push({ before, after })
    assert.equal(after.mode, null)
    assert.equal(await status.textContent(), '')
    await card.click()
    assert.equal((await inspect()).mode, mode)
    await page.keyboard.press('Escape')
    assert.equal((await inspect()).mode, null)
    assert.equal(await status.textContent(), '')
  }
  await checkTarget(blast, 'blast')
  await button(/^buildings B$/).click()
  await checkTarget(hut, 'hut')
  writeFileSync(join(output, 'targeting.json'), JSON.stringify(rows, null, 2))
  assert.deepEqual(
    rows.map(({ before, after }) => [before.canvas, after.mode]),
    [
      [true, null],
      [true, null],
    ]
  )
  for (const { before, after } of rows) {
    assert.equal(after.shots, before.shots)
    assert.equal(after.paused, false)
  }
  // Enter leaves the activating button focused. Space belongs to that button
  // until the player returns focus to the battlefield.
  await hut.focus()
  await page.keyboard.press('Enter')
  await expect(hut).toBeFocused()
  assert.equal((await inspect()).mode, 'hut')
  await expect(status).toContainText('With battlefield focus, Space rotates the plan.')
  const direction = (await inspect()).direction
  await page.keyboard.press('Space')
  const off = await inspect()
  assert.equal(off.mode, null)
  assert.equal(off.direction, direction)
  await expect(status).toBeEmpty()
  await page.keyboard.press('Enter')
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.keyboard.press('Space')
  const rotated = await inspect()
  assert.equal(rotated.mode, 'hut')
  assert.notEqual(rotated.direction, direction)
  assert.equal(rotated.paused, false)
  await page.keyboard.press('Escape')
  await expect(status).toBeEmpty()
  return { hover, rows, keyboard: { off, rotated } }
}
