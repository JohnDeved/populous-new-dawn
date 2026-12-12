import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, clearSelectionWithEscape } from './browser-game.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 17)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await clearSelectionWithEscape(page)
  const point = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world,
      b = w.buildings.find(o => o.team === 'blue' && o.kind === 'spyHut')
    cancelAnimationFrame(s.frame)
    const { tick } = await import('/app/model.ts')
    for (let j = 0; j < 145 && w.turn < 145; j++) tick(w, 1 / 12)
    s.focus(b)
    s.startGroundView(3)
    for (let i = 0; i < 18; i++) s.updateCameraMotion(1 / 24)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    const p = s.screen(b),
      r = s.renderer.domElement.getBoundingClientRect()
    for (let y = -70; y < 40; y += 3)
      for (let x = -32; x < 36; x += 3) {
        const e = {
          clientX: r.left + ((p.x + 1) * r.width) / 2 + x,
          clientY: r.top + ((1 - p.y) * r.height) / 2 + y,
        }
        if (
          document.elementFromPoint(e.clientX, e.clientY) === s.renderer.domElement &&
          s.pickWorldObject(e)?.id === b.id &&
          !s.pickUnit(e)
        )
          return { id: b.id, x: e.clientX, y: e.clientY, turn: w.turn }
      }
    throw Error('Spy Training Hut is not exposed')
  })
  console.log(point)
  await page
    .getByRole('button', { name: 'Select brave', exact: true })
    .click({ modifiers: ['Shift'] })
  await page.mouse.click(point.x, point.y)
  const trainee = await page.evaluate(async id => {
    const s = window.testScene,
      w = s.world,
      { tick } = await import('/app/model.ts'),
      b = w.buildings.find(b => b.id === id)
    let occupancy = 0
    const find = () =>
      w.units.find(u => u.kind === 'spy' && u.team === 'blue' && u.inside === null && u.hp > 0)
    if (find()) throw Error('Already has Spy')
    for (let i = 0; i < 1500 && !find(); i++) {
      tick(w, 1 / 12)
      occupancy = Math.max(occupancy, b.admission?.inside ?? 0)
    }
    const spy = find()
    if (!spy)
      throw Error('No Spy after training ' + JSON.stringify([occupancy, w.turn, w.selected, b.hp]))
    for (let i = 0; i < 32; i++) tick(w, 1 / 12)
    s.focus(spy)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    return { id: spy.id, turn: w.turn, occupancy }
  }, point.id)
  console.log(trainee)
  assert.ok(trainee.occupancy > 0)
  await clearSelectionWithEscape(page)
  await page.getByRole('button', { name: 'Select spy', exact: true }).click()
  await page.locator('.dock-tabs').getByRole('button', { name: 'followers', exact: true }).click()
  const button = page.getByRole('button', {
    name: 'Disguise selected spies as Dakini',
    exact: true,
  })
  await button.click({ timeout: 5000 })
  await page.locator('.world-viewport canvas.battlefield').focus()
  await page.mouse.move(1100, 820)
  const rows = []
  for (let i = 0; i < 24; i++) {
    const row = await page.evaluate(
      async ({ id, dt }) => {
        const s = window.testScene,
          w = s.world
        s.animate(s.previous + dt)
        cancelAnimationFrame(s.frame)
        const u = w.units.find(u => u.id === id),
          g = s.unitMeshes.get(id),
          v = g.userData
        const units = (await import('/app/original-units.json')).default
        const pieces = v.layers.filter(l => l.visible).map(l => l.userData.piece)
        const tints = units.frames[v.frame].layers.filter(l => ((l.flags >> 4) & 31) === 1)
        const choices = tints.map(l => l.flags >> 9),
          colors = tints.filter(l => pieces.includes(l.piece)).map(l => l.flags >> 9)
        return {
          turn: w.turn,
          frame: s.gameClock.animationFrame,
          paused: w.paused,
          disguise: u.native?.disguise,
          owner: v.owner,
          visible: g.visible,
          pieces,
          choices,
          colors,
        }
      },
      { id: trainee.id, dt: 1000 / 24 }
    )
    rows.push(row)
    console.log(JSON.stringify(row))
    if (i === 4 || i === 5 || i === 7) await page.screenshot({ path: out + '/spy-' + i + '.png' })
  }
  writeFileSync(out + '/spy.json', JSON.stringify({ point, trainee, rows, errors }))
  assert.deepEqual(errors, [])
  const changing = rows.filter(r => r.disguise & 63)
  assert.ok(changing.length >= 20)
  for (const r of changing) {
    assert.ok(r.visible && r.pieces.length > 0)
    assert.equal(r.owner, r.turn & 2 ? 0 : 1)
    // The untinted sprite already wears blue. Only non-blue choices add a layer.
    assert.deepEqual(r.choices, [1, 2, 3])
    assert.deepEqual(r.colors, r.owner === 0 ? [] : [r.owner])
  }
  await page.keyboard.press('Space')
  const pause = await page.evaluate(id => {
    const s = window.testScene
    s.animate(s.previous + 250)
    cancelAnimationFrame(s.frame)
    const g = s.unitMeshes.get(id)
    return [s.world.paused, s.world.turn, g.userData.owner]
  }, trainee.id)
  assert.deepEqual(pause, [true, rows.at(-1).turn, rows.at(-1).owner])
  await page.keyboard.press('Space')
  const finished = await page.evaluate(id => {
    const s = window.testScene,
      w = s.world,
      u = w.units.find(u => u.id === id)
    const result = []
    for (let i = 0; i < 60; i++) {
      s.animate(s.previous + 1000 / 12)
      cancelAnimationFrame(s.frame)
      result.push([w.turn, u.native?.disguise, s.unitMeshes.get(id).userData.owner])
    }
    return result
  }, trainee.id)
  writeFileSync(out + '/complete.json', JSON.stringify({ pause, finished, errors }))
  assert.deepEqual(errors, [])
  assert.ok(finished.slice(-4).every(([, d, owner]) => d === 64 && owner === 1))
  console.log('PASS', pause, finished.slice(-4))
} finally {
  await browser.close()
}
