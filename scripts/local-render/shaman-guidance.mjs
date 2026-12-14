import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Glyph submissions at 1024 × 768 from check-native-tooltip-layout.py --hud-shaman.
const controls = [
  {
    selector: '.portrait',
    control: 'shaman',
    text: 'Shaman: {}select. |}zoom.',
    width: 248,
    height: 19,
    pixelSha256: '995bf27e3703c4b4879660ff100d3d8d932ca2072f9c7385c7642eea8fb2f2f3',
  },
  {
    selector: '.health-bar',
    control: 'shaman-health',
    text: 'The health of the Shaman.',
    width: 238,
    height: 19,
    pixelSha256: '713dc1b49b546cba813494f7565b44c07fd9b66346f6b4ca94dcdb302c661b60',
  },
  {
    selector: '.mana-meter',
    control: 'mana',
    text: 'Spell Charge Rate: How efficiently your spells are charging with Mana. See the Encyclopaedia entry for more information.',
    width: 409,
    height: 57,
    pixelSha256: '71e818c3f6b8b9700cd1befc797c8177e19f9dccb1ed5fc92c1e1f44bfd9c573',
  },
]

// A correct text canvas can still leave a clear rectangle on the WebGL layer.
// Check the presented interior against the verified glyphs over palette 152,
// then sample the battlefield across the vertically mirrored window.
async function checkFrame(page, png, contentBounds) {
  return page.evaluate(
    async ({ encoded, bounds }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${encoded}`
      await image.decode()
      const [x, y, width, height] = bounds
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0)
      const actual = ctx.getImageData(x, y, width, height).data
      const left = Math.ceil(document.querySelector('.battlefield').getBoundingClientRect().left)
      const reflected = ctx.getImageData(left, image.height - y - height, x + width - left, height)
      const colors = new Set(new Uint32Array(reflected.data.buffer))
      ctx.fillStyle = 'rgb(191, 111, 23)'
      ctx.fillRect(x, y, width, height)
      ctx.drawImage(globalThis.testScene.tooltipCanvas, x, y)
      const expected = ctx.getImageData(x, y, width, height).data
      return {
        pixels: width * height,
        matches: actual.every((value, i) => value === expected[i]),
        battlefieldColors: colors.size,
      }
    },
    { encoded: png.toString('base64'), bounds: contentBounds }
  )
}

export default async function shamanGuidance({ page, openMission, output }) {
  await page.setViewportSize({ width: 1024, height: 768 })
  await openMission(1, { settleMessages: true })
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  for (const { selector, control, text, width, height, pixelSha256 } of controls) {
    const target = page.locator(selector)
    await target.hover()
    const turn = await page.evaluate(() => globalThis.testScene.world.turn)
    await page.waitForFunction(t => globalThis.testScene.world.turn >= t + 38, turn)
    const result = await target.evaluate(async el => {
      const scene = globalThis.testScene,
        canvas = scene.tooltipCanvas,
        bounds = canvas.getBoundingClientRect(),
        box = el.getBoundingClientRect(),
        x = Math.trunc(box.x + box.width / 2),
        y = Math.trunc(box.y + box.height / 2)
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      return {
        x,
        y,
        hit: el.contains(document.elementFromPoint(x, y)),
        control: el.getAttribute('data-tooltip-hud'),
        title: el.getAttribute('title'),
        mask: scene.world.inputMask,
        hidden: scene.tooltipElement.hidden,
        owner: scene.tooltipController.output?.kind,
        text: scene.tooltip.text,
        spoken: scene.tooltipElement.getAttribute('aria-label'),
        bounds: [bounds.x, bounds.y, bounds.width, bounds.height],
        hash: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)), b =>
          b.toString(16).padStart(2, '0')
        ).join(''),
      }
    })
    const png = await page.screenshot({ path: join(output, `${control}.png`) })
    assert.equal(result.hit, true)
    assert.equal(result.mask, 0)
    assert.equal(result.title, null)
    assert.equal(result.control, control)
    assert.equal(result.hidden, false)
    assert.equal(result.owner, 'hud')
    assert.equal(result.text, text)
    assert.equal(
      result.spoken,
      text.replaceAll('{}', 'Left-click ').replaceAll('|}', 'Right-click ')
    )
    assert.deepEqual(result.bounds, [
      Math.max(0, result.x + 8 - (width >> 1)),
      result.y + 20,
      width,
      height,
    ])
    assert.equal(result.hash, pixelSha256)
    const frame = await checkFrame(page, png, result.bounds)
    writeFileSync(join(output, `${control}.json`), JSON.stringify({ ...result, frame }, null, 2))
    assert.equal(frame.matches, true, control)
    assert.ok(frame.battlefieldColors > 1, `${control} left a flat rectangle on the battlefield`)
    await page.mouse.move(640, 280)
    await page.waitForFunction(() => globalThis.testScene.tooltipElement.hidden)
  }

  const portrait = page.getByRole('button', { name: 'Select shaman', exact: true })
  const shaman = await page.evaluate(
    () =>
      globalThis.testScene.world.units.find(
        u => u.kind === 'shaman' && u.team === 'blue' && !u.ghost && u.hp > 0
      ).id
  )
  await portrait.click()
  await page.waitForFunction(id => globalThis.testScene.world.selected.includes(id), shaman)
  const selected = await page.evaluate(() => globalThis.testScene.world.selected)
  await portrait.click({ button: 'right' })
  await page.waitForFunction(id => globalThis.testScene.hudFocus[7] === id, shaman)
  assert.deepEqual(await page.evaluate(() => globalThis.testScene.world.selected), selected)
  return controls.map(c => c.control)
}
