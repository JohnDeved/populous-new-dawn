import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 1', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () => !window.testScene.world.paused && !window.testScene.world.inputMask
  )
  await page.mouse.click(840, 490)
  await page.evaluate(() => {
    window.insertInputs = []
    document.addEventListener(
      'keydown',
      e =>
        window.insertInputs.push({
          code: e.code,
          key: e.key,
          shift: e.shiftKey,
          location: e.location,
          trusted: e.isTrusted,
        }),
      true
    )
  })
  const rows = []
  async function snapshot(label) {
    await page.evaluate(
      () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))
    )
    const state = await page.evaluate(() => {
      const s = window.testScene
      const active = document.querySelector('.dock-tabs [aria-pressed=true]')
      const count = q =>
        [...document.querySelectorAll(q)].filter(el => el.getClientRects().length).length
      return {
        tab: active.getAttribute('aria-label'),
        spells: count('.spell-card'),
        buildings: count('.building-card'),
        input: s.world.inputMask,
        focus: document.activeElement.tagName,
        turn: s.world.turn,
        events: window.insertInputs,
      }
    })
    rows.push({ label, ...state })
    writeFileSync(join(output, 'steps.json'), JSON.stringify(rows))
    await page.screenshot({ path: join(output, label + '.png') })
  }
  await snapshot('spells')
  await page.keyboard.press('Insert')
  await snapshot('plain')
  await page.keyboard.press('Home')
  await snapshot('reset')
  await page.keyboard.press('Shift+Insert')
  await snapshot('shift')
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+PageUp')
  await snapshot('page')
  await page.keyboard.press('Numpad0')
  await snapshot('keypad')
  const steps = [
    ['spells', null, false],
    ['plain', 'Insert', false],
    ['reset', 'Home', false],
    ['shift', 'Insert', true],
    ['page', 'PageUp', true],
    ['keypad', 'Numpad0', false],
  ]
  for (const [index, [label, code, shift]] of steps.entries()) {
    const row = rows[index]
    assert.equal(row.label, label)
    assert.equal(row.focus, 'CANVAS')
    assert.equal(row.input, 0)
    if (code)
      assert.deepEqual(row.events.at(-1), {
        code,
        key: code === 'Numpad0' ? 'Insert' : code,
        shift,
        location: code === 'Numpad0' ? 3 : 0,
        trusted: true,
      })
    const buildings = label === 'plain' || label === 'shift'
    assert.equal(row.tab, buildings ? 'buildings B' : 'spells', label)
    assert.ok(
      buildings ? row.buildings > 0 && !row.spells : row.spells > 0 && !row.buildings,
      label
    )
  }
  return rows.map(({ label, tab, spells, buildings, input, focus, events }) => [
    label,
    tab,
    spells,
    buildings,
    input,
    focus,
    events.at(-1),
  ])
}
