import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openCampaignFromMainMenu, waitForStartupMenu } from '../browser-new-game.mjs'
import { bindGame, showAllMissions } from '../browser-game.mjs'
import { assertGlyphPixels, captureFrame } from './atlas-glyphs.mjs'

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
const { titles } = read('../../app/original-result-ui.json')
const art = read('../../public/original/world-selector/text/provenance.json')

async function compare(page, image, { text, box }, dpr, high = false) {
  const glyphs = Array.from(text, letter => {
    const { x, y, width, height } = art.fonts.title.glyphs[letter.charCodeAt(0) - 32]
    return { x, y, w: width, h: height }
  })
  const width = glyphs.reduce((sum, glyph) => sum + glyph.w, 0)
  const scale = (box.height * dpr) / art.fonts.title.cellHeight
  assert.ok(Number.isInteger(scale))
  assert.equal(box.width * dpr, width * scale)
  const match = await assertGlyphPixels(page, image, {
    atlas: `/original/world-selector/text/${high ? 'highlight' : 'title'}-font-c.png`,
    glyphs,
    width,
    height: art.fonts.title.cellHeight,
    scale,
    left: Math.round(box.x * dpr),
    top: Math.round(box.y * dpr),
  })
  return match.opaque
}

async function checkTouch(browser, url, output) {
  const context = await browser.newContext({
    viewport: { width: 640, height: 480 },
    hasTouch: true,
  })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await showAllMissions(page)
    await page.locator('[data-selector-font="true"]').waitFor()
    assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true)
    const buttons = page.getByRole('region', { name: 'All missions' }).getByRole('button')
    assert.equal(await buttons.count(), 23)
    const layouts = []
    for (const [width, height] of [
      [800, 600],
      [600, 480],
      [599, 480],
      [640, 480],
    ]) {
      await page.setViewportSize({ width, height })
      await buttons.first().scrollIntoViewIfNeeded()
      const boxes = await buttons.evaluateAll(items =>
        items.map(item => item.getBoundingClientRect().toJSON())
      )
      const frame = await buttons.first().evaluate(item => {
        const list = item.parentElement
        return { height: list.clientHeight, content: list.scrollHeight, top: list.scrollTop }
      })
      assert.ok(frame.height > 0 && frame.height < frame.content)
      assert.equal(frame.height % 44, 0)
      assert.equal(frame.top, 0)
      layouts.push({ width, height, frame, boxes })
      writeFileSync(join(output, 'touch.json'), JSON.stringify(layouts, null, 2))
      await page.screenshot({ path: join(output, `touch-${width}.png`) })
      for (const [index, box] of boxes.entries()) {
        assert.ok(box.height >= 44)
        assert.ok(box.x >= 0 && box.right <= width)
        for (const other of boxes.slice(0, index)) {
          assert.ok(
            box.top >= other.bottom ||
              box.bottom <= other.top ||
              box.left >= other.right ||
              box.right <= other.left,
            `Touch targets overlap at ${width} on mission ${index + 1}`
          )
        }
      }
      const last = buttons.nth(width < 600 ? 22 : 11)
      await last.scrollIntoViewIfNeeded()
      const bottom = await last.boundingBox()
      const scrolled = await last.evaluate(item => item.parentElement.scrollTop)
      assert.equal(scrolled + frame.height, frame.content)
      assert.ok(bottom.y >= 0 && bottom.y + bottom.height <= height)
      assert.equal(
        await last.evaluate(node => {
          const r = node.getBoundingClientRect()
          return node.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 2))
        }),
        true
      )
    }
    await page.screenshot({ path: join(output, 'touch-scrolled.png') })
    await buttons.nth(11).tap()
    await bindGame(page)
    const launched = await page.evaluate(() => globalThis.testScene.world.outcome.level)
    assert.equal(launched, 12)
    assert.deepEqual(errors, [])
    return { launched, layouts: layouts.map(({ width, height }) => [width, height]) }
  } finally {
    await context.close()
  }
}

export default async function selectorTitles({ page, context, browser, url, output }) {
  const report = { layouts: [], pixels: [], limits: 'Direct access is a browser adaptation.' }
  const save = () => writeFileSync(join(output, 'titles.json'), JSON.stringify(report, null, 2))
  report.touch = await checkTouch(browser, url, output)
  save()
  const button = name => page.getByRole('button', { name, exact: true })
  const controls = button('Browser controls')
  const rows = page.getByRole('button', { name: /^Mission \d+$/ })
  const direct = page.getByRole('region', { name: 'All missions', exact: true })
  const snap = file => page.screenshot({ path: join(output, `${file}.png`) })
  await page.setViewportSize({ width: 640, height: 480 })
  await openCampaignFromMainMenu(page)
  await page.locator('canvas[data-world-scene][data-ready="true"]').waitFor()
  await page.locator('[data-selector-font="true"][data-selector-highlight="true"]').waitFor()
  assert.equal(await controls.evaluate(node => node === document.activeElement), true)
  await button('Panel Mission 2').click()
  assert.equal(await button('Start Mission 2').isDisabled(), true)
  await controls.click()
  const inspector = page.getByRole('combobox', { name: 'Inspect campaign world', exact: true })
  const value = page.locator('[data-selector-label="Mission 2 : Locked"]')
  await value.waitFor()
  const valueBox = await value.boundingBox()
  const field = await inspector.boundingBox()
  assert.ok(valueBox.x >= field.x && valueBox.x + valueBox.width < field.x + field.width - 18)
  assert.ok(valueBox.y >= field.y && valueBox.y + valueBox.height <= field.y + field.height)
  assert.equal(await inspector.inputValue(), '2')
  await page.waitForFunction(
    () => document.querySelector('[data-direct] canvas[hidden]')?.width === 640
  )
  await snap('inspect')
  await button('All missions').focus()
  await page.keyboard.press('Tab')
  assert.equal(await inspector.evaluate(node => node === document.activeElement), true)
  // Test native type-ahead without opening a platform menu in a headless browser.
  // The last space keeps the prefix from matching Missions 10-19 first.
  await page.keyboard.type('Mission 1 ')
  await page.locator('[data-selector-label="Mission 1 : Available"]').waitFor({ timeout: 5000 })
  assert.equal(await inspector.inputValue(), '1')
  assert.equal(await button('Start Mission 1').isEnabled(), true)
  await snap('inspect-available')
  await button('All missions').click()
  await page.mouse.move(1, 1)
  await direct.waitFor()
  assert.equal(await rows.count(), 23)
  assert.equal(await page.locator('canvas[data-world-scene]').count(), 0)
  const still = page.locator('[data-direct="true"] canvas')
  await still.waitFor()
  report.still = await still.evaluate(canvas => {
    const { width, height } = canvas
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
    let lit = 0
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 80) lit++
    return { width, height, lit }
  })
  assert.equal(report.still.width, 640)
  assert.equal(report.still.height, 480)
  assert.ok(report.still.lit > 10)
  await controls.click()
  assert.equal(await direct.isVisible(), false)
  assert.equal(await rows.count(), 0, 'no covered launch targets')
  await page.locator('[data-selector-label="Voice control example"]').waitFor()
  await page.locator('[data-selector-label="Mission 1"]').waitFor()
  await snap('open-controls')
  await showAllMissions(page)
  await direct.waitFor()
  const heading = page.getByRole('heading', { name: 'Choose any playable mission', exact: true })
  assert.equal(await heading.evaluate(h => h === document.activeElement), true)
  await page.mouse.move(1, 1)
  const cdp = await context.newCDPSession(page)
  try {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree')
    report.accessible = nodes
      .filter(node => node.role?.value === 'button' && /^Mission \d+$/.test(node.name?.value))
      .map(node => [node.name.value, node.description?.value])
    assert.deepEqual(
      report.accessible,
      Array.from({ length: 23 }, (_, i) => [`Mission ${i + 1}`, titles[String(i + 1)]])
    )
    for (const [width, height, dpr] of [
      [640, 480, 1],
      [800, 600, 1],
      [1024, 768, 1],
      [1440, 1000, 1],
      [1920, 1080, 1],
      [1024, 768, 2],
      [390, 844, 1],
      [320, 480, 1],
    ]) {
      const id = `${width}x${height}-${dpr}`
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: dpr,
        mobile: false,
      })
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      )
      const names = await rows.evaluateAll(items =>
        items.map(control => {
          const node = control.querySelector('[data-selector-label]')
          const text = node.dataset.selectorLabel
          return {
            name: control.ariaLabel,
            text,
            box: node.getBoundingClientRect().toJSON(),
            hit: control.getBoundingClientRect().toJSON(),
            description: document.getElementById(control.getAttribute('aria-describedby'))
              ?.textContent,
          }
        })
      )
      assert.equal(names.length, 23)
      const left = await button('Fullscreen').boundingBox()
      const right = await controls.boundingBox()
      assert.ok(left.x + left.width <= right.x)
      assert.ok(right.x + right.width <= width)
      for (const [i, row] of names.entries()) {
        assert.equal(row.name, `Mission ${i + 1}`)
        assert.equal(row.text, titles[String(i + 1)])
        assert.equal(row.description, row.text)
        assert.ok(row.box.x >= row.hit.x && row.box.right <= row.hit.right + 0.01)
        assert.ok(row.box.x >= 0 && row.box.right <= width)
        assert.ok(row.box.top >= row.hit.top && row.box.bottom <= row.hit.bottom)
        if (width >= 640) assert.ok(row.box.bottom <= height, `${id} ${row.text}`)
        else assert.ok(row.hit.height >= 44)
      }
      const pic = await captureFrame(cdp, join(output, `${id}.png`), width, height, dpr)
      report.layouts.push({ id, names })
      save()
      if (
        width >= 640 &&
        Number.isInteger((names[0].box.height * dpr) / art.fonts.title.cellHeight)
      ) {
        let opaque = 0
        for (const row of names) opaque += await compare(page, pic, row, dpr)
        report.pixels.push({ id, opaque, count: names.length })
        save()
      }
    }
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride')
    await cdp.detach()
  }
  await controls.click()
  await button('All missions').click()
  await page.mouse.move(0, 0)
  await page.keyboard.press('Tab')
  assert.equal(await rows.first().evaluate(b => b === document.activeElement), true)
  const focused = await snap('first-focus')
  const [first] = report.layouts[0].names
  report.focusPixels = await compare(page, focused, first, 1, true)
  await button('Mission 14').hover()
  const hover = await snap('hover-long')
  report.hoverPixels = await compare(page, hover, report.layouts[0].names[13], 1, true)
  save()
  await page.setViewportSize({ width: 320, height: 480 })
  await button('Fullscreen').click()
  await page.waitForFunction(() => !!document.fullscreenElement)
  const exit = button('Exit fullscreen')
  await exit.waitFor()
  assert.equal(await exit.getAttribute('aria-pressed'), 'true')
  const dock = await exit.boundingBox(),
    right = await controls.boundingBox()
  assert.ok(dock.x + dock.width <= right.x)
  await snap('fullscreen')
  await exit.click()
  await page.waitForFunction(() => !document.fullscreenElement)
  await button('Fullscreen').waitFor()
  await controls.click()
  await button('All missions').click()
  assert.equal(await heading.evaluate(h => h === document.activeElement), true)
  for (let i = 0; i < 23; i++) {
    await page.keyboard.press('Tab')
    assert.equal(await rows.nth(i).evaluate(b => b === document.activeElement), true)
  }
  await page.waitForFunction(() => {
    const r = document.activeElement.getBoundingClientRect()
    return r.top >= 0 && r.bottom <= innerHeight
  })
  await snap('last-focus')
  await controls.click()
  await button('Campaign worlds').click()
  assert.equal(await button('Panel Mission 1').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('Start Mission 1').isEnabled(), true)
  await button('Panel Mission 2').click()
  assert.equal(await button('Start Mission 2').isDisabled(), true)
  await snap('locked')
  await page.setViewportSize({ width: 800, height: 600 })
  const blocked = []
  await page.route(/\/original\/world-selector\/text\/(?:highlight|title)-font-c\.png$/, route => {
    blocked.push(route.request().url().split('/').pop())
    return route.fulfill({ status: 200, contentType: 'image/png', body: 'invalid' })
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await waitForStartupMenu(page)
  await openCampaignFromMainMenu(page)
  await controls.click()
  await inspector.waitFor()
  assert.equal(await inspector.locator('option:checked').innerText(), 'Mission 1 · Available')
  await inspector.selectOption('2')
  assert.equal(await button('Start Mission 2').isDisabled(), true)
  assert.equal(await inspector.locator('..').locator('[data-selector-label]').count(), 0)
  await snap('inspect-text-fallback')
  await showAllMissions(page)
  await direct.waitFor()
  for (let i = 0; i < 14; i++) await page.keyboard.press('Tab')
  assert.equal(await button('Mission 14').evaluate(b => b === document.activeElement), true)
  assert.equal(await rows.count(), 23)
  assert.ok((await button('Mission 14').innerText()).includes(titles['14']))
  assert.ok(await button('Fullscreen').isVisible())
  assert.ok(await controls.isVisible())
  await page.waitForLoadState('networkidle')
  assert.deepEqual([...new Set(blocked)].toSorted(), ['highlight-font-c.png', 'title-font-c.png'])
  await snap('text-fallback')
  await page.keyboard.press('Enter')
  await bindGame(page)
  const launched = await page.evaluate(() => globalThis.testScene.world.outcome.level)
  assert.equal(launched, 14)
  report.launched = launched
  report.blocked = blocked
  save()
  return {
    touch: report.touch,
    accessible: report.accessible.length,
    layouts: report.layouts.map(x => x.id),
    pixels: report.pixels,
    focus: report.focusPixels,
    hover: report.hoverPixels,
    launched,
    blocked,
  }
}
