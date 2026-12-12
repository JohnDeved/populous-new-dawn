import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, bindGame } from './browser-game.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 12)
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
      const { currentPersonOrder } = await import('/app/person-orders.ts')
      const rows = [],
        start = w.turn
      const source = w.buildings.find(o => o.id === 131)
      const target = () => w.buildings.find(o => o.id === 1019)
      const read = () => {
        const people = [1030, 1060].map(id => {
          const u = w.units.find(u => u.id === id)
          const p = u.resident?.person ?? u.native ?? u.entry?.person ?? u.builder?.person
          const order = p && currentPersonOrder(w.buildingOrders, p)
          return [u.id, u.inside, u.work, order?.model ?? null, order?.a ?? null, p?.flags3 & 1]
        })
        rows.push({
          turn: w.turn,
          people,
          source: source.admission.occupants.filter(Boolean),
          progress: target()?.progress,
          residents: target()?.admission?.occupants?.filter(Boolean) ?? [],
        })
      }
      if (start >= 1083) read()
      while (w.turn < end) {
        const prev = w.turn
        tick(w, 1 / 12)
        if (w.turn === prev) throw Error('stalled at ' + prev)
        if ([955, 1018, 1019, 1082, 1083, 1110, 1195, 1196].includes(w.turn)) read()
      }
      scene.focus(end === 1083 ? source : target())
      scene.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) scene.updateCameraMotion(1 / 24)
      scene.onChange()
      scene.animate(scene.previous)
      cancelAnimationFrame(scene.frame)
      return { start, rows }
    }, end)
  const before = await sample(1083)
  console.log(JSON.stringify(before))
  await page.screenshot({ path: out + '/departures.png' })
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
  const after = await sample(1196)
  console.log(JSON.stringify(after))
  await page.screenshot({ path: out + '/arrival.png' })
  writeFileSync(out + '/runs.json', JSON.stringify({ before, after, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(before.rows.at(-1), after.rows[0])
  const rows = [...before.rows, ...after.rows.slice(1)]
  assert.deepEqual(
    rows.map(row => row.turn),
    [955, 1018, 1019, 1082, 1083, 1110, 1195, 1196]
  )
  const [early, ready, first, waiting, both, construction, approach, arrival] = rows
  assert.ok(early.progress < 1)
  assert.equal(ready.progress, 1)
  assert.deepEqual(early.source, [1030, 1060])
  assert.deepEqual(ready.source, early.source)
  assert.deepEqual(first.source, [1060])
  assert.deepEqual(waiting.source, [1060])
  assert.deepEqual(first.people[0], [1030, null, 1019, 8, 1019, 1])
  assert.deepEqual(both.source, [])
  assert.deepEqual(both.people, [
    [1030, null, 1019, 8, 1019, 1],
    [1060, null, 1019, 8, 1019, 1],
  ])
  assert.equal(construction.people[0][2], 1017)
  assert.deepEqual(approach.residents, [181, 1070])
  assert.deepEqual(arrival.residents, [181, 1070, 1060])
  assert.deepEqual(arrival.people[1], [1060, 1019, 1019, null, null, 0])
  console.log(
    'PASS: Mission 12 Green transfers on separate visits, resumes both orders, and admits the second resident'
  )
} finally {
  await browser.close()
}
