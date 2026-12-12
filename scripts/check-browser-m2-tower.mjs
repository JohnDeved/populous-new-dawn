import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, bindGame } from './browser-game.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 2)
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
        ai = w.campaignAIs[3],
        start = w.turn
      const read = () => {
        const tower = w.buildings.find(o => o.id === 1023)
        const task = ai.tasks.find(t => t.flags & 1 && t.type === 7)
        rows.push({
          turn: w.turn,
          attempts: ai.producers.find(p => p.id === 2).attempts,
          phase: task?.phase ?? null,
          target: task?.target ?? null,
          requested: task?.requested ?? null,
          lock: ai.selectionOwner,
          members: task ? [...task.members] : [],
          progress: tower.progress,
          inside: tower.admission?.inside ?? 0,
          established: w.units.filter(u => u.inside === 22).map(u => u.id),
        })
      }
      if (start >= 444) read()
      while (w.turn < end) {
        const prev = w.turn
        tick(w, 1 / 12)
        if (w.turn === prev) throw Error('stalled at ' + prev)
        if ([444, 445, 447, 449, 451, 509].includes(w.turn)) read()
      }
      scene.focus(w.buildings.find(o => o.id === 1023))
      scene.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) scene.updateCameraMotion(1 / 24)
      scene.onChange()
      scene.animate(scene.previous)
      cancelAnimationFrame(scene.frame)
      return { start, rows }
    }, end)
  const before = await sample(447)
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
  const after = await sample(509)
  console.log(JSON.stringify(after))
  await page.screenshot({ path: out + '/retry.png' })
  writeFileSync(out + '/runs.json', JSON.stringify({ before, after, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(before.rows.at(-1), after.rows[0])
  const rows = [...before.rows, ...after.rows.slice(1)]
  assert.deepEqual(
    rows.map(r => [r.turn, r.attempts, r.phase, r.target, r.requested, r.lock]),
    [
      [444, 5, null, null, null, 10],
      [445, 6, 0, 1023, 0, 10],
      [447, 6, 3, 1023, 0, 1],
      [449, 6, 7, 1023, 0, 10],
      [451, 6, null, null, null, 10],
      [509, 7, 0, 1023, 0, 10],
    ]
  )
  for (const row of rows) {
    assert.deepEqual(row.established, [21])
    assert.equal(row.progress, 1)
    assert.equal(row.inside, 0)
    assert.deepEqual(row.members, [])
  }
  console.log(
    'PASS: Mission 2 Green requests Tower staff, saves under the selection lock and retries after empty selection'
  )
} finally {
  await browser.close()
}
