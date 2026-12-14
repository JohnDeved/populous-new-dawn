import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import hud from '../../app/original-hud.json' with { type: 'json' }

// Compare all opaque pixels. Transparent areas show the live terrain and sky.
async function assertClockPixels(page, image, glyphs, frameWidth, frameHeight, scale) {
  const match = await page.evaluate(
    async ({ encoded, rects, width, height, dpr }) => {
      const actual = await createImageBitmap(
        new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], { type: 'image/png' })
      )
      const size = [actual.width, actual.height]
      const img = new Image()
      img.src = '/original/hud.png'
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = width * dpr
      canvas.height = height * dpr
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data
      ctx.drawImage(actual, 0, 0)
      actual.close()
      const seen = pixels()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.scale(dpr, dpr)
      ctx.imageSmoothingEnabled = false
      let at = 0
      for (const { x, y, w, h } of rects) {
        ctx.drawImage(img, x, y, w, h, at, 0, w, h)
        at += w
      }
      const expected = pixels()
      let opaque = 0,
        different = 0
      for (let i = 0; i < seen.length; i += 4) {
        if (expected[i + 3] !== 255) continue
        opaque++
        if ([0, 1, 2].some(channel => seen[i + channel] !== expected[i + channel])) different++
      }
      return { size, opaque, different }
    },
    { encoded: image, rects: glyphs, width: frameWidth, height: frameHeight, dpr: scale }
  )
  assert.deepEqual(match.size, [frameWidth * scale, frameHeight * scale])
  assert.ok(match.opaque > 0)
  assert.equal(match.different, 0)
  return match
}

export default async function countdown({ page, openMission, output }) {
  page.setDefaultTimeout(75000)
  await openMission(15, { settleMessages: true })
  const button = name => page.getByRole('button', { name, exact: true })
  const timer = page.getByRole('timer', { name: 'Mission countdown' })
  const read = async () => {
    const state = await timer.evaluate(el => {
      const w = globalThis.testScene.world
      const { x, y, width, height } = el.getBoundingClientRect()
      return {
        turn: w.turn,
        ticks: w.campaignTimer,
        paused: w.paused,
        clock: el.textContent,
        glyphs: el.querySelectorAll('i.hud-sprite[aria-hidden="true"]').length,
        pointer: getComputedStyle(el).pointerEvents,
        rect: { x, y, width, height },
      }
    })
    const seconds = Math.floor(state.ticks / 12)
    assert.equal(
      state.clock,
      `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
    )
    assert.equal(state.pointer, 'none')
    return state
  }
  await timer.waitFor()
  await page.waitForFunction(() => globalThis.testScene.world.turn >= 96)
  await button('Pause game').click()
  const frozen = await read()
  assert.ok(frozen.paused)
  const cdp = await page.context().newCDPSession(page)
  const report = { frozen, frames: [] }
  const save = () => writeFileSync(join(output, 'clock.json'), JSON.stringify(report, null, 2))
  save()
  try {
    for (const [w, h, dpr] of [
      [1440, 1000, 1],
      [1024, 768, 1],
      [800, 600, 1],
      [640, 480, 1],
      [1600, 900, 1],
      [1024, 768, 2],
    ]) {
      const id = `${w}x${h}-${dpr}`
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: dpr,
        mobile: false,
      })
      await page.waitForFunction(
        ([x, y, d]) => innerWidth === x && innerHeight === y && devicePixelRatio === d,
        [w, h, dpr]
      )
      const advisory = page.getByRole('button', { name: /Continue anyway/ })
      if (await advisory.isVisible()) await advisory.click()
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      )
      const state = await read()
      assert.equal(state.ticks, frozen.ticks)
      assert.equal(state.turn, frozen.turn)
      assert.ok(state.paused)
      const row = { id, state }
      report.frames.push(row)
      save()
      await captureFrame(cdp, join(output, `${id}.png`), w, h, dpr)
      assert.equal(state.glyphs, state.clock.length)
      const rects = [...state.clock].map(c => hud.rects[`f00t3-${c.charCodeAt(0) - 32}`])
      const width = rects.reduce((sum, r) => sum + r.w, 0),
        height = Math.max(...rects.map(r => r.h))
      assert.deepEqual(state.rect, { x: w - 11 - width, y: 9, width, height })
      const pic = await captureFrame(
        cdp,
        join(output, `${id}-clock.png`),
        width,
        height,
        dpr,
        state.rect
      )
      row.pixels = await assertClockPixels(page, pic.toString('base64'), rects, width, height, dpr)
      save()
    }
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride')
    await cdp.detach()
  }
  await button('Resume game').click()
  await page.waitForFunction(t => globalThis.testScene.world.turn >= t + 24, frozen.turn)
  await button('Pause game').click()
  report.resumed = await read()
  assert.notEqual(report.resumed.clock, frozen.clock)
  assert.equal(report.resumed.ticks, frozen.ticks - (report.resumed.turn - frozen.turn))
  save()
  return report
}

async function captureFrame(cdp, path, width, height, dpr, clip) {
  const pic = Buffer.from(
    (
      await cdp.send('Page.captureScreenshot', {
        format: 'png',
        clip: clip ? { ...clip, scale: 1 } : { x: 0, y: 0, width, height, scale: 1 },
      })
    ).data,
    'base64'
  )
  assert.deepEqual([pic.readUInt32BE(16), pic.readUInt32BE(20)], [width * dpr, height * dpr])
  writeFileSync(path, pic)
  return pic
}
