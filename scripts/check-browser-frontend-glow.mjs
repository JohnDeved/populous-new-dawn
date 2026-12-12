import { chromium } from '@playwright/test'
import { waitForStartupMenu } from './browser-new-game.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out, 'Supply a new output directory')
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
try {
  const page = await b.newPage({
    viewport: { width: 640, height: 480 },
    reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
  await page.goto(process.env.POPULOUS_URL, { waitUntil: 'networkidle' })
  await waitForStartupMenu(page)
  await page.locator('[data-original-main-menu][data-background-ready=true]').waitFor()
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000))
  await page.evaluate(async () => {
    const { frontendBackground } = await import('/app/frontend-composition.ts')
    const src = new Uint8Array(
      await (await fetch('/original/frontend/composition.bin')).arrayBuffer()
    )
    const canvas = document.querySelector('[data-original-main-menu] canvas[height="480"]')
    const ctx = canvas.getContext('2d')
    const choices = new Map()
    window.readGlow = x => {
      if (!choices.has(x))
        choices.set(
          x,
          [null, 0, 1, 2, 3, 4, 5, 6, 7].map(frame => ({
            frame,
            data: new Uint32Array(frontendBackground(src, { x, y: 260 }, true, frame).buffer),
          }))
        )
      const bytes = new Uint32Array(ctx.getImageData(0, 0, 640, 480).data.buffer)
      const matching = choices.get(x).filter(({ data }) => {
        for (let i = 0; i < bytes.length; i++) if (bytes[i] !== data[i]) return false
        return true
      })
      if (matching.length !== 1)
        throw Error(
          'matching backgrounds: ' +
            matching.length +
            ' ' +
            JSON.stringify(canvas.getBoundingClientRect())
        )
      return { ms: performance.now(), frame: matching[0].frame }
    }
  })
  const read = x => page.evaluate(x => window.readGlow(x), x)
  const advance = ms => page.clock.runFor(ms)
  await page.mouse.move(120, 260)
  await advance(20)
  const first = await read(120)
  let edge = first
  for (let i = 0; i < 102 && edge.frame === first.frame; i++) {
    await advance(1)
    edge = await read(120)
  }
  assert.notEqual(first.frame, null)
  assert.equal(edge.frame, (first.frame + 1) % 8)
  await page.screenshot({ path: out + '/pointer.png' })
  await page.keyboard.press('ArrowDown')
  await advance(416)
  const hidden = await read(120)
  await page.screenshot({ path: out + '/keyboard.png' })
  await page.mouse.move(121, 260)
  await advance(17)
  const back = await read(121)
  await page.screenshot({ path: out + '/return.png' })
  await advance(70)
  const held = await read(121)
  await advance(31)
  const next = await read(121)
  let reference = next
  for (let i = 0; i < 102 && reference.frame === next.frame; i++) {
    await advance(1)
    reference = await read(121)
  }
  assert.equal(reference.frame, (next.frame + 1) % 8)
  const cycle = []
  for (let i = 0; i < 8; i++) {
    await advance(100)
    const at100 = await read(121)
    await advance(1)
    const at101 = await read(121)
    cycle.push([at100, at101])
    assert.equal(at100.frame, (reference.frame + i) % 8)
    assert.equal(at101.frame, (reference.frame + i + 1) % 8)
  }
  const trace = { first, edge, hidden, back, held, next, reference, cycle, errors }
  console.log(JSON.stringify(trace))
  writeFileSync(out + '/trace.json', JSON.stringify(trace))
  assert.deepEqual(errors, [])
  assert.equal(hidden.frame, null)
  assert.equal(back.frame, (edge.frame + 1) % 8)
  assert.equal(held.frame, back.frame)
  assert.equal(next.frame, (back.frame + 1) % 8)
} finally {
  await b.close()
}
