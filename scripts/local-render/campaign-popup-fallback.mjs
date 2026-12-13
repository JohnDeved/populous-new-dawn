import assert from 'node:assert/strict'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'

// A fully opaque composited fallback covered a vertically mirrored region
// of the WebGL canvas in headless Chromium. DOM hit tests missed the hole.
export default async function campaignPopupFallback({ browser, url, output }) {
  const context = await browser.newContext({
    viewport: { width: 960, height: 720 },
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  try {
    await page.route('**/campaign-popup-tiles.png', route =>
      route.fulfill({ status: 200, contentType: 'image/png', body: 'invalid panel image' })
    )
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await openCampaignFromMainMenu(page)
    await page.getByRole('button', { name: 'Start Mission 1', exact: true }).click()
    await bindGame(page)
    await page.waitForFunction(
      () =>
        globalThis.testScene.messageModal ||
        globalThis.testScene.world.flyby.flags & 1 ||
        !globalThis.testScene.world.inputMask
    )
    await settleOpeningMessages(page)
    await page.getByRole('button', { name: 'Pause game', exact: true }).click()
    await page.waitForFunction(() => globalThis.testStore.getWorld().paused)
    await page.setViewportSize({ width: 640, height: 480 })
    await page.getByRole('button', { name: /Continue anyway/ }).click()
    const detail = page
      .locator('.campaign-messages details')
      .filter({ hasText: 'I have created my Reincarnation Site' })
    await detail.locator('summary').click()
    const panel = detail.locator('[data-native-campaign-panel][data-art-failed]')
    await panel.waitFor()
    const ok = panel.getByRole('button', { name: 'Dismiss campaign message', exact: true })
    const textBox = await panel.locator('p').boundingBox()
    assert.ok(textBox.height > 0 && textBox.y + textBox.height <= (await ok.boundingBox()).y)
    assert.equal(await ok.textContent(), 'OK')
    assert.deepEqual(await panel.boundingBox(), { x: 168, y: 15, width: 400, height: 160 })
    const png = await page.screenshot({ path: output + '/fallback.png', scale: 'device' })
    const result = await page.evaluate(async data => {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0)
      image.close()
      // 2x panel reflected across the horizontal center of the viewport.
      const { data: pixels } = ctx.getImageData(336, 610, 800, 320)
      let clear = 0
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] === 130 && pixels[i + 1] === 164 && pixels[i + 2] === 180) clear++
      return {
        size: [canvas.width, canvas.height],
        clear,
        turn: globalThis.testStore.getWorld().turn,
      }
    }, png.toString('base64'))
    assert.deepEqual(result.size, [1280, 960])
    assert.equal(result.clear, 0, 'The battlefield must remain drawn below the fallback panel')
    await ok.focus()
    await page.keyboard.press('Enter')
    await detail.waitFor({ state: 'detached' })
    assert.deepEqual(
      await page.evaluate(() => [
        globalThis.testStore.getWorld().paused,
        globalThis.testStore.getWorld().turn,
      ]),
      [true, result.turn]
    )
    assert.deepEqual(errors, [])
    return result
  } finally {
    await context.close()
  }
}
