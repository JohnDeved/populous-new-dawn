import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'
import { audioOptionsControl, closeAudioOptions, observeOptionsAudio, openAudioOptions } from '../browser-options-audio.mjs'

// A fresh visitor hears the game without opening Options. Turning sound off is
// remembered on the next visit, and works while the first samples still load.
// Audio state is observed, never set.
export default async function defaultSound({ browser, url, output }) {
  const newContext = () => browser.newContext({ viewport: { width: 1024, height: 768 } })
  const context = await newContext()
  let slow
  const checks = [], errors = []
  try {
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(String(error)))
    const play = async page => {
      await openCampaignFromMainMenu(page)
      await page.getByRole('button', { name: 'Start Mission 1', exact: true }).click()
      await bindGame(page)
    }
    const audio = () => page.evaluate(observeOptionsAudio)

    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('[data-startup-logo]').waitFor()
    assert.equal((await audio()).context, null, 'no AudioContext before the first click or key')
    await page.keyboard.press('a')
    await page.waitForFunction(observeOptionsAudio, { enabled: true }, { timeout: 60000 })
    const menu = await audio()
    assert.deepEqual(menu, { enabled: true, paused: true, context: 'suspended', mediaPaused: true, backgroundScheduled: false })
    checks.push('the first key prepares the sound, and the main menu keeps it paused')

    const trailer = page.locator('[data-coming-soon]')
    await page.getByRole('button', { name: 'Coming Soon', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('[data-coming-soon] video')?.currentTime > .5)
    assert.deepEqual(await trailer.locator('video').evaluate(v => [v.muted, v.paused, v.volume]), [false, false, .35])
    assert.equal((await audio()).mediaPaused, true)
    await trailer.getByRole('button', { name: 'Skip trailer', exact: true }).click()
    await trailer.waitFor({ state: 'hidden' })
    checks.push('the trailer plays with sound at the saved volume, without game music under it')

    await play(page)
    const playing = { enabled: true, paused: false, context: 'running', mediaPaused: false, backgroundScheduled: true }
    await page.waitForFunction(observeOptionsAudio, playing, { timeout: 30000 })
    checks.push('a mission plays sound and music without opening Options')

    await settleOpeningMessages(page)
    const entry = await openAudioOptions(page)
    const control = audioOptionsControl(page)
    assert.equal(await control.getAttribute('aria-label'), '♪ Sound on')
    await page.screenshot({ path: resolve(output, 'default-sound-options.png') })
    const drawn = () => page.evaluate(() => window.testSceneRef.current.renderer.info.render.frame)
    await page.waitForTimeout(500)
    const frozen = await drawn()
    await page.waitForTimeout(1500)
    assert.equal(await drawn(), frozen, 'an open menu draws no new world frames while sound is on')
    checks.push('an open menu holds its frame while sound is on')
    await control.click()
    await closeAudioOptions(page, entry)
    assert.equal((await audio()).enabled, false)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('[data-startup-logo]').waitFor()
    await page.keyboard.press('a')
    await play(page)
    await page.waitForTimeout(2000)
    assert.deepEqual([(await audio()).enabled, (await audio()).context], [false, null])
    checks.push('turning sound off is remembered on the next visit')

    slow = await newContext()
    const held = []
    await slow.route('**/original/audio/**', route => { held.push(route) })
    const slowPage = await slow.newPage()
    slowPage.on('pageerror', error => errors.push(String(error)))
    await slowPage.goto(url, { waitUntil: 'domcontentloaded' })
    await slowPage.locator('[data-startup-logo]').waitFor()
    await slowPage.keyboard.press('a')
    await play(slowPage)
    await settleOpeningMessages(slowPage)
    assert.ok(held.length > 0, 'samples are still loading')
    const slowEntry = await openAudioOptions(slowPage)
    const slowControl = audioOptionsControl(slowPage)
    assert.equal(await slowControl.getAttribute('aria-label'), '♪ Sound on')
    await slowControl.click()
    await slowPage.waitForFunction(() => document.querySelector('[data-option-key="audio"]')?.getAttribute('aria-label') === '♫ Enable sound')
    await closeAudioOptions(slowPage, slowEntry)
    await slow.unroute('**/original/audio/**')
    await Promise.all(held.map(route => route.continue().catch(() => {})))
    await slowPage.waitForTimeout(5000)
    assert.equal((await slowPage.evaluate(observeOptionsAudio)).enabled, false)
    checks.push('sound can be turned off while its samples load, and stays off')
    assert.deepEqual(errors, [])
  } finally {
    await slow?.close()
    await context.close()
  }
  const result = { checks, limits: ['Audio state only; nothing was measured acoustically', 'Desktop Chromium'] }
  writeFileSync(resolve(output, 'default-sound.json'), JSON.stringify(result, null, 2))
  return result
}
