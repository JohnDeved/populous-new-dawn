import assert from 'node:assert/strict'
import hud from '../../app/original-hud.json' with { type: 'json' }
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  bindGame,
  showAllMissions,
  settleOpeningMessages,
  collapseCampaignMessages,
} from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'

export default async function ({ browser, url, output }) {
  const events = []
  const record = event => {
    events.push(event)
    writeFileSync(join(output, 'feedback.json'), JSON.stringify(events, null, 2))
  }
  for (const mission of [1, 16]) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    const button = name => page.getByRole('button', { name, exact: true })
    try {
      await page.goto(url)
      if (mission === 1) {
        await openCampaignFromMainMenu(page)
        await button('Start Mission 1').click()
      } else {
        await showAllMissions(page)
        await button('Mission 16').focus()
        await page.keyboard.press('Enter')
      }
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
        // The flyby can finish between a visibility check and a Playwright click.
        await page.evaluate(() => document.querySelector('.skip-introduction')?.click())
        if (await page.evaluate(() => !window.testScene.world.inputMask)) break
      }
      await settleOpeningMessages(page)
      assert.ok(await page.evaluate(() => !window.testScene.world.inputMask))
      assert.equal(await page.evaluate(() => window.testScene.world.outcome.level), mission)
      await page.setViewportSize({ width: 800, height: 600 })
      const advisory = page.getByRole('button', { name: /^Continue anyway/ })
      if (await advisory.isVisible()) await advisory.click()
      await page.waitForFunction(
        () =>
          Number(
            getComputedStyle(document.querySelector('.native-hud')).getPropertyValue('--hud-scale')
          ) === 1
      )
      await button('spells').click()
      const card = page.getByRole('button', {
        name: mission === 1 ? /^Blast, / : /^Convert Wild, /,
      })
      await card.waitFor({ timeout: 8000 })
      const [id, ready, held] = mission === 1 ? ['blast', 355, 391] : ['convertWild', 370, 406]
      const leave = () => page.mouse.move(503, 444)
      const enter = () => card.hover()
      // 0049daf0 and 004a1dd0. The assets retain the historical names
      // "selected" for +12 (over) and "hover" for +24 (button down).
      async function sample(phase, border, icon, track, selected) {
        const info = await card.evaluate(b => {
          const r = b.getBoundingClientRect()
          return {
            frame: getComputedStyle(b).borderImageSource.split('/').pop(),
            rect: [r.x, r.y, r.width, r.height],
            sprites: [...b.querySelectorAll('.spell-art .hud-sprite')].map(
              e => getComputedStyle(e).backgroundPosition
            ),
            track: !!b.querySelector('.native-charge'),
            mode: window.testScene.world.mode,
            aria: b.getAttribute('aria-pressed'),
          }
        })
        await page
          .locator('.command-dock')
          .screenshot({ path: join(output, 'm' + mission + '-' + phase + '.png') })
        record({ mission, phase, info })
        const frame = { 821: 'button', 830: 'button-selected', 839: 'button-hover' }[border]
        assert.equal(info.frame, 'hud-' + frame + '.png")', phase)
        const { x, y } = hud.rects[icon]
        assert.equal(info.sprites.at(-1), -x + 'px ' + -y + 'px', phase)
        assert.equal(info.track, track, phase)
        assert.equal(info.aria, String(selected), phase)
        assert.equal(info.mode, selected ? id : null, phase)
      }
      await leave()
      await sample('rest', 821, ready, true, false)
      await enter()
      await sample('hover', 830, ready, true, false)
      await page.mouse.down()
      await sample('left', 839, held, false, false)
      await sample('hold', 839, held, false, false)
      await page.mouse.up()
      await sample('release', 830, ready, true, true)
      await leave()
      await sample('away', 821, ready, true, true)
      await enter()
      await sample('back', 830, ready, true, true)
      await page.mouse.down({ button: 'right' })
      await sample('right', 839, held, false, true)
      await page.mouse.up({ button: 'right' })
      // Right-click pauses charging. Stocked Blast keeps its normal icon.
      const paused = mission === 1 ? ready : 388
      await sample('up', 830, paused, false, true)
      await leave()
      await sample('out', 821, paused, false, true)
      await card.click({ button: 'right' })
      await sample('resumed', 830, ready, true, true)
      await page.mouse.down()
      await leave()
      await sample('drag', 821, ready, true, true)
      await enter()
      await sample('return', 830, ready, true, true)
      await leave()
      await page.mouse.up()
      const question = page.getByRole('button', { name: 'Undiscovered spell', exact: true }).first()
      await question.hover({ force: true })
      await page.mouse.down()
      assert.equal(await question.getAttribute('aria-disabled'), 'true')
      assert.equal(await question.getAttribute('data-held'), null)
      assert.ok(
        (await question.evaluate(b => getComputedStyle(b).borderImageSource)).endsWith(
          '/hud-button-selected.png")'
        )
      )
      await page.mouse.up()
      await leave()
      await sample('after-question', 821, ready, true, true)
      assert.deepEqual(errors, [])
    } catch (e) {
      await page.screenshot({ path: join(output, 'halt.png') })
      throw e
    } finally {
      await context.close()
    }
  }
  return events.length
}
