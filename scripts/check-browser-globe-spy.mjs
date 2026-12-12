import { settleView } from './browser-game.mjs'
import { chromium } from '@playwright/test'
import { beginSpyDisguise } from './browser-spy-training.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
const browser = await chromium.launch()
try {
  const { page, errors, point, trainee } = await beginSpyDisguise(browser, { group: false })
  await page.keyboard.press('Enter')
  await settleView(page)
  const rows = []
  for (let i = 0; i < 72; i++) {
    if (i === 7 || i === 9) await page.keyboard.press('Space')
    const row = await page.evaluate(async id => {
      const s = window.testScene,
        w = s.world,
        g = s.globe,
        u = w.units.find(u => u.id === id)
      const { nativePosition } = await import('/app/model.ts'),
        { globePoint } = await import('/app/globe.ts')
      if (!s.overviewActive || !g.visible || !g.view) throw Error('Missing world view')
      const ctx = g.canvas.getContext('2d'),
        paths = [],
        original = {}
      let path = []
      for (const name of ['beginPath', 'moveTo', 'lineTo', 'arc', 'fill'])
        original[name] = ctx[name]
      ctx.beginPath = function () {
        path = []
        original.beginPath.call(this)
      }
      for (const name of ['moveTo', 'lineTo', 'arc'])
        ctx[name] = function (...args) {
          path.push(...args.slice(0, name === 'arc' ? 3 : 2))
          original[name].apply(this, args)
        }
      ctx.fill = function (...args) {
        paths.push([path, this.fillStyle])
        original.fill.apply(this, args)
      }
      try {
        s.animate(s.previous + 1000 / 12)
        cancelAnimationFrame(s.frame)
      } finally {
        Object.assign(ctx, original)
      }
      const n = nativePosition(w, u),
        { x, y } = globePoint(g.view, n.x, n.y)
      const marks = paths.filter(
        ([p]) =>
          (p[0] === x && p[1] === y && p.length === 3) ||
          (p[0] === x - 4 && p[1] === y + 4 && p.length === 6)
      )
      const rgb = i => Array.from(s.terrainTextures.palette.slice(i * 4, i * 4 + 3))
      return {
        x,
        y,
        paused: w.paused,
        turn: w.turn,
        disguise: u.native.disguise,
        marks,
        blue: rgb(220),
        red: rgb(244),
        pixel: Array.from(ctx.getImageData(x, y, 1, 1).data),
      }
    }, trainee.id)
    console.log(JSON.stringify(row))
    rows.push(row)
    if (i === 2 || i === 3 || i === 71)
      await page.screenshot({ path: out + '/overview-' + i + '.png' })
  }
  writeFileSync(out + '/overview.json', JSON.stringify({ point, trainee, rows, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(
    rows.slice(7, 9).map(r => [r.paused, r.turn, r.disguise]),
    Array(2).fill([true, rows[6].turn, rows[6].disguise])
  )
  assert.ok(rows.slice(-4).every(r => r.disguise === 64))
  const seen = new Set()
  for (const { x, y, marks, turn, disguise, pixel, blue, red } of rows) {
    const real = !!(disguise & 63 && turn & 2),
      rgb = real ? blue : red
    if (disguise & 63) seen.add(real)
    assert.deepEqual(marks, [
      [[x - 4, y + 4, x, y - 4, x + 4, y + 4], '#' + Buffer.from(rgb).toString('hex')],
    ])
    assert.deepEqual(pixel, [...rgb, 255])
  }
  assert.equal(seen.size, 2)
  await page.keyboard.press('Enter')
  await settleView(page)
  assert.equal(await page.evaluate(() => window.testScene.overviewActive), false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
