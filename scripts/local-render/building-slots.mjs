import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  bindGame,
  showAllMissions,
  settleOpeningMessages,
  collapseCampaignMessages,
} from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'

// Original 0049d690 submissions in control order. See decomp/research/guard-posts.md.
const masks = { 1: '100000001', 12: '111101101', 16: '111111111', 22: '000000001' }

export default async function ({ browser, url, output }) {
  const rows = []
  for (const [level, mask] of Object.entries(masks)) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    const button = name => page.getByRole('button', { name, exact: true })
    const hut = button('Hut, 3 wood')
    const guard = button('Guard Post, no wood')
    const mode = () => page.evaluate(() => window.testScene.world.mode)
    async function checkPanel(name) {
      await bindGame(page)
      for (let i = 0; i < 8; i++) {
        await page.waitForFunction(
          () =>
            window.testScene.messageModal ||
            !window.testScene.world.inputMask ||
            document.querySelector('.skip-introduction')
        )
        if (await page.evaluate(() => window.testScene.messageModal))
          await collapseCampaignMessages(page)
        const skip = page.locator('.skip-introduction')
        if (await skip.isVisible()) await skip.click()
        if (await page.evaluate(() => !window.testScene.world.inputMask)) break
      }
      await settleOpeningMessages(page)
      const resume = button('Resume game')
      if (await resume.isVisible()) await resume.click()
      await button('buildings B').click()
      await page.mouse.move(501, 381)
      await guard.waitFor()
      const cards = await page.locator('.building-card').evaluateAll(buttons =>
        buttons.map(b => {
          const s = getComputedStyle(b)
          const art = b.querySelector('i')
          const icon = getComputedStyle(art)
          const r = b.getBoundingClientRect()
          return {
            label: b.getAttribute('aria-label'),
            enabled: !b.disabled,
            frame:
              s.visibility === 'visible' &&
              r.width > 0 &&
              r.height > 0 &&
              s.borderImageSource.endsWith('/original/building-button-normal.png")'),
            opacity: Number(s.opacity),
            visible:
              art.getClientRects().length > 0 &&
              icon.visibility === 'visible' &&
              Number(icon.opacity) > 0 &&
              icon.backgroundImage !== 'none',
          }
        })
      )
      const mission = await page.evaluate(() => window.testScene.world.outcome.level)
      rows.push({ name, mission, cards })
      writeFileSync(join(output, 'building-slots.json'), JSON.stringify(rows, null, 2))
      await page.screenshot({ path: join(output, name + '.png') })
      assert.equal(mission, Number(level))
      assert.equal(cards.length, mask.length)
      for (const [index, card] of cards.entries()) {
        const available = mask[index] === '1'
        assert.equal(card.frame, true, card.label)
        assert.equal(card.enabled, available, card.label)
        assert.equal(card.visible, available, card.label)
        assert.ok(Math.abs(card.opacity - (available ? 1 : 85 / 255)) < 0.000001, card.label)
      }
    }
    try {
      await page.goto(url)
      if (level === '1') {
        await openCampaignFromMainMenu(page)
        await button('Start Mission 1').click()
      } else {
        await showAllMissions(page)
        await button('Mission ' + level).focus()
        await page.keyboard.press('Enter')
      }
      await checkPanel('m' + level)
      if (level === '22') {
        assert.equal(await hut.getAttribute('data-tooltip-hud'), null)
        assert.equal(await hut.getAttribute('aria-describedby'), null)
        const r = await hut.boundingBox()
        // Hit the real screen position even when browser automation sees a disabled button.
        for (const side of ['left', 'right']) {
          await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2, { button: side })
          assert.equal(await mode(), null)
          assert.equal(await hut.getAttribute('aria-pressed'), 'false')
        }
        await guard.click()
        assert.equal(await mode(), 'guardPost')
        await guard.click()
        assert.equal(await mode(), null)
        await button('Game settings').click()
        await button('Save Game').click()
        await button('Save checkpoint').click()
        await page
          .getByRole('status')
          .filter({ hasText: 'Checkpoint saved in this browser.' })
          .waitFor()
        await page.reload({ waitUntil: 'domcontentloaded' })
        await button('Load Game').click()
        await checkPanel('m22-loaded')
      } else {
        await hut.click()
        assert.equal(await mode(), 'hut')
      }
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
  return rows
}
