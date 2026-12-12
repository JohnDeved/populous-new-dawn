import { openGame, settleOpeningMessages, clearSelectionWithEscape } from './browser-game.mjs'
import assert from 'node:assert/strict'

// Train from the stock Mission 17 population. Use one Brave for an isolated
// globe marker or Shift-select the group for battlefield layer checks.
export async function beginSpyDisguise(browser, { group }) {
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
    .click({ modifiers: group ? ['Shift'] : [] })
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
  return { page, errors, point, trainee }
}
