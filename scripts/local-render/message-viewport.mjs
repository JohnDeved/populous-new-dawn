import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { assertFrame } from './notification-tabs.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

export default async function tabs({ page, openMission, output }) {
  page.setDefaultTimeout(75000)
  const cdp = await page.context().newCDPSession(page)
  const observations = []
  const button = name => page.getByRole('button', { name, exact: true })
  const view = async (width, height, deviceScaleFactor) => {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile: false,
    })
    await page.waitForFunction(
      ([w, h, r]) =>
        globalThis.innerWidth === w && globalThis.innerHeight === h && devicePixelRatio === r,
      [width, height, deviceScaleFactor]
    )
    await page.waitForFunction(
      () =>
        new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
        )
    )
  }
  async function snapshot(id, normalized = 3276) {
    const sample = await page.evaluate(() => {
      const w = globalThis.testStore.getWorld(),
        m = w.messages.slots.find(item => item?.stringId === 641)
      const box = document.querySelector(`[data-message-serial="${m.serial}"]`)
      const r = box.querySelector('summary').getBoundingClientRect()
      const screenHeight = innerHeight
      const xy = n =>
        Math.trunc((Math.imul(screenHeight, n) + Math.trunc(screenHeight / 2)) / 65536)
      return {
        viewport: [innerWidth, innerHeight, devicePixelRatio],
        turn: w.turn,
        speed: w.speed,
        paused: w.paused,
        mask: w.inputMask,
        message: { ...m },
        all: w.messages.slots.filter(Boolean).length,
        open: box.open,
        left: r.left,
        width: r.width,
        top: r.top,
        height: r.height,
        expectedTop: xy(m.position),
        expectedHeight: xy(m.height),
        property: box.style.getPropertyValue('--message-height'),
        image: box.querySelector('img')?.getAttribute('src'),
      }
    })
    observations.push({ ...sample, id })
    writeFileSync(join(output, 'measurements.json'), JSON.stringify(observations, null, 2))
    const [width, height, dpr] = sample.viewport
    const pic = Buffer.from(
      (
        await cdp.send('Page.captureScreenshot', {
          format: 'png',
          clip: { x: 0, y: 0, width, height, scale: 1 },
        })
      ).data,
      'base64'
    )
    assert.deepEqual([pic.readUInt32BE(16), pic.readUInt32BE(20)], [width * dpr, height * dpr])
    writeFileSync(join(output, `${id}.png`), pic)
    assert.equal(sample.property, `${sample.expectedHeight}px`)
    assert.equal(sample.image, '/original/message-type1.png')
    assert.equal(sample.paused, true)
    assert.equal(sample.message.height, normalized)
    assert.equal(sample.top, sample.expectedTop)
    assert.equal(sample.height, sample.expectedHeight)
    assert.equal(sample.message.position, 65536 - normalized)
    assert.equal(sample.open, false)
    const clip = {
      x: sample.left,
      y: sample.top,
      width: sample.width,
      height: sample.height,
      scale: 1,
    }
    const frame = Buffer.from(
      (await cdp.send('Page.captureScreenshot', { format: 'png', clip })).data,
      'base64'
    )
    assert.deepEqual(
      [frame.readUInt32BE(16), frame.readUInt32BE(20)],
      [sample.width * dpr, sample.height * dpr]
    )
    writeFileSync(join(output, `${id}-frame.png`), frame)
    await assertFrame(page, frame, 'normal', sample.width, sample.height, dpr)
    return sample
  }
  await view(1024, 768, 2)
  await openMission(2, { settleMessages: true })
  await page.waitForFunction(() => {
    const w = globalThis.testStore.getWorld(),
      m = w.messages.slots.find(item => item?.stringId === 641)
    return w.turn > 80 && m && m.flags & 0xc0000
  })
  await button('Pause game').click()
  await page.waitForFunction(() => globalThis.testStore.getWorld().paused)
  const initial = await snapshot('fresh')
  await view(1440, 1000, 1)
  const resized = await snapshot('resized')
  assert.equal(initial.message.height, resized.message.height)
  await view(1024, 768, 1)
  const restored = await snapshot('back')
  assert.equal(restored.message.height, initial.message.height)
  assert.deepEqual([initial.top, initial.height], [729, 38])
  assert.deepEqual([restored.top, restored.height], [729, 38])
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const bindReplacement = async () => {
    await menu.waitFor({ state: 'hidden' })
    await page.waitForFunction(
      () =>
        globalThis.testSceneRef.current?.world === globalThis.testStore.getWorld() &&
        globalThis.testSceneRef.current !== globalThis.testScene
    )
    await bindGame(page)
  }
  await button('Game settings').click()
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await menu.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  await button('Back').click()
  await view(1440, 1000, 1)
  await button('Load Game').click()
  await button('Load checkpoint').click()
  await bindReplacement()
  await page.waitForFunction(t => globalThis.testStore.getWorld().turn >= t + 5, restored.turn)
  await button('Pause game').click()
  const loaded = await snapshot('loaded')
  assert.equal(loaded.message.serial, initial.message.serial)
  assert.deepEqual([loaded.top, loaded.height], [resized.top, resized.height])
  await button('Game settings').click()
  await button('Restart Level').click()
  await button('Yes').click()
  await bindReplacement()
  await page.waitForFunction(
    () =>
      globalThis.testScene.messageModal ||
      globalThis.testScene.world.flyby.flags & 1 ||
      !globalThis.testScene.world.inputMask
  )
  await settleOpeningMessages(page)
  await page.waitForFunction(() => {
    const w = globalThis.testStore.getWorld(),
      m = w.messages.slots.find(item => item?.stringId === 641)
    return w.turn > 80 && m && m.flags & 0xc0000
  })
  await button('Pause game').click()
  const fresh = await snapshot('restart', 3412)
  assert.deepEqual([fresh.top, fresh.height], [947, 52])
  return observations
}
