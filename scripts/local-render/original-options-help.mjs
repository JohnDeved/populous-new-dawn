import assert from 'node:assert/strict'
import { resolve as resolvePath } from 'node:path'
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
    const area = node.getBoundingClientRect()
    const obstacles = [
      ...document.querySelectorAll(
        '[data-frontend-badge-vector], [data-frontend-badge], [data-fullscreen-control] button'
      ),
    ]
      .map(element => element.getBoundingClientRect())
      .filter(box => box.width && box.height)
    const rows = [...node.querySelectorAll('h2, button, p, select, i')]
      .map(element => element.getBoundingClientRect())
      .filter(box => box.width && box.height)
    const frontend = node.closest('[data-skin="frontend"]')
    return {
      onscreen:
        area.x >= -1 &&
        area.y >= -1 &&
        area.right <= innerWidth + 1 &&
        area.bottom <= innerHeight + 1,
      fits:
        rows.length > 0 &&
        rows.every(row => row.left >= area.left - 1 && row.right <= area.right + 1),
      clear: obstacles.every(obstacle =>
        (frontend ? rows : [area]).every(
          row =>
            row.right <= obstacle.left ||
            row.left >= obstacle.right ||
            row.bottom <= obstacle.top ||
            row.top >= obstacle.bottom
        )
      ),
      scrolls: node.scrollHeight > node.clientHeight + 1,
    }
  })
}

export default async function checkOptionsHelp({ page, browser, url, output, receipt, signal }) {
  const panel = `[data-original-options] section[aria-label="${help}"]`
  const captures = []
  const shot = async (scene, selector = notice, [width, height] = [640, 480], target = page) => {
    signal.throwIfAborted()
    await target.setViewportSize({ width, height })
    await target.mouse.move(2, 2)
    await target.evaluate(
      () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    )
    const dpr = await target.evaluate(() => devicePixelRatio)
    const file = `${scene}-${width}x${height}-dpr${dpr}.png`
    const geometry = await layout(target, selector)
    await target.screenshot({ path: resolvePath(output, file) })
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
  assert.ok(await page.locator(`${panel} h2 i`).count())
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
      const world = globalThis.testStore.getWorld()
      return { paused: world.paused, time: world.time, turn: world.turn }
    })
  const before = await frozen()
  assert.ok(before.paused)
  const renderer = await page.evaluate(() => {
    const gl = globalThis.testSceneRef.current.renderer.getContext()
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
  assert.ok(saved.turn > 0)
  assert.equal(saved.turn, before.turn)
  await page.addInitScript(coldLookupFailure)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await waitForStartupMenu(page)
  await button(page, retry).focus()
  await views('retry')
  await page.keyboard.down('Enter')
  try {
    await page.waitForFunction(() => typeof globalThis.finishPauseLookup === 'function')
    assert.ok(await button(page, retry).isDisabled())
    assert.ok(await active(button(page, 'Load Game')))
    await shot('pending')
    await page.evaluate(() => globalThis.finishPauseLookup())
    await page.locator(notice).waitFor({ state: 'hidden' })
    await page.keyboard.down('Enter')
  } finally {
    await page.keyboard.up('Enter')
  }
  assert.ok(await active(button(page, 'Load Game')))
  assert.equal(await button(page, 'Load Game').getAttribute('aria-disabled'), 'false')
  assert.equal(await page.evaluate(() => globalThis.pauseLookupAttempts), 2)
  assert.deepEqual(await readCommittedCheckpoint(page), saved)
  await page.evaluate(observeLoad)
  await button(page, 'Load Game').click()
  const loaded = await page.evaluate(() => globalThis.optionsLoad)
  assert.deepEqual(loaded, { level: saved.level, turn: saved.turn, time: saved.time })
  await bindGame(page)
  assert.equal(
    await page.evaluate(() => globalThis.testStore.getWorld().outcome.level),
    saved.level
  )
  assert.deepEqual(await readCommittedCheckpoint(page), saved)

  await checkFallbacks(browser, url, panel, shot)
  assert.deepEqual(receipt.errors, [])
  return {
    captures,
    renderer,
    saved,
    loaded,
    before,
    limits: [
      'Public menus and real Mission 1 save. First database open fails, second success is delayed.',
      'Isolated contexts for missing fonts, unavailable storage and a seeded incompatible record.',
      'Browser presentation and input only. No native pixel or hardware timing claim.',
    ],
  }
}

// Observe the first replacement before the running scene advances a turn.
function observeLoad() {
  const main = document.querySelector('main')
  let fiber = main[Object.keys(main).find(key => key.startsWith('__reactFiber'))]
  for (; fiber; fiber = fiber.return) {
    for (let hook = fiber.memoizedState; hook; hook = hook.next) {
      const store = hook.memoizedState
      if (!store?.getCheckpointReadStatus || !store?.getWorld || !store?.subscribe) continue
      const previous = store.getWorld()
      const unsubscribe = store.subscribe(() => {
        const world = store.getWorld()
        if (world === previous) return
        globalThis.optionsLoad = { level: world.outcome?.level, turn: world.turn, time: world.time }
        unsubscribe()
      })
      return
    }
  }
  throw new Error('Home store missing before Load Game')
}

// Each storage case has its own disposable context. Never overwrite an existing save.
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
          Object.defineProperty(globalThis, 'indexedDB', { value: undefined })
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
        assert.equal(await page.locator(`${panel} i`).count(), 0)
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
    request.addEventListener('upgradeneeded', () => request.result.createObjectStore('checkpoints'))
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () => reject(request.error))
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('checkpoints', write ? 'readwrite' : 'readonly')
      const store = tx.objectStore('checkpoints')
      const request = write
        ? store.add({ version: -1, marker: 'preserve' }, 'latest')
        : store.get('latest')
      tx.addEventListener('complete', () => resolve(request.result))
      tx.addEventListener('abort', () => reject(tx.error))
    })
  } finally {
    db.close()
  }
}
