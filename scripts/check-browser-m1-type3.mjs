import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, bindGame } from './browser-game.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 1)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  const sample = async end =>
    page.evaluate(async end => {
      const scene = window.testScene,
        w = scene.world
      cancelAnimationFrame(scene.frame)
      // Freeze real time across menu interaction and load. Advance only through tick.
      w.speed = 0
      const { tick } = await import('/app/model.ts')
      const rows = [],
        ai = w.campaignAIs[1] ?? w.ai,
        home = w.buildings.find(o => o.id === 1),
        start = w.turn
      const read = () => {
        const task = ai.tasks.find(t => t.flags & 1 && t.type === 3)
        const counters = [38, 32].map(id => {
          const person = w.units.find(u => u.team === 'red' && u.id === id).native
          return [person.state, person.computerAssignment, person.stateObject]
        })
        rows.push({
          counters,
          turn: w.turn,
          attempts: ai.producers.find(p => p.id === 5).attempts,
          phase: task?.phase ?? null,
          target: task?.target ?? null,
          actor: task?.entity ?? null,
          lock: ai.selectionOwner,
          members: task ? [...task.members] : [],
          progress: home.progress,
          inside: home.admission?.inside ?? 0,
          occupants: home.admission?.occupants?.filter(Boolean) ?? [],
          person: w.units.find(u => u.id === 35)?.native?.state ?? null,
          work: w.units.find(u => u.id === 35)?.work ?? null,
        })
      }
      if (start >= 133) read()
      while (w.turn < end) {
        const prev = w.turn
        tick(w, 1 / 12)
        if (w.turn === prev) throw Error('stalled at ' + prev)
        if ([127, 129, 131, 133, 135, 137, 139, 189].includes(w.turn)) read()
      }
      scene.focus(home)
      scene.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) scene.updateCameraMotion(1 / 24)
      scene.onChange()
      scene.animate(scene.previous)
      cancelAnimationFrame(scene.frame)
      return { start, rows }
    }, end)
  const before = await sample(133)
  console.log(JSON.stringify(before))
  await page.screenshot({ path: out + '/selection.png' })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const button = name => menu.getByRole('button', { name, exact: true })
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await page.waitForFunction(() => window.testStore.hasCheckpoint())
  if (await button('Back').isVisible()) await button('Back').click()
  await button('Load Game').click()
  await page.evaluate(() => {
    window.oldWorld = window.testScene.world
  })
  await button('Load checkpoint').click()
  await page.waitForFunction(
    () =>
      window.testSceneRef.current?.world && window.testSceneRef.current.world !== window.oldWorld
  )
  await bindGame(page)
  if (await resume.isVisible()) await resume.click()
  const after = await sample(189)
  console.log(JSON.stringify(after))
  await page.screenshot({ path: out + '/home.png' })
  writeFileSync(out + '/runs.json', JSON.stringify({ before, after, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(before.rows.at(-1), after.rows[0])
  const rows = [...before.rows, ...after.rows.slice(1)]
  assert.deepEqual(
    rows.map(r => [r.turn, r.attempts, r.phase, r.target, r.actor, r.lock, r.person, r.work]),
    [
      [127, 2, 0, 0, 35, 10, 19, null],
      [129, 2, 4, 1, 35, 10, 19, null],
      [131, 2, 5, 1, 35, 1, 19, null],
      [133, 2, 6, 1, 35, 1, 14, null],
      [135, 2, 7, 1, 35, 1, 14, null],
      [137, 2, 3, 1, 35, 10, null, 1],
      [139, 2, null, null, null, 10, null, 1],
      [189, 2, null, null, null, 10, null, 1],
    ]
  )
  for (const row of rows) {
    assert.deepEqual(row.occupants, row.turn === 189 ? [34, 35, 2169] : [34])
    assert.deepEqual(row.counters, [
      [19, 99, 0],
      [19, 0, row.turn - 1],
    ])
    assert.equal(row.progress, 1)
    assert.equal(row.inside, row.occupants.length)
    assert.deepEqual(row.members, [133, 135, 137].includes(row.turn) ? [35] : [])
  }
  console.log(
    'PASS: Mission 1 Red houses Warrior 34 and retains Brave 35 selection through Save/Load'
  )
} finally {
  await browser.close()
}
