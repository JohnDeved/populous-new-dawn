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

// 0049d690 submissions in control order. See decomp/research/guard-posts.md.
// Each entry gives x, y, width, height at 640x480 and the atlas column.
const icons = [
  [7, 211, 36, 43, 0],
  [54, 211, 35, 43, 37],
  [6, 263, 38, 47, 73],
  [52, 264, 38, 44, 112],
  [6, 317, 38, 47, 151],
  [52, 319, 38, 43, 190],
  [8, 373, 35, 43, 229],
  [54, 373, 35, 43, 265],
  [8, 427, 35, 43, 301],
]
const frame = i => [2 + 46 * (i % 2), 206 + 54 * Math.floor(i / 2), 46, 52]

// Compare the real composited crop at 1x with the nine original frame pieces
// and icon independently. Only the transparent holes expose the live dock.
async function compare({ bytes, state, icon, position, post }) {
  async function decode(blob) {
    const image = await createImageBitmap(blob)
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    image.close()
    return ctx.getImageData(0, 0, canvas.width, canvas.height)
  }
  const asset = async name => decode(await (await fetch('/original/' + name + '.png')).blob())
  const actual = await decode(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
  const border = await asset('building-button-' + state)
  const pressed = state === 'pressed'
  const art = await asset(
    pressed ? 'building-icons-pressed' : post ? 'guard-post-icon' : 'building-icons'
  )
  const [left, top, width, height] = position
  const [ix, iy, w, h, column] = icon
  const sample = (image, x, y) =>
    new Uint32Array(image.data.buffer, 4 * (y * image.width + x), 1)[0]
  const tile = (pixel, size) =>
    pixel < 8 ? pixel : pixel >= size - 8 ? 24 - size + pixel : 8 + (pixel % 8)
  if (actual.width !== width || actual.height !== height) throw Error('Unexpected control size')
  let checked = 0,
    mismatches = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x + left - ix,
        v = y + top - iy
      const foreground =
        u >= 0 && u < w && v >= 0 && v < h ? sample(art, u + (post && !pressed ? 0 : column), v) : 0
      const expected = foreground || sample(border, tile(x, width), tile(y, height))
      if (!expected) continue
      checked++
      if (expected !== sample(actual, x, y)) mismatches++
    }
  return { checked, mismatches }
}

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
        const skip = page.locator('.skip-introduction')
        if (await skip.isVisible()) await skip.click()
        if (await page.evaluate(() => !window.testScene.world.inputMask)) break
      }
      await settleOpeningMessages(page)
      assert.equal(await page.evaluate(() => window.testScene.world.outcome.level), mission)
      await button('buildings B').click()
      const cards = page.locator('.building-card')
      await cards.nth(8).waitFor()
      if (mission === 16) {
        for (const [width, height, scale] of [
          [640, 480, 0.96],
          [1024, 768, 1.5],
          [1440, 1000, 2],
          [800, 600, 1],
        ]) {
          await page.setViewportSize({ width, height })
          await page.waitForFunction(
            s =>
              Number(
                getComputedStyle(document.querySelector('.native-hud')).getPropertyValue(
                  '--hud-scale'
                )
              ) === s,
            scale
          )
          const advisory = page.getByRole('button', { name: /^Continue anyway/ })
          if (await advisory.isVisible()) await advisory.click()
          await page.mouse.move(width - 80, height - 80)
          const boxes = await cards.evaluateAll((nodes, s) => {
            const box = e => {
              const r = e.getBoundingClientRect()
              return [r.x, r.y, r.width, r.height].map(n => Number((n / s).toFixed(3)))
            }
            return nodes.map(b => {
              const r = b.getBoundingClientRect()
              const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
              if (!b.contains(hit)) throw Error('Obstructed slot: ' + b.getAttribute('aria-label'))
              return [box(b), box(b.querySelector('i'))]
            })
          }, scale)
          record({ mission, width, scale, boxes })
          await page.screenshot({ path: join(output, 'm16-' + width + '.png') })
          assert.deepEqual(
            boxes,
            icons.map((icon, i) => [frame(i), icon.slice(0, 4)])
          )
        }
      }
      for (const i of mission === 1 ? [0, 1, 8] : icons.keys()) {
        const card = cards.nth(i)
        const b = await card.boundingBox()
        const enter = () => page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
        const leave = () => page.mouse.move(531, 421)
        const enabled = mission === 16 || i !== 1
        async function check(phase, state) {
          const info = await card.evaluate(e => {
            const s = getComputedStyle(e),
              icon = getComputedStyle(e.querySelector('i'))
            return {
              frame: s.borderImageSource,
              art: icon.backgroundImage,
              visible: icon.visibility,
              opacity: Number(s.opacity),
              mode: window.testScene.world.mode,
            }
          })
          const path = join(output, 'm' + mission + '-' + (i + 23) + '-' + phase + '.png')
          const shot =
            mission === 1
              ? await page.locator('.building-list').screenshot({ path })
              : await card.screenshot({ path })
          const pixels =
            mission === 16
              ? await page.evaluate(compare, {
                  bytes: [...shot],
                  state,
                  icon: icons[i],
                  position: frame(i),
                  post: i === 8,
                })
              : null
          record({ mission, i, phase, state, info, pixels })
          assert.ok(info.frame.endsWith('/building-button-' + state + '.png")'), info.frame)
          assert.equal(info.visible, enabled ? 'visible' : 'hidden')
          assert.ok(Math.abs(info.opacity - (enabled ? 1 : 85 / 255)) < 0.000001)
          assert.equal(info.art.includes('building-icons-pressed.png'), state === 'pressed')
          if (pixels) {
            assert.ok(pixels.checked > 2300)
            assert.equal(pixels.mismatches, 0)
          }
        }
        await leave()
        await check('rest', 'normal')
        await enter()
        await check('hover', 'hover')
        await page.mouse.down()
        await check('down', enabled ? 'pressed' : 'hover')
        await page.mouse.up()
        await check('release', 'hover')
        await leave()
        await check('away', 'normal')
        assert.equal(await card.getAttribute('aria-pressed'), String(enabled))
        if (mission === 1) {
          await enter()
          await page.mouse.down({ button: 'right' })
          await check('right', enabled ? 'pressed' : 'hover')
          await leave()
          await check('drag', 'normal')
          await enter()
          await check('return', 'hover')
          await page.mouse.up({ button: 'right' })
        }
        await button('spells').click()
        await button('buildings B').click()
        if (mission === 1 && i === 0) {
          // Simulate the shell intercepting release and click when a message opens mid-press.
          await enter()
          await page.mouse.down()
          await check('before-intercept', 'pressed')
          const intercepted = await page.evaluateHandle(() => {
            const events = []
            for (const type of ['pointerup', 'click']) {
              document.addEventListener(
                type,
                event => {
                  events.push(event.type)
                  event.preventDefault()
                  event.stopPropagation()
                },
                { capture: true, once: true }
              )
            }
            return events
          })
          await page.mouse.up()
          assert.deepEqual(await intercepted.jsonValue(), ['pointerup', 'click'])
          await intercepted.dispose()
          await check('intercepted', 'hover')
          assert.equal(await card.getAttribute('aria-pressed'), 'false')
        }
      }
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
  return events.length
}
