import assert from 'node:assert/strict'
import { showAllMissions, bindGame } from '../browser-game.mjs'
import { writeFileSync } from 'node:fs'
export default async function campaignPopup({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 2', exact: true }).click()
  await bindGame(page)
  const panel = page.locator('.campaign-messages details[open] > div')
  await panel.waitFor({ state: 'visible' })
  await page.waitForFunction(() => globalThis.testScene.messageModal)
  const cdp = await page.context().newCDPSession(page)
  const rows = []
  const expected = {
    ultrawide: [765, 45, 2160, 400],
    standard: [263, 24, 648, 312],
    retina: [263, 24, 648, 312],
    wide: [371, 28, 1008, 240],
    compact: [168, 15, 400, 208],
    small: [194, 18, 512, 192],
    desktop: [372, 31, 896, 416],
  }
  const ok = panel.getByRole('button', { name: 'Dismiss campaign message', exact: true })
  for (const [width, height, deviceScaleFactor, label] of [
    [1024, 768, 1, 'standard'],
    [1600, 900, 1, 'wide'],
    [1024, 768, 2, 'retina'],
    [640, 480, 1, 'compact'],
    [600, 420, 1, 'western4'],
    [800, 600, 1, 'small'],
    [3440, 1440, 1, 'ultrawide'],
    [1440, 1000, 1, 'desktop'],
  ]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile: false,
    })
    await page.waitForFunction(
      ([w, h, d]) =>
        globalThis.innerWidth === w && globalThis.innerHeight === h && devicePixelRatio === d,
      [width, height, deviceScaleFactor]
    )
    const advisory = page.getByRole('button', { name: /Continue anyway/ })
    if (await advisory.isVisible()) await advisory.click()
    await page.waitForFunction(
      ([font, box]) => {
        const p = document.querySelector('[data-native-campaign-panel]'),
          b = p?.getBoundingClientRect()
        return (
          p?.dataset.font === font &&
          p.querySelector('p [data-popup-glyph]') &&
          (!box || JSON.stringify([b.x, b.y, b.width, b.height]) === JSON.stringify(box))
        )
      },
      [label === 'western4' ? '4' : '3', expected[label]],
      { timeout: 5000 }
    )
    await page.evaluate(async () => {
      await Promise.all(
        [
          ...new Set(
            [...document.querySelectorAll('[data-native-campaign-panel] i')].map(
              e => getComputedStyle(e).backgroundImage
            )
          ),
        ].map(src => {
          const image = new Image()
          image.src = src.slice(5, -2)
          return image.decode()
        })
      )
    })
    const state = await panel.evaluate(el => {
      const w = globalThis.testStore.getWorld(),
        rect = node => {
          let b = node.getBoundingClientRect()
          return [b.x, b.y, b.width, b.height]
        }
      return {
        level: w.outcome.level,
        turn: w.turn,
        paused: w.paused,
        modal: globalThis.testScene.messageModal,
        slots: w.messages.slots.filter(Boolean).map(m => [m.stringId, m.flags, m.serial]),
        summary: rect(el.parentElement.querySelector('summary')),
        font: el.dataset.font,
        skip: rect(document.querySelector('.skip-introduction')),
        failed: el.hasAttribute('data-art-failed'),
        panel: rect(el),
        text: el.querySelector('p')?.textContent,
        buttons: [...el.querySelectorAll('button')].map(b => [b.ariaLabel, rect(b)]),
        hud: rect(document.querySelector('.native-hud')),
        glyphs: el.querySelectorAll('[data-popup-glyph]').length,
      }
    })
    console.log(label, JSON.stringify(state))
    writeFileSync(output + '/' + label + '.json', JSON.stringify(state))
    const png = Buffer.from(
      (await cdp.send('Page.captureScreenshot', { format: 'png' })).data,
      'base64'
    )
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20)],
      [width * deviceScaleFactor, height * deviceScaleFactor]
    )
    writeFileSync(output + '/' + label + '.png', png)
    assert.equal(state.modal, true)
    assert.equal(state.paused, true)
    assert.equal(state.level, 2)
    assert.deepEqual(state.slots, [[641, 0x80050, 0]])
    assert.equal(
      state.text,
      'Now we must face the Matak Tribe. I sense many Warriors ready to stand against us. In my vision we are aided by magic from a Stone Head. There must be a way to reach it...'
    )
    if (label === 'standard') assert.equal(state.glyphs, 169)
    assert.ok(state.glyphs > 150)
    assert.equal(state.failed, false)
    assert.equal(state.summary[0], state.hud[2])
    assert.equal(state.buttons.length, 1)
    const [x, y, w, h] = state.panel
    assert.ok(x >= state.hud[2] && x + w <= width && y >= 0 && y + h <= state.skip[1])
    if (rows.length) assert.equal(state.turn, rows[0].turn)
    rows.push(state)
  }
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !globalThis.testScene.messageModal)
  await page.locator('.campaign-messages details[data-message-serial="0"] summary').click()
  await page.waitForFunction(() => globalThis.testScene.messageModal)
  await ok.waitFor()
  const frame = () =>
    ok
      .locator('i')
      .first()
      .evaluate(e => getComputedStyle(e).backgroundImage)
  assert.match(await frame(), /hud-button\.png/)
  await ok.hover()
  assert.match(await frame(), /hud-button-selected\.png/)
  await page.mouse.down()
  assert.match(await frame(), /hud-button-hover\.png/)
  assert.equal(await panel.isVisible(), true)
  await page.mouse.up()
  await page.waitForFunction(
    () => !globalThis.testScene.messageModal && !globalThis.testStore.getWorld().messages.slots[0]
  )
  await page.getByRole('button', { name: /^Skip introduction/ }).click()
  await page.waitForFunction(() => !globalThis.testStore.getWorld().inputMask)
  return { rows, release: true, skip: true }
}
