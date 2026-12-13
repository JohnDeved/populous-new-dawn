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

// check-native-tooltip-layout.py --hud-spells, 1024×768 content without frame.
const reference = {
  Blast: [168, 38, 'c267207830c3dfa1ed7c50c56e571ddecbec85f87f9148c74bebb61bcc8d64fa'],
  Lightning: [178, 38, '4061dc864ac580eab272e98d23636c09ff1e0ecce51a486231f091ec5e4eb85d'],
  Convert: [168, 38, '118f91a0930668b157b6d99a65b2c60cd86905fb287ab5ae4ad4adb2a58321dc'],
  Bloodlust: [188, 38, '15fc87e4db3159733edbc83dd7b01f28aa1a17f262346b379537a85a3b855f4c'],
  unknown: [148, 38, '3111d2caadcb88890f9ae1b1e3f53d5beabceb6e062cd6ad76eb0230ce056372'],
}

export default async function spellGuidance({ browser, url, output }) {
  const events = []
  for (const mission of [1, 16]) {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    const button = name => page.getByRole('button', { name, exact: true })
    const card = id => page.locator(`.spell-card[data-spell-id="${id}"]`)
    async function dismissAdvisory() {
      const advisory = page.getByRole('button', { name: /^Continue anyway/ })
      if (await advisory.isVisible()) await advisory.click()
    }
    async function panel() {
      await bindGame(page)
      await dismissAdvisory()
      await page.waitForFunction(
        () =>
          globalThis.testScene.messageModal ||
          !globalThis.testScene.world.inputMask ||
          document.querySelector('.skip-introduction')
      )
      if (await page.evaluate(() => globalThis.testScene.messageModal))
        await collapseCampaignMessages(page)
      await page.evaluate(() => document.querySelector('.skip-introduction')?.click())
      await settleOpeningMessages(page)
      assert.equal(await page.evaluate(() => globalThis.testScene.world.outcome.level), mission)
      const resume = button('Resume game')
      if (await resume.isVisible()) await resume.click()
      await button('spells').click()
      await card('blast').waitFor()
    }
    async function check(id, label, phase = 'campaign') {
      const target = card(id)
      const expected = label
        ? `${label}: {}select. |}toggle on/off.`
        : 'This spell is not available yet.'
      await target.hover()
      await page.waitForFunction(
        text => {
          const s = globalThis.testScene
          return (
            s.tooltipController.output?.kind === 'hud' &&
            !s.tooltipElement.hidden &&
            s.tooltip.text === text
          )
        },
        expected,
        { timeout: 15000 }
      )
      const sample = await target.evaluate(async el => {
        const s = globalThis.testScene,
          canvas = s.tooltipCanvas,
          box = canvas.getBoundingClientRect()
        const bytes = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        const sha = await crypto.subtle.digest('SHA-256', bytes)
        return {
          title: el.getAttribute('title'),
          hover: el.matches(':hover'),
          help: document.getElementById(el.getAttribute('aria-describedby'))?.textContent,
          label: s.tooltipElement.getAttribute('aria-label'),
          pointer: s.tooltipController.output.pointer,
          text: s.tooltip.text,
          rect: [box.x, box.y, box.width, box.height],
          pixels: Array.from(new Uint8Array(sha), b => b.toString(16).padStart(2, '0')).join(''),
        }
      })
      const file = `${mission}-${phase}-${id}.png`
      events.push({ file, ...sample })
      writeFileSync(join(output, 'hovers.json'), JSON.stringify(events, null, 2))
      await page.screenshot({ path: join(output, file) })
      assert.equal(sample.hover, true)
      assert.equal(sample.title, null)
      assert.equal(sample.text, expected)
      assert.equal(
        sample.label,
        expected.replace('{}', 'Left-click ').replace('|}', 'Right-click ')
      )
      if (!label) {
        assert.equal(await target.getAttribute('aria-label'), 'Undiscovered spell')
        assert.equal(sample.help, expected)
      } else if (phase !== 'grant')
        assert.match(sample.help, /Right-click to pause or resume charging/)
      const [width, height, pixels] = reference[label ?? 'unknown']
      const x = Math.trunc(sample.pointer.clientX) + 8 - (width >> 1)
      const y = Math.trunc(sample.pointer.clientY) + 20
      assert.deepEqual(sample.rect, [
        Math.max(0, Math.min(1024 - width, x)),
        Math.min(768 - height, y),
        width,
        height,
      ])
      assert.equal(sample.pixels, pixels)
      await page.mouse.move(600, 280)
      await page.waitForFunction(() => globalThis.testScene.tooltipElement.hidden)
    }
    try {
      await page.goto(url)
      if (mission === 1) {
        await openCampaignFromMainMenu(page)
        await button('Start Mission 1').click()
      } else {
        await showAllMissions(page)
        await button('Mission 16').click()
      }
      await panel()
      await check('blast', 'Blast')
      if (mission === 1) {
        await check('lightning', null)
        await check('bridge', null)
      } else {
        await check('convertWild', 'Convert')
        await check('bloodlust', null)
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
        await check('bloodlust', null, 'loaded')
      }
      // Separate controlled grant after all stock campaign observations.
      await page.keyboard.press('F9')
      await button('Unlock + refill all spells').click()
      await button('Close · F9').click()
      if (mission === 1) await check('lightning', 'Lightning', 'grant')
      else await check('bloodlust', 'Bloodlust', 'grant')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
  return events.map(({ file, pixels }) => [file, pixels])
}
