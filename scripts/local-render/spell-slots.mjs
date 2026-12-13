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

// Observed logical rectangles at 004a1f50. The 18-control variant includes Ghost Army.
function bounds(i, count) {
  if (count === 17 && i >= 15) return i === 15 ? [17, 211, 31, 43] : [50, 211, 30, 43]
  return [1 + 32 * (i % 3), 431 - 44 * Math.floor(i / 3), 31, 43]
}

export default async function ({ browser, url, output }) {
  const events = []
  for (const mission of [1, 16, 13, 22]) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    const button = name => page.getByRole('button', { name, exact: true })
    const card = id => page.locator('.spell-card[data-spell-id="' + id + '"]')
    async function dismissAdvisory() {
      const advisory = page.getByRole('button', { name: /^Continue anyway/ })
      if (await advisory.isVisible()) await advisory.click()
    }
    async function panel() {
      await bindGame(page)
      await dismissAdvisory()
      // The first Mission 13 notice can pause turn 5. Yellow requests the
      // flyby on turn 6, after that notice has been closed.
      const afterIntroRequest = mission === 13 ? 7 : 0
      for (let i = 0; i < 8; i++) {
        await page.waitForFunction(turn => {
          const scene = window.testScene
          return (
            scene.messageModal ||
            (scene.world.turn >= turn &&
              (!scene.world.inputMask || document.querySelector('.skip-introduction')))
          )
        }, afterIntroRequest)
        if (await page.evaluate(() => window.testScene.messageModal)) {
          await collapseCampaignMessages(page)
          continue
        }
        // As in settleOpeningMessages, the flyby may finish during this step.
        await page.evaluate(() => document.querySelector('.skip-introduction')?.click())
        if (await page.evaluate(() => !window.testScene.world.inputMask)) break
      }
      await settleOpeningMessages(page)
      assert.ok((await page.evaluate(() => window.testScene.world.turn)) >= afterIntroRequest)
      assert.equal(await page.evaluate(() => window.testScene.world.outcome.level), mission)
      const resume = button('Resume game')
      if (await resume.isVisible()) await resume.click()
      await button('spells').click()
      await card('blast').waitFor()
    }
    async function check(width, height, scale, label) {
      await page.setViewportSize({ width, height })
      await page.waitForFunction(
        s =>
          Number(
            getComputedStyle(document.querySelector('.native-hud')).getPropertyValue('--hud-scale')
          ) === s,
        scale
      )
      await dismissAdvisory()
      await page.mouse.move(width - 80, height - 80)
      const data = await page.locator('.spell-list').evaluate((panel, s) => {
        const slots = [...panel.children].map(el => {
          const rect = el.getBoundingClientRect()
          const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          const art = el.querySelector('.spell-art')
          const question = el.getAttribute('aria-label') === 'Undiscovered spell'
          const frame = getComputedStyle(el, question ? '::before' : null)
          return {
            id: el.dataset.spellId ?? null,
            rect: [rect.x, rect.y, rect.width, rect.height].map(n => Number((n / s).toFixed(3))),
            button: el.matches('button'),
            hit: el.contains(hit),
            frame: frame.borderImageSource.split('/').pop(),
            opacity: Number(frame.opacity),
            art: art && Number(getComputedStyle(art).opacity),
            question,
          }
        })
        return {
          slots,
          footer: document.querySelector('.top-actions').getBoundingClientRect().top / s,
        }
      }, scale)
      events.push({ mission, width, label, ...data })
      writeFileSync(join(output, 'slots.json'), JSON.stringify(events, null, 2))
      await page.screenshot({ path: join(output, label + '.png') })
      const { slots, footer } = data
      const count = mission === 13 ? 18 : 17
      assert.equal(slots.length, count, label)
      assert.ok(footer >= 474, label)
      for (const [i, slot] of slots.entries()) {
        assert.deepEqual(slot.rect, bounds(i, count), label + ' slot ' + i)
        assert.equal(slot.button, !!slot.id)
        assert.equal(slot.hit, slot.button)
        assert.equal(slot.frame, 'hud-button.png")', JSON.stringify(slot))
        assert.ok(Math.abs(slot.opacity - (!slot.button || slot.question ? 1 / 3 : 1)) < 0.00001)
        if (slot.question) assert.ok(Math.abs(slot.art - 1 / 3) < 0.00001)
      }
      assert.equal(slots[1].id, 'blast')
      if (mission === 1) {
        assert.deepEqual(
          slots.filter(s => s.id).map(s => s.id),
          ['blast', 'bridge', 'lightning']
        )
        assert.ok(slots[6].question && slots[7].question)
      }
      if (mission === 16) {
        assert.equal(slots[0].id, 'bloodlust')
        assert.ok(slots[0].question)
        assert.equal(slots[2].id, 'convertWild')
      }
      if (mission === 13) assert.equal(slots[3].id, 'ghostArmy')
      if (mission === 22) {
        assert.equal(slots[16].id, 'volcano')
        const track = card('volcano').locator('.native-charge')
        const { x, y, width, height } = await track.boundingBox()
        assert.deepEqual([x, y, width, height], [52, 245, 25, 5])
      }
    }
    try {
      await page.goto(url)
      if (mission === 1) {
        await openCampaignFromMainMenu(page)
        await button('Start Mission 1').click()
      } else {
        await showAllMissions(page)
        await button('Mission ' + mission).click()
      }
      await panel()
      if (mission === 1) {
        for (const [w, h, s] of [
          [640, 480, 0.96],
          [1024, 768, 1.5],
          [1440, 1000, 2],
        ])
          await check(w, h, s, 'm1-' + w)
      }
      await check(800, 600, 1, 'm' + mission)
      const mode = () => page.evaluate(() => window.testScene.world.mode)
      const spell = { 1: 'blast', 16: 'convertWild', 13: 'ghostArmy', 22: 'volcano' }[mission]
      if (mission === 1) {
        await page.mouse.click(16, 450)
        assert.equal(await mode(), null)
      }
      await card(spell).click()
      assert.equal(await mode(), spell)
      await card(spell).click()
      assert.equal(await mode(), null)
      if (mission === 13) {
        // Separate from the normal campaign checks above. Only the test menu
        // can expose all three special rewards together on this route.
        await page.keyboard.press('F9')
        await button('Unlock + refill all spells').click()
        await button('Close · F9').click()
        const panel = page.locator('.spell-list')
        assert.equal(await panel.locator('.spell-card').count(), 20)
        const box = await panel.boundingBox()
        await page.mouse.move(box.x + 10, box.y + 10)
        await page.mouse.wheel(0, 300)
        await page.waitForFunction(() => {
          const el = document.querySelector('.spell-list')
          return el.scrollTop > 0 && el.scrollTop + el.clientHeight === el.scrollHeight
        })
        await page.screenshot({ path: join(output, 'm13-test-menu-scroll.png') })
        for (const id of ['bloodlust', 'teleport']) {
          await card(id).click()
          assert.equal(await mode(), id)
          await card(id).click()
          assert.equal(await mode(), null)
        }
      }
      if (mission === 16) {
        await button('Game settings').click()
        await button('Save Game').click()
        await button('Save checkpoint').click()
        await page
          .getByRole('status')
          .filter({ hasText: 'Checkpoint saved in this browser.' })
          .waitFor()
        await page.reload({ waitUntil: 'domcontentloaded' })
        await button('Load Game').click()
        await panel()
        await check(800, 600, 1, 'm16-loaded')
      }
      assert.deepEqual(errors, [])
    } catch (error) {
      await page.screenshot({ path: join(output, 'failed-m' + mission + '.png') })
      const state = await page.evaluate(() => {
        const scene = window.testScene,
          w = scene?.world
        return {
          level: w?.outcome.level,
          turn: w?.turn,
          paused: w?.paused,
          mask: w?.inputMask,
          modal: !!scene?.messageModal,
          messages: w?.messages.slots.map(m => m?.flags),
          current: scene === window.testSceneRef?.current,
        }
      })
      writeFileSync(join(output, 'failure.json'), JSON.stringify({ state, errors }))
      throw error
    } finally {
      await context.close()
    }
  }
  return events.map(({ mission, label, slots }) => [mission, label, slots.length])
}
