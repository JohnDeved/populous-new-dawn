import { bindGame, showAllMissions, settleOpeningMessages } from '../browser-game.mjs'
import { openCampaignFromMainMenu } from '../browser-new-game.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

// 0049d2a0 via check-native-tribe-frames.py (640×480 logical HUD).
const frames = [
  ['Dakini', 113, 11],
  ['Chumara', 126, 10],
  ['Matak', 137, 11],
]

async function checkStrip(page, output, label, pixelsPerUnit) {
  const shot = await page.screenshot({ path: join(output, `${label}.png`) })
  const result = await page.evaluate(
    async ({ png, factor }) => {
      const load = async src => {
        const image = new Image()
        image.src = src ?? `data:image/png;base64,${png}`
        await image.decode()
        return image
      }
      const panel = await load('/original/hud-panel.png')
      const artwork = await load('/original/hud-tribes.png')
      const screen = await load()
      if (screen.width !== globalThis.innerWidth * globalThis.devicePixelRatio)
        throw new Error('Screenshot device scale mismatch')
      const w = 20 * factor,
        h = 35 * factor
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingEnabled = false
      // The HUD repeats a 32×32 panel beneath transparent corners and gaps.
      ctx.save()
      ctx.scale(factor, factor)
      ctx.translate(-77, -113)
      ctx.fillStyle = ctx.createPattern(panel, 'repeat')
      ctx.fillRect(77, 113, 20, 35)
      ctx.restore()
      ctx.drawImage(artwork, 0, 0, w, h)
      const expected = ctx.getImageData(0, 0, w, h).data
      ctx.drawImage(screen, 77 * factor, 113 * factor, w, h, 0, 0, w, h)
      const actual = ctx.getImageData(0, 0, w, h).data
      const mismatch = actual.findIndex((value, i) => value !== expected[i])
      return { mismatch, pixels: w * h, dpr: globalThis.devicePixelRatio }
    },
    { png: shot.toString('base64'), factor: pixelsPerUnit }
  )
  assert.equal(result.mismatch, -1, `${label} first differing RGBA byte`)
  return result
}

async function checkHud(page, output, reports, dpr) {
  assert.equal(await page.evaluate(() => globalThis.testScene.world.outcome.level), 12)
  const hud = page.locator('.native-hud')
  await hud.waitFor()
  const button = name => hud.getByRole('button', { name: `Focus ${name} tribe`, exact: true })
  for (const [width, height, scale] of [
    [1600, 1000, 2],
    [800, 600, 1],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      expectedScale =>
        document.querySelector('.native-hud').getBoundingClientRect().width === 100 * expectedScale,
      scale
    )
    const advisory = page.getByRole('button', { name: /^Continue anyway/ })
    if (await advisory.isVisible()) await advisory.click()
    await page.mouse.move(400, 280)
    for (const [name, y, h] of frames) {
      const control = button(name)
      assert.deepEqual(await control.boundingBox(), {
        x: 77 * scale,
        y: y * scale,
        width: 20 * scale,
        height: h * scale,
      })
      assert(
        await control.evaluate(el => {
          const r = el.getBoundingClientRect()
          return [r.left + 0.5, r.right - 0.5].every(x =>
            [r.top + 0.5, r.bottom - 0.5].every(row =>
              el.contains(document.elementFromPoint(x, row))
            )
          )
        }),
        `${name} hit area`
      )
    }
    const label = `mission12-${scale}x-dpr${dpr}`
    if (scale === 2 && dpr === 1) await hud.screenshot({ path: join(output, 'after-hud.png') })
    const strip = await checkStrip(page, output, label, scale * dpr)
    assert.equal(strip.dpr, dpr)
    await button('Chumara').hover()
    assert(await button('Chumara').evaluate(el => el.matches(':hover')))
    await checkStrip(page, output, `${label}-hover`, scale * dpr)
    reports.push({ width, height, scale, ...strip })
  }
  if (dpr !== 1) return
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.waitForFunction(
    () => document.querySelector('.native-hud').getBoundingClientRect().width === 200
  )
  for (const [name] of frames) {
    const before = await page.evaluate(() => globalThis.testScene.cameraPosition)
    if (name === 'Chumara') await button(name).press('Enter')
    else await button(name).click()
    await page.waitForFunction(({ x, y }) => {
      const s = globalThis.testScene
      return !s.cameraMotion.active && (s.cameraPosition.x !== x || s.cameraPosition.y !== y)
    }, before)
    const { position, target } = await page.evaluate(() => {
      const s = globalThis.testScene
      const { x, y, angle } = s.cameraPosition
      return { position: { x, y, angle }, target: s.cameraMotion.target }
    })
    assert.deepEqual(position, target)
    reports.push({ name, position })
  }
}

export default async function tribeFrames({ page, openMission, output, browser, url }) {
  const reports = []
  await openMission(12, { settleMessages: true })
  await checkHud(page, output, reports, 1)
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 2,
  })
  try {
    const retina = await context.newPage()
    const errors = []
    retina.on('pageerror', err => errors.push(err.message))
    await retina.goto(url)
    await openCampaignFromMainMenu(retina)
    await showAllMissions(retina)
    await retina.getByRole('button', { name: 'Mission 12', exact: true }).click()
    await bindGame(retina)
    await retina.waitForFunction(
      () =>
        globalThis.testScene.messageModal ||
        globalThis.testScene.world.flyby.flags & 1 ||
        !globalThis.testScene.world.inputMask
    )
    await settleOpeningMessages(retina)
    await retina.waitForFunction(() => !globalThis.testScene.world.inputMask)
    await checkHud(retina, output, reports, 2)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
  writeFileSync(join(output, 'tribes.json'), JSON.stringify(reports, null, 2))
  return reports
}
