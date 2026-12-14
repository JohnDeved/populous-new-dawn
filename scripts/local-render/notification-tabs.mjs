import { bindGame, showAllMissions } from '../browser-game.mjs'
import { m2SummarySettled } from '../tutorial-browser/m2-pointer-f8.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import art from '../../decomp/research/native-help/query-control.json' with { type: 'json' }
// Independently compose the expected native tile cells using the verified
// source tables. Compare actual framebuffer bytes, including partial edges.
export async function assertFrame(
  page,
  png,
  state,
  tabWidth,
  tabHeight,
  density,
  iconUrl = '/original/message-type1.png',
  positioned = false
) {
  const result = await page.evaluate(
    async ({ urls, encoded, width, height, dpr }) => {
      const actual = await createImageBitmap(
        new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], { type: 'image/png' })
      )
      const canvas = document.createElement('canvas')
      canvas.width = width * dpr
      canvas.height = height * dpr
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(actual, 0, 0)
      actual.close()
      const read = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const seen = read()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.scale(dpr, dpr)
      ctx.imageSmoothingEnabled = false
      const images = await Promise.all(
        urls.map(async src => {
          const img = new Image()
          img.src = src
          await img.decode()
          return img
        })
      )
      const xs = [0, 4, width - 4, width],
        ys = [0, 4, height - 4, height]
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 3; col++) {
          for (let y = ys[row]; y < ys[row + 1]; y += 4)
            for (let x = xs[col]; x < xs[col + 1]; x += 4) {
              const w = Math.min(4, xs[col + 1] - x),
                h = Math.min(4, ys[row + 1] - y)
              ctx.drawImage(images[row * 3 + col], 0, 0, w, h, x, y, w, h)
            }
        }
      const { 9: icon, 10: badge } = images
      if (badge) ctx.drawImage(badge, width - 1 - badge.width, 0)
      ctx.drawImage(
        icon,
        Math.trunc((width - icon.width) / 2),
        Math.trunc((height - icon.height) / 2)
      )
      const expected = read()
      let different = 0
      for (let i = 0; i < seen.length; i += 4)
        if (
          seen[i] !== expected[i] ||
          seen[i + 1] !== expected[i + 1] ||
          seen[i + 2] !== expected[i + 2]
        )
          different++
      return different
    },
    {
      urls: [
        ...art.frames[state].ids.map(id => art.icons[id].url),
        iconUrl,
        ...(positioned ? ['/original/message-position.png'] : []),
      ],
      encoded: png.toString('base64'),
      width: tabWidth,
      height: tabHeight,
      dpr: density,
    }
  )
  assert.equal(result, 0, `${state} ${tabWidth}x${tabHeight} @${density}: unexpected pixels`)
}
export default async function notificationTabs({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 2', exact: true }).click()
  await bindGame(page)
  await page.waitForFunction(() => globalThis.testScene.messageModal)
  const summary = page.locator('.campaign-messages details[data-message-serial="0"] summary')
  await summary.waitFor()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !globalThis.testScene.messageModal)
  await page.locator('.skip-introduction').click()
  await page.waitForFunction(() => !globalThis.testStore.getWorld().inputMask)
  await page.waitForFunction(m2SummarySettled)
  await page.getByRole('button', { name: 'Pause game', exact: true }).click()
  await page.waitForFunction(() => globalThis.testStore.getWorld().paused)
  const turn = await page.evaluate(() => globalThis.testStore.getWorld().turn)
  const cdp = await page.context().newCDPSession(page)
  const poses = []
  for (const [width, height, deviceScaleFactor, label] of [
    [1024, 768, 1, 'standard'],
    [640, 480, 1, 'compact'],
    [1024, 768, 2, 'retina'],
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
    await page.mouse.move(width - 80, height / 2)
    await page.waitForFunction(() => {
      const b = document.querySelector('.campaign-messages summary').getBoundingClientRect()
      return b.height > 0 && b.top > innerHeight / 2 && b.bottom <= innerHeight
    })
    await page.getByRole('button', { name: 'Resume game', exact: true }).focus()
    const shot = async name => {
      const bank = {
        normal: 'normal',
        hover: 'hover',
        held: 'held',
        open: 'held',
        'open-hover': 'held',
        focus: 'hover',
      }[name]
      await summary.evaluate(async el => {
        const paths = [...el.querySelectorAll('i')].map(
          tile => getComputedStyle(tile).backgroundImage
        )
        await Promise.all(
          paths.map(async path => {
            const i = new Image()
            i.src = path.slice(5, -2)
            await i.decode()
          })
        )
        await el.querySelector('img').decode()
      })
      await page.evaluate(
        () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
      )
      const obs = await summary.evaluate(el => {
        const r = n => {
          const b = n.getBoundingClientRect()
          return [b.x, b.y, b.width, b.height]
        }
        const w = globalThis.testStore.getWorld(),
          c = getComputedStyle(el)
        return {
          box: r(el),
          icon: r(el.querySelector('img')),
          src: el.querySelector('img').getAttribute('src'),
          hover: el.matches(':hover'),
          active: el.matches(':active'),
          focus: el.matches(':focus-visible'),
          border: c.border,
          tiles: el.querySelectorAll('i').length,
          open: el.parentNode.open,
          paused: w.paused,
          turn: w.turn,
          serial: w.messages.slots.find(m => m?.stringId === 641)?.serial,
        }
      })
      const [x, y, w, h] = obs.box
      const capture = async clip =>
        Buffer.from(
          (await cdp.send('Page.captureScreenshot', { format: 'png', clip })).data,
          'base64'
        )
      const pic = await capture({ x, y, width: w, height: h, scale: 1 })
      assert.deepEqual(
        [pic.readUInt32BE(16), pic.readUInt32BE(20)],
        [w * deviceScaleFactor, h * deviceScaleFactor]
      )
      writeFileSync(output + '/' + label + '-' + name + '.png', pic)
      if (name === 'normal') writeFileSync(output + '/' + label + '-world.png', await capture())
      assert.equal(obs.serial, 0)
      assert.equal(obs.paused, true)
      assert.equal(obs.open, name.startsWith('open'))
      assert.equal(obs.turn, turn)
      assert.deepEqual(obs.icon, [
        x + Math.trunc((w - 25) / 2),
        y + Math.trunc((h - 18) / 2),
        25,
        18,
      ])
      await assertFrame(page, pic, bank, w, h, deviceScaleFactor)
      const sha = createHash('sha256').update(pic).digest('hex')
      poses.push({ label, name, ...obs, sha })
      return sha
    }
    const normal = await shot('normal')
    await summary.hover()
    const hover = await shot('hover')
    await page.mouse.down()
    const held = await shot('held')
    assert.equal(poses.at(-2).hover, true)
    assert.equal(poses.at(-1).active, true)
    assert.notEqual(normal, hover)
    assert.notEqual(hover, held)
    await page.mouse.up()
    await page.waitForFunction(() => globalThis.testScene.messageModal)
    await page.mouse.move(width - 80, height / 2)
    assert.equal(await shot('open'), held)
    await summary.hover()
    assert.equal(await shot('open-hover'), held)
    await summary.click()
    await page.waitForFunction(() => !globalThis.testScene.messageModal)
    await page.mouse.move(width - 80, height / 2)
    await page.keyboard.press('Tab')
    await summary.focus()
    assert.equal(await summary.evaluate(el => el.matches(':focus-visible')), true)
    assert.equal(await shot('focus'), hover)
  }
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => globalThis.testScene.messageModal)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !globalThis.testScene.messageModal)
  writeFileSync(output + '/poses.json', JSON.stringify(poses, null, 2))
  return poses
}
