import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { openCampaignFromMainMenu, waitForStartupMenu } from '../browser-new-game.mjs'
import { readCommittedCheckpoint } from './checkpoint-observer.mjs'
import {
  coldLookupFailure,
  skipPauseIntroduction,
  waitForPauseStartup,
} from './original-pause-checkpoint-recovery.mjs'

const help = 'Browser compatibility and help'
const back = 'Back to Options'
const retry = 'Retry checkpoint lookup'
const notice = '[aria-label="Browser checkpoint recovery"]'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const active = locator => locator.evaluate(element => element === document.activeElement)

async function openHelp(page) {
  await button(page, 'Options').click()
  await button(page, help).focus()
  await page.keyboard.press('Enter')
  const heading = page.getByRole('heading', { name: help, exact: true })
  await heading.waitFor()
  assert.ok(await active(heading))
  assert.equal(await heading.evaluate(h => h.parentElement.scrollTop), 0)
}

async function closeHelp(page) {
  await page.keyboard.press('Escape')
  assert.ok(await active(button(page, help)))
  await page.keyboard.press('Escape')
  assert.ok(await active(button(page, 'Options')))
}

// Check the rendered elements in the scaled dialog, including the ink at both
// edges of each row. Only the pause help contents may scroll.
async function layout(page, selector) {
  return page.locator(selector).evaluate(node => {
    const box = el => el.getBoundingClientRect()
    const area = box(node)
    const visible = el => box(el).width > 0 && box(el).height > 0
    const overlaps = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y
    const obstacles = [
      ...document.querySelectorAll(
        '[data-frontend-badge-vector], [data-frontend-badge], [data-fullscreen-control] button'
      ),
    ].filter(visible)
    const rows = [...node.querySelectorAll('h2, button, p, select, i')].filter(visible)
    const frontend = node.closest('[data-skin="frontend"]')
    return {
      onscreen:
        area.x >= -1 &&
        area.y >= -1 &&
        area.right <= innerWidth + 1 &&
        area.bottom <= innerHeight + 1,
      fits:
        rows.length > 0 &&
        rows.every(el => box(el).left >= area.left - 1 && box(el).right <= area.right + 1),
      clear: obstacles.every(
        el => !(frontend ? rows : [node]).some(row => overlaps(box(row), box(el)))
      ),
      scrolls: node.scrollHeight > node.clientHeight + 1,
    }
  })
}

export default async function ({ page, browser, url, output, receipt, signal }) {
  const panel = '[data-original-options] section[aria-label="' + help + '"]'
  const captures = []
  const shot = async (scene, selector = notice, [width, height] = [640, 480], target = page) => {
    signal.throwIfAborted()
    await target.setViewportSize({ width, height })
    await target.mouse.move(2, 2)
    await target.evaluate(
      () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    )
    const dpr = await target.evaluate(() => devicePixelRatio)
    const file = scene + '-' + width + 'x' + height + '-dpr' + dpr + '.png'
    const geometry = await layout(target, selector)
    await target.screenshot({ path: resolve(output, file) })
    captures.push({ file, width, height, dpr, geometry })
    assert.deepEqual(
      geometry,
      { onscreen: true, fits: true, clear: true, scrolls: scene.startsWith('pause') },
      file
    )
  }
  const views = async (scene, selector) => {
    for (const size of [
      [640, 480],
      [1440, 810],
      [900, 360],
    ])
      await shot(scene, selector, size)
  }
  await openHelp(page)
  assert.ok(await page.locator(panel + ' h2 i').count())
  await views('frontend', panel)
  await page.keyboard.press('Tab')
  assert.ok(await active(button(page, back)))
  await closeHelp(page)

  await page.setViewportSize({ width: 960, height: 720 })
  await openCampaignFromMainMenu(page)
  await button(page, 'Start Mission 1').click()
  await bindGame(page)
  if (await button(page, 'Continue anyway').isVisible())
    await button(page, 'Continue anyway').click()
  if ((await waitForPauseStartup(page)) === 'skip') await skipPauseIntroduction(page)
  await settleOpeningMessages(page)
  await button(page, 'Game settings').click()
  await openHelp(page)
  const frozen = () =>
    page.evaluate(() => {
      const world = window.testStore.getWorld()
      return { paused: world.paused, time: world.time, turn: world.turn }
    })
  const before = await frozen()
  assert.ok(before.paused)
  const renderer = await page.evaluate(() => {
    const gl = window.testSceneRef.current.renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  })
  await views('pause', panel)
  await button(page, 'Zoom in').click()
  const size = page.getByRole('combobox', { name: 'HUD size' })
  await size.selectOption('1.5')
  assert.equal(await size.inputValue(), '1.5')
  await size.selectOption('auto')
  await button(page, back).focus()
  await shot('pause-bottom', panel, [960, 720])
  assert.ok(await page.locator(panel).evaluate(el => el.scrollTop > 0))
  await button(page, back).click()
  assert.ok(await active(button(page, help)))
  await page.keyboard.press('Escape')
  await openHelp(page)
  await closeHelp(page)
  assert.deepEqual(await frozen(), before)

  await button(page, 'Save Game').click()
  await button(page, 'Save checkpoint').click()
  await page.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  const saved = await readCommittedCheckpoint(page)
  assert.equal(saved.level, 1)
  await page.addInitScript(coldLookupFailure)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitForStartupMenu(page)
  await button(page, retry).focus()
  await views('retry')
  await page.keyboard.down('Enter')
  try {
    await page.waitForFunction(() => typeof window.finishPauseLookup === 'function')
    assert.ok(await button(page, retry).isDisabled())
    assert.ok(await active(button(page, 'Load Game')))
    await shot('pending')
    await page.evaluate(() => window.finishPauseLookup())
    await page.locator(notice).waitFor({ state: 'hidden' })
    await page.keyboard.down('Enter')
  } finally {
    await page.keyboard.up('Enter')
  }
  assert.ok(await active(button(page, 'Load Game')))
  assert.equal(await button(page, 'Load Game').getAttribute('aria-disabled'), 'false')
  assert.equal(await page.evaluate(() => window.pauseLookupAttempts), 2)
  assert.deepEqual(await readCommittedCheckpoint(page), saved)
  await button(page, 'Load Game').click()
  await bindGame(page)
  assert.equal(await page.evaluate(() => window.testStore.getWorld().outcome.level), saved.level)
  assert.deepEqual(await readCommittedCheckpoint(page), saved)

  await checkFallbacks(browser, url, panel, shot)
  assert.deepEqual(receipt.errors, [])
  return {
    captures,
    renderer,
    saved,
    before,
    limits: [
      'Public menus and real Mission 1 save. First database open fails, second success is delayed.',
      'Isolated contexts for missing fonts, unavailable storage and a seeded incompatible record.',
      'Browser presentation and input only. No native pixel or hardware timing claim.',
    ],
  }
}

// Both records live in new disposable contexts. No existing save is overwritten.
async function checkFallbacks(browser, url, panel, shot) {
  for (const unavailable of [true, false]) {
    const context = await browser.newContext({
      viewport: { width: 640, height: 480 },
      deviceScaleFactor: 2,
    })
    try {
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(String(error)))
      if (unavailable) {
        await page.addInitScript(() =>
          Object.defineProperty(window, 'indexedDB', { value: undefined })
        )
        await page.route(/\/original\/frontend\/fe(ft|hi|lo)33we\.png$/, route =>
          route.fulfill({ status: 200, contentType: 'image/png', body: '' })
        )
      }
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await waitForStartupMenu(page)
      if (!unavailable) {
        await page.evaluate(checkLegacyRecord, true)
        await page.reload({ waitUntil: 'domcontentloaded' })
        await waitForStartupMenu(page)
      }
      const message = unavailable
        ? 'Browser storage is unavailable.'
        : 'The stored save has not been changed.'
      await page.locator(notice).getByRole('status').filter({ hasText: message }).waitFor()
      assert.equal(await button(page, retry).count(), 0)
      assert.equal(await button(page, 'Load Game').getAttribute('aria-disabled'), 'true')
      await shot(unavailable ? 'unavailable' : 'incompatible', notice, [640, 480], page)
      if (unavailable) {
        await openHelp(page)
        assert.equal(await page.locator(panel + ' i').count(), 0)
        assert.ok(await page.getByText('battlefield menu.', { exact: true }).isVisible())
        await shot('fallback', panel, [640, 480], page)
        await closeHelp(page)
      } else {
        assert.deepEqual(await page.evaluate(checkLegacyRecord, false), {
          version: -1,
          marker: 'preserve',
        })
      }
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
}

async function checkLegacyRecord(write) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('populous-new-dawn', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('checkpoints')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('checkpoints', write ? 'readwrite' : 'readonly')
      const store = tx.objectStore('checkpoints')
      const request = write
        ? store.add({ version: -1, marker: 'preserve' }, 'latest')
        : store.get('latest')
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
