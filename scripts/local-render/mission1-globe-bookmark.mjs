import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () => !window.testScene.world.paused && !window.testScene.world.inputMask
  )
  const steps = []
  await page.evaluate(() => {
    window.bookmarkPresses = []
    window.addEventListener(
      'keydown',
      e => window.bookmarkPresses.push({ code: e.code, shift: e.shiftKey, trusted: e.isTrusted }),
      { capture: true }
    )
  })
  async function observe(label) {
    const row = await page.evaluate(() => {
      const s = window.testScene
      return {
        turn: s.world.turn,
        center: s.view.center,
        angle: s.cameraPosition.angle,
        mode: s.world.drawMode,
        overview: s.overviewActive,
        stage: s.overviewStage,
        globe: s.globe.visible,
        ground: s.ground.visible,
        moving: s.cameraMotion.active,
        slots: s.cameraBookmarks,
        input: s.world.inputMask,
      }
    })
    steps.push({ label, ...row })
    await page.screenshot({ path: join(output, label + '.png') })
    writeFileSync(join(output, 'steps.json'), JSON.stringify(steps))
  }
  async function settle() {
    await page.waitForFunction(() => {
      const s = window.testScene
      return !s.overviewStage && !s.cameraMotion.active && !s.viewTransition && !s.world.inputMask
    })
    await page.evaluate(
      () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))
    )
  }
  await page.mouse.move(840, 490)
  await page.keyboard.press('Shift+z')
  await settle()
  await observe('saved')
  await page.keyboard.press('Enter')
  await settle()
  await observe('entered')
  await page.keyboard.press('x')
  await settle()
  await observe('empty')
  await page.keyboard.press('Enter')
  await settle()
  await observe('ordinary')
  await page.keyboard.press('Enter')
  await settle()
  await page.mouse.move(850, 510)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(750, 540, { steps: 10 })
  await page.waitForTimeout(300)
  await page.mouse.up({ button: 'right' })
  await settle()
  await observe('dragged')
  await page.keyboard.press('z')
  await settle()
  await observe('recalled')
  await page.keyboard.press('Enter')
  await settle()
  await observe('returned')
  const keys = await page.evaluate(() => window.bookmarkPresses)
  assert.ok(keys.every(e => e.trusted))
  assert.deepEqual(
    keys.filter(e => e.code === 'KeyZ').map(e => e.shift),
    [true, false]
  )
  const saved = steps[0].slots[0]
  assert.ok(saved)
  const target = { x: (saved.x & 0xfe00) | 0x100, y: (saved.y & 0xfe00) | 0x100 }
  for (const [i, row] of steps.entries()) {
    const globe = [1, 2, 4, 5].includes(i)
    assert.equal(row.mode, globe ? 2 : 0, row.label)
    assert.equal(row.overview, globe, row.label)
    assert.equal(row.globe, globe, row.label)
    assert.equal(row.ground, !globe, row.label)
    assert.equal(row.stage, null)
    assert.equal(row.input, 0)
  }
  assert.deepEqual(steps[5].center, target)
  assert.equal(steps[5].angle, saved.angle)
  assert.deepEqual(steps[6].center, target)
  assert.equal(steps[6].angle, steps[3].angle)
  assert.equal(steps[1].mode, 2)
  assert.deepEqual(steps[2].center, steps[1].center)
  assert.equal(steps[3].mode, 0)
  assert.notDeepEqual(steps[4].center, steps[0].center)
  return { steps, keys }
}
