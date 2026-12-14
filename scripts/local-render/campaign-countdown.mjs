import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import hud from '../../app/original-hud.json' with { type: 'json' }
import { captureFrame, assertGlyphPixels } from './atlas-glyphs.mjs'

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
      row.pixels = await assertGlyphPixels(page, pic, {
        atlas: '/original/hud.png',
        glyphs: rects,
        width,
        height,
        scale: dpr,
      })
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
  // This companion case supplies only Prison damage, as in the portable
  // objective test. Leave the rescue poll and clock entirely to gameplay.
  const before = await page.evaluate(async () => {
    const { ensureBuildingDamage } = await import('/app/building-damage.ts')
    const w = globalThis.testScene.world
    const prison = w.buildings.find(b => b.kind === 'prison')
    const player = w.units.find(u => u.team === 'blue' && u.kind === 'shaman' && !u.ghost)
    const snapshot = {
      id: player.id,
      captive: player.inside === prison.id,
      paused: w.paused,
      turn: w.turn,
      ticks: w.campaignTimer,
    }
    ensureBuildingDamage(prison).damage = 22001
    return snapshot
  })
  assert.ok(before.paused && before.captive && before.ticks > 0)
  assert.equal(before.ticks, report.resumed.ticks)
  await button('Resume game').click()
  await page.waitForFunction(() => globalThis.testScene.world.campaignTimer === null)
  await timer.waitFor({ state: 'detached' })
  const after = await page.evaluate(id => {
    const w = globalThis.testScene.world
    return {
      turn: w.turn,
      inside: w.units.find(u => u.id === id).inside,
      ticks: w.campaignTimer,
      status: w.status,
    }
  }, before.id)
  assert.ok(after.turn > before.turn)
  assert.deepEqual([after.inside, after.ticks, after.status], [null, null, 'playing'])
  report.suppliedPrisonDamage = { before, after }
  save()
  await page.screenshot({ path: join(output, 'cleared.png') })
  return report
}
