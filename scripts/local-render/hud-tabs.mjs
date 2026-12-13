import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'

// Content rectangle and SHA-256 from check-native-tooltip-layout.py --hud-tabs.
// The outer window frame is excluded from the RGBA comparison.
const reference = {
  640: {
    buildings: [190, 10, '3e9828cef23a54e06c9cf2c66261c3cebeea40912bc0cdbaef653bdbc972ce60'],
    spells: [160, 10, '87663a8332b04c30ae41ed0b25255215ec5d91f3abd6d14eb3c72a470fde60d8'],
    followers: [159, 20, 'fa051e8fb9e2583492a17d4bc27f17f0c707bb7d51d3dea1e723b6794f6ad08a'],
  },
  1024: {
    buildings: [168, 38, 'debb75637600989c13c2c55c1568639fa8ae3fbafe4dd2d68a93597cd5a19485'],
    spells: [148, 38, '7474350fb458680f1b90632a819132c51249d1eb5c5545dad21f4067c3241fc1'],
    followers: [268, 38, '3a85ee2bd957f68297b29732ae9a2e82b66b7019aa9f90b29ebcb0dd88c2f506'],
  },
  1440: {
    buildings: [180, 38, 'cb9b2b836c21371f46fdf3c24f8f6824def5dc41780365dd2bc717a07cd69713'],
    spells: [260, 19, '8eaed6531f07aad7e6e462a5d30b70ecfb0451aaff1746f07c5deaaa3efcb6bd'],
    followers: [268, 38, '3a85ee2bd957f68297b29732ae9a2e82b66b7019aa9f90b29ebcb0dd88c2f506'],
  },
}
const controls = [
  ['spells', 'spells', 'Home', 'Home', 'Spells Panel: Available spells.'],
  [
    'followers',
    'followers',
    'PageUp',
    'Page Up',
    'Follower Panel: Shows your Followers and their tasks.',
  ],
  ['buildings', 'buildings B', 'Insert', 'Insert', 'Buildings Panel: Available buildings.'],
]

async function checkTabs(page, output, rows) {
  const { width, height } = page.viewportSize()
  const dpr = await page.evaluate(() => devicePixelRatio)
  const button = name => page.getByRole('button', { name })
  await openCampaignFromMainMenu(page)
  await button(/^Start Mission 1$/).click()
  await bindGame(page)
  const resume = button(/^Resume game$/)
  if (width < 900) {
    // Home pauses a newly attached scene on small displays. Dismissing the
    // advisory leaves it paused, so resume before waiting for the opening.
    await button(/^Continue anyway/).click()
    await resume.click()
  }
  await settleOpeningMessages(page)
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => {
    const s = window.testScene
    return !s.cameraMotion.active && !s.world.paused && !s.world.inputMask
  })
  for (const [id, label, key, shortcut, text] of controls) {
    const tab = page.getByRole('button', { name: label, exact: true })
    await expect(tab).toHaveAccessibleDescription(id + ' · ' + shortcut)
    assert.equal(await tab.getAttribute('aria-keyshortcuts'), key)
    assert.equal(await tab.getAttribute('title'), null)
    await tab.hover()
    await page.waitForFunction(expected => {
      const s = window.testScene
      return (
        s.tooltipController.output?.kind === 'hud' &&
        !s.tooltipElement.hidden &&
        s.tooltipElement.getAttribute('aria-label') === expected
      )
    }, text)
    const result = await tab.evaluate(async node => {
      const s = window.testScene,
        c = s.tooltipCanvas,
        b = c.getBoundingClientRect()
      const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      return {
        hover: node.matches(':hover'),
        pointer: s.tooltipController.output.pointer,
        rect: [b.x, b.y, b.width, b.height],
        text: s.tooltip.text,
        hash: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b =>
          b.toString(16).padStart(2, '0')
        ).join(''),
      }
    })
    const file = width + '-' + dpr + '-' + id + '.png'
    await page.screenshot({ path: join(output, file) })
    rows.push({ file, ...result })
    writeFileSync(join(output, 'tabs.json'), JSON.stringify(rows, null, 2))
    const [w, h, hash] = reference[width][id]
    const x = Math.trunc(result.pointer.clientX) + 8 - (w >> 1),
      y = Math.trunc(result.pointer.clientY) + 20
    assert.equal(result.hover, true)
    assert.equal(result.text, text)
    assert.deepEqual(result.rect, [
      Math.max(0, Math.min(width - w, x)),
      Math.min(height - h, y),
      w,
      h,
    ])
    assert.equal(result.hash, hash)
  }
  await page.mouse.move(width / 2, height / 2)
  await page.waitForFunction(() => window.testScene.tooltipElement.hidden)
  for (const [, label, key] of controls) {
    await page.keyboard.press(key)
    await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  }
  await button(/^Hut, 3 wood$/).click()
  await page.waitForFunction(() => window.testScene.world.mode === 'hut')
  await page.keyboard.press('Home')
  await page.waitForFunction(() => window.testScene.world.mode === null)
  await expect(page.getByRole('button', { name: 'spells', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
}

export default async function ({ browser, page, output, url }) {
  const rows = []
  await page.setViewportSize({ width: 1024, height: 768 })
  await checkTabs(page, output, rows)
  for (const [width, height, deviceScaleFactor] of [
    [640, 480, 1],
    [1440, 900, 1],
    [1024, 768, 2],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor })
    let next
    try {
      next = await context.newPage()
      const errors = []
      next.on('pageerror', error => errors.push(String(error)))
      await next.goto(url)
      assert.equal(await next.evaluate(() => devicePixelRatio), deviceScaleFactor)
      await checkTabs(next, output, rows)
      assert.deepEqual(errors, [])
    } catch (error) {
      await next
        ?.screenshot({ path: join(output, `failure-${width}-${deviceScaleFactor}.png`) })
        .catch(() => {})
      throw error
    } finally {
      await context.close()
    }
  }
  return rows
}
