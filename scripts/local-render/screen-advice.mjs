import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import font from '../../app/original-pause-font.json' with { type: 'json' }
import { bindGame, showAllMissions } from '../browser-game.mjs'

const lines = ['Use a larger screen', 'with a keyboard', 'and mouse.', 'Continue anyway']
const button = page => page.getByRole('button', { name: lines[3], exact: true })
const notice = page => page.locator('.desktop-recommendation')
const description = lines.slice(0, 3).join(' ')

// The original foreground atlas has binary alpha. Only compare opaque source
// texels at the highlighted action. Transparent pixels show a moving world.
async function checkHighlight(page, output, dpr) {
  await button(page).hover()
  const shot = await page.screenshot({ path: join(output, `highlight-${dpr}.png`) })
  const matches = await page.evaluate(
    async ({ png, rects }) => {
      const atlas = new Image(),
        screen = new Image()
      atlas.src = '/original/pause-font.png'
      screen.src = `data:image/png;base64,${png}`
      await Promise.all([screen.decode(), atlas.decode()])
      const canvas = document.createElement('canvas')
      canvas.width = screen.width
      canvas.height = screen.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(screen, 0, 0)
      const scale = globalThis.devicePixelRatio
      const { x, y } = document
        .querySelector('.desktop-recommendation button .advice-line')
        .getBoundingClientRect()
      const width = 237
      const actual = ctx.getImageData(
        (x + 253 / 2 - 118) * scale,
        y * scale,
        width * scale,
        28 * scale
      ).data
      canvas.width = width * scale
      ctx.imageSmoothingEnabled = false
      ctx.scale(scale, scale)
      let offset = 0
      for (const r of rects) {
        ctx.drawImage(atlas, r.x, r.y, r.w, r.h, offset, 0, r.w, r.h)
        offset += r.w
      }
      const expected = ctx.getImageData(0, 0, width * scale, 28 * scale).data
      let count = 0
      for (let i = 0; i < expected.length; i += 4) {
        if (!expected[i + 3]) continue
        for (let j = 0; j < 4; j++)
          if (expected[i + j] !== actual[i + j])
            return { i, j, expected: expected[i + j], actual: actual[i + j] }
        count++
      }
      return { count, scale }
    },
    {
      png: shot.toString('base64'),
      rects: [...lines[3]].map(c => font.rects[c.charCodeAt(0) - 32]),
    }
  )
  assert.deepEqual(matches, { count: 1454 * dpr * dpr, scale: dpr })
  return matches
}

async function inspect(page, output, width, height, mode) {
  await page.setViewportSize({ width, height })
  await page.mouse.move(width - 5, 5)
  await expect(button(page)).toHaveAccessibleDescription(description)
  const rows = await notice(page)
    .locator('.advice-line')
    .evaluateAll(nodes =>
      nodes.map(el => {
        const rect = el.getBoundingClientRect()
        const glyphs = [...el.querySelectorAll('i')].map(glyph => {
          const style = getComputedStyle(glyph)
          return [
            parseFloat(style.backgroundPositionX),
            parseFloat(style.backgroundPositionY),
            glyph.offsetWidth,
            glyph.offsetHeight,
          ]
        })
        return {
          y: rect.y,
          glyphs,
          text: el.innerText,
          opacity:
            Number(getComputedStyle(el).opacity) *
            Number(getComputedStyle(el.firstElementChild).opacity),
        }
      })
    )
  assert.equal(rows.length, 4)
  for (const [index, row] of rows.entries()) {
    if (mode === 'fallback') {
      assert.equal(row.glyphs.length, 0)
      assert.equal(row.text, lines[index])
    } else {
      const expected = [...lines[index]]
        .map(c => font.rects[c.charCodeAt(0) - 32])
        .map(({ x, y, w, h }) => [0 - x, 0 - y, w, h])
      assert.deepEqual(row.glyphs, expected)
      assert.ok(Math.abs(row.opacity - 170 / 255) < 0.001)
      if (width >= 320) assert.equal(row.y, [159, 189, 219, 279][index] + (height - 480) / 2)
    }
  }
  assert(
    await button(page).evaluate(el => {
      const r = el.getBoundingClientRect()
      return (
        r.height >= 44 &&
        r.bottom <= innerHeight &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      )
    })
  )
  await page.screenshot({ path: join(output, `${mode}-${width}x${height}.png`) })
  return { mode, width, height, rows: rows.map(r => [r.y, r.glyphs.length]) }
}

export default async function screenAdvice({ page, browser, url, output, openMission }) {
  const checks = []
  await openMission(1, { settleMessages: true })
  await page.setViewportSize({ width: 901, height: 600 })
  await expect(notice(page)).toBeHidden()
  for (const [width, height] of [
    [900, 600],
    [800, 600],
    [640, 360],
    [390, 844],
    [320, 320],
    [256, 320],
    [640, 480],
  ]) {
    checks.push(await inspect(page, output, width, height, 'mission1'))
  }
  checks.push(await checkHighlight(page, output, 1))
  await button(page).click()
  await expect(notice(page)).toHaveCount(0)
  await page.setViewportSize({ width: 800, height: 600 })
  await page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Game menu', exact: true })).toBeVisible()

  for (const fallback of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: 800, height: 600 },
      deviceScaleFactor: 2,
    })
    const errors = []
    try {
      let missingFont = 0
      if (fallback)
        await context.route('**/original/pause-font.png', route => {
          missingFont++
          return route.abort('failed')
        })
      const compact = await context.newPage()
      compact.on('pageerror', error => errors.push(error.message))
      let failOnce = !fallback
      await compact.route('**/original/landscape.bin', route => {
        if (!failOnce) return route.continue()
        failOnce = false
        return route.abort('failed')
      })
      await compact.goto(url)
      await showAllMissions(compact)
      await compact.getByRole('button', { name: 'Mission 1', exact: true }).press('Enter')
      if (!fallback) {
        await expect(compact.getByRole('heading', { name: 'Loading failed' })).toBeVisible({
          timeout: 45000,
        })
        await expect(notice(compact)).toBeVisible()
        await compact.getByRole('button', { name: 'Try again' }).click()
      }
      await bindGame(compact)
      assert.equal(await compact.evaluate(() => globalThis.testScene.world.outcome.level), 1)
      if (fallback) assert(missingFont > 0)
      checks.push(await inspect(compact, output, 800, 600, fallback ? 'fallback' : 'retry'))
      if (!fallback) checks.push(await checkHighlight(compact, output, 2))
      await compact.mouse.move(3, 3)
      await button(compact).focus()
      await compact.keyboard.press('Enter')
      await expect(notice(compact)).toHaveCount(0)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
  writeFileSync(join(output, 'screen-advice.json'), JSON.stringify(checks, null, 2))
  return checks
}
