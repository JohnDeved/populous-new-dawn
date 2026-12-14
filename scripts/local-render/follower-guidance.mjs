import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  bindGame,
  collapseCampaignMessages,
  settleOpeningMessages,
  showAllMissions,
} from '../browser-game.mjs'

// Original glyph submissions at 1024 × 768, check-native-tooltip-layout.py --hud-followers.
const select = ': {}select one. Ctrl+{}select 5. Shift+{}select all.'
const controls = [
  [
    'Nearby followers',
    'Commandee Toggle: Toggle between on-screen or global Followers.',
    327,
    38,
    '03e5b6e5be7ae3b878d51948b12b00de2bdf4816d6bf06bf629abab375baf263',
  ],
  [
    'Select follower',
    'Total Followers (15 of 40)' + select,
    364,
    38,
    '406032d5a5ad818299fc6330f9e69d4913d90c8f7ec44829a6321f4080031dc0',
  ],
  [
    'Select brave',
    'Braves' + select,
    198,
    57,
    'e5342ea2aebed0da4f21345d586493be3dd68ac1e7532571c592aefcd79a0e3f',
  ],
  [
    'Select warrior',
    'Warriors' + select,
    321,
    38,
    'fc27233c68eeb8695632b4f77c7ca81d103427b50be3513116cd390e7312db15',
  ],
  ['Select firewarrior'],
  [
    'Select preacher',
    'Preachers' + select,
    212,
    57,
    '514fc8b99a871cc6888e414b1f8cc7edc21dfcff74199e387e6e5349391adb8e',
  ],
  ['Select spy'],
]

async function observe(page, control, index, output) {
  const [label, text, width, height, hash] = controls[index]
  assert.equal(await control.getAttribute('aria-label'), label)
  assert.equal(await control.getAttribute('title'), null)
  assert.equal(await control.isEnabled(), !!text)
  const box = await control.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  const start = await page.evaluate(() => globalThis.testScene.world.turn)
  await page.waitForFunction(t => globalThis.testScene.world.turn >= t + 38, start)
  const sample = await control.evaluate(async el => {
    const s = globalThis.testScene,
      rect = el.getBoundingClientRect(),
      hud = s.tooltipElement,
      canvas = s.tooltipCanvas,
      bounds = canvas.getBoundingClientRect()
    const row = {
      hit: el.contains(
        document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
      ),
      label: el.getAttribute('aria-label'),
      control: el.getAttribute('data-tooltip-hud'),
      description: document.getElementById(el.getAttribute('aria-describedby'))?.textContent,
      hidden: hud.hidden,
      turn: s.world.turn,
      mask: s.world.inputMask,
    }
    if (hud.hidden) return row
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    return {
      ...row,
      text: s.tooltip.text,
      spoken: hud.getAttribute('aria-label'),
      owner: s.tooltipController.output?.kind,
      bounds: [bounds.x, bounds.y, bounds.width, bounds.height],
      hash: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)), b =>
        b.toString(16).padStart(2, '0')
      ).join(''),
    }
  })
  await page.screenshot({ path: join(output, `control-${index}.png`) })
  writeFileSync(join(output, `control-${index}.json`), JSON.stringify(sample, null, 2))
  assert(sample.hit)
  assert.equal(sample.mask, 0)
  assert.equal(sample.hidden, !text)
  if (!text) {
    assert.equal(sample.control, null)
    return sample
  }
  assert.equal(sample.owner, 'hud')
  assert.match(sample.description, index ? /Right-click to focus/ : /camera area/)
  assert.equal(sample.text, text)
  assert.equal(sample.spoken, text.replaceAll('{}', 'Left-click '))
  const x = Math.trunc(box.x + box.width / 2) + 8 - (width >> 1)
  const y = Math.trunc(box.y + box.height / 2) + 20
  assert.deepEqual(sample.bounds, [Math.max(0, x), y, width, height])
  assert.equal(sample.hash, hash)
  return sample
}

export default async function followerGuidance({ browser, url, output }) {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } })
  try {
    const page = await ctx.newPage(),
      errors = [],
      rows = []
    page.on('pageerror', e => errors.push(String(e)))
    const button = name => page.getByRole('button', { name, exact: true })
    await page.goto(url)
    await showAllMissions(page)
    await button('Mission 10').focus()
    await page.keyboard.press('Enter')
    await bindGame(page)
    const advisory = page.getByRole('button', { name: /^Continue anyway/ })
    if (await advisory.isVisible()) await advisory.click()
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
    const resume = button('Resume game')
    if (await resume.isVisible()) await resume.click()
    const strip = page.locator('.nearby-followers-button,.tribe-classes button')
    await strip.first().waitFor()
    assert.equal(await page.evaluate(() => globalThis.testScene.world.outcome.level), 10)
    assert.equal(await strip.count(), controls.length)
    for (let i = 0; i < controls.length; i++) {
      rows.push(await observe(page, strip.nth(i), i, output))
      await page.mouse.move(640, 280)
      await page.waitForFunction(() => globalThis.testScene.tooltipElement.hidden)
    }
    assert.deepEqual(errors, [])
    return rows.map(({ label, hidden, hash }) => [label, hidden, hash])
  } finally {
    await ctx.close()
  }
}
