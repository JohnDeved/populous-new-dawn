import { chromium } from '@playwright/test'
import {
  openGame,
  settleOpeningMessages,
  waitForShamanReadiness,
  selectShamanByPortrait,
} from './browser-game.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

const out = process.argv[2]
assert.ok(out)
const b = await chromium.launch()
try {
  const { page, errors } = await openGame(b, 8)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await waitForShamanReadiness(page, { timeout: 60000 })
  const meter = page.getByRole('meter', { name: 'Population capacity' })
  const label = await meter.getAttribute('aria-valuetext')
  console.log(label)
  const [population, capacity] = label.split(' of ').map(Number)
  assert.ok(population >= capacity)
  await page.keyboard.press('Space')
  const rows = await page.evaluate(() => {
    const s = window.testScene
    cancelAnimationFrame(s.frame)
    const fill = document.querySelector('.population-meter i')
    window.observeMeter = dt => {
      s.animate(s.previous + dt)
      cancelAnimationFrame(s.frame)
      const { modelFrame, animationFrame } = s.gameClock
      return {
        dt,
        modelFrame,
        animationFrame,
        turn: s.world.turn,
        paused: s.world.paused,
        color: getComputedStyle(fill).backgroundColor,
      }
    }
    const rows = [window.observeMeter(0)]
    return rows
  })
  for (let n = 0; n < 65; n++) {
    const block = await page.evaluate(() => {
      const rows = []
      for (let j = 0; j < 8; j++) {
        const r = window.observeMeter(25)
        rows.push(r)
        if ((r.modelFrame & 0x127) === 0x124) break
      }
      return rows
    })
    rows.push(...block)
    if ((block.at(-1).modelFrame & 0x127) === 0x124) break
  }
  await page.screenshot({ path: out + '/on.png' })
  for (const dt of [0, 25, 100, 25, 25])
    rows.push(await page.evaluate(dt => window.observeMeter(dt), dt))
  await page.screenshot({ path: out + '/off.png' })
  writeFileSync(out + '/meter.json', JSON.stringify({ label, rows, errors }))
  console.log(JSON.stringify([rows.length, rows[0], ...rows.slice(-6)]))
  assert.deepEqual(errors, [])
  assert.equal(rows.at(-6).modelFrame & 0x127, 0x124)
  for (const [i, row] of rows.entries()) {
    assert.equal(row.paused, true)
    assert.equal(row.turn, rows[0].turn)
    assert.equal(row.animationFrame, rows[0].animationFrame)
    if (i > 0) assert.equal(row.modelFrame, rows[i - 1].modelFrame + Number(row.dt > 0))
    assert.equal(
      row.color,
      (row.modelFrame & 0x124) === 0x124 ? 'rgb(47, 171, 99)' : 'rgb(255, 37, 0)'
    )
  }
  await page.context().close()
  await checkPortrait(b)
} finally {
  await b.close()
}

async function checkPortrait(b) {
  const { page, errors } = await openGame(b, 2)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await waitForShamanReadiness(page, { timeout: 60000 })
  await page.evaluate(() => cancelAnimationFrame(window.testScene.frame))
  await page.locator('.world-viewport canvas.battlefield').focus()
  await selectShamanByPortrait(page)
  await page.mouse.move(800, 500)
  const start = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world
    const { command, tick } = await import('/app/model.ts')
    const shaman = w.units.find(u => u.team === 'blue' && u.kind === 'shaman'),
      target = w.units.find(u => u.id === 13)
    if (
      !w.selected.includes(shaman.id) ||
      target.kind !== 'warrior' ||
      target.team === 'blue' ||
      !command(w, target)
    )
      throw Error('Missing authored encounter')
    for (
      let i = 0;
      i < 2000 &&
      w.status === 'playing' &&
      ![25, 29].includes(shaman.fight?.motion?.state ?? shaman.native?.state);
      i++
    )
      tick(w, 1 / 12)
    window.observePortrait = dt => {
      s.animate(s.previous + dt)
      cancelAnimationFrame(s.frame)
      const { modelFrame, animationFrame } = s.gameClock
      const px = s.portrait.getContext('2d').getImageData(35, 116, 1, 1).data
      return {
        dt,
        modelFrame,
        animationFrame,
        turn: w.turn,
        paused: w.paused,
        state: shaman.fight?.motion?.state ?? shaman.native?.state,
        hp: shaman.hp,
        color: Array.from(px),
      }
    }
    return window.observePortrait(0)
  })
  console.log(start)
  assert.ok([25, 29].includes(start.state))
  assert.equal(start.hp, 100)
  assert.equal(start.paused, false)
  await page.keyboard.press('Space')
  const rows = []
  for (let i = 0; i < 10; i++) {
    const row = await page.evaluate(
      dt => window.observePortrait(dt),
      i === 0 ? 0 : i === 6 ? 100 : 25
    )
    if (!rows.some(r => r.modelFrame & 4) && row.modelFrame & 4)
      await page.screenshot({ path: out + '/flash.png' })
    if (!rows.some(r => !(r.modelFrame & 4)) && !(row.modelFrame & 4))
      await page.screenshot({ path: out + '/idle.png' })
    rows.push(row)
  }
  writeFileSync(out + '/portrait.json', JSON.stringify({ start, rows, errors }))
  console.log(JSON.stringify(rows.map(r => [r.modelFrame, r.color])))
  assert.deepEqual(errors, [])
  assert.equal(new Set(rows.map(r => r.color.join(','))).size, 2)
  for (const row of rows) {
    assert.equal(row.paused, true)
    assert.equal(row.turn, start.turn)
    assert.equal(row.state, start.state)
    assert.equal(row.hp, start.hp)
    assert.equal(row.animationFrame, start.animationFrame)
    assert.deepEqual(row.color, row.modelFrame & 4 ? [127, 7, 7, 255] : [11, 15, 11, 255])
  }
}
