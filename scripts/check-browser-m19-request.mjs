import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, bindGame } from './browser-game.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 19)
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
        ai = w.campaignAIs[1],
        b = w.buildings.find(o => o.id === 149)
      const start = w.turn
      const read = () => {
        const task = ai.tasks.find(t => t.flags & 1 && t.type === 16)
        const boats = w.vehicles.filter(v => v.team === 'red' && v.active)
        rows.push({
          turn: w.turn,
          phase: task?.phase ?? null,
          target: task?.target ?? null,
          lock: ai.selectionOwner,
          members: task ? [...task.members] : [],
          workers: w.units.filter(u => u.inside === 149 || u.work === 149).map(u => u.id),
          inside: b.admission?.inside ?? 0,
          timber: b.boatTimber,
          boats: boats.map(v => [v.id, v.model, v.passengers[0]]),
        })
      }
      read()
      while (w.turn < end) {
        const prev = w.turn
        tick(w, 1 / 12)
        if (w.turn === prev) throw Error('stalled at ' + prev)
        if ([63, 64, 65, 66, 67, 68, 160, 232, 244, 314, 322, 323].includes(w.turn)) read()
      }
      scene.focus(b)
      scene.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) scene.updateCameraMotion(1 / 24)
      scene.onChange()
      scene.animate(scene.previous)
      cancelAnimationFrame(scene.frame)
      const boat = w.vehicles.find(v => v.team === 'red' && v.active)
      return {
        start,
        end: w.turn,
        rows,
        rendered: !!(boat && scene.vehicleMeshes.get(boat.id)?.visible),
        message: w.message,
      }
    }, end)
  const before = await sample(65)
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
  const after = await sample(323)
  console.log(JSON.stringify(after))
  await page.screenshot({ path: out + '/launch.png' })
  writeFileSync(out + '/runs.json', JSON.stringify({ before, after, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(
    before.rows.slice(1).map(r => [r.turn, r.phase, r.target, r.lock]),
    [
      [63, 0, 149, 10],
      [64, 3, 149, 0],
      [65, 4, 149, 0],
    ]
  )
  assert.deepEqual(before.rows.at(-1).members, [142, 143, 144, 145])
  assert.deepEqual(after.rows[0], before.rows.at(-1))
  assert.deepEqual(
    after.rows.slice(1, 4).map(r => [r.turn, r.phase, r.lock]),
    [
      [66, 5, 0],
      [67, 7, 10],
      [68, null, 10],
    ]
  )
  assert.deepEqual(after.rows[2].workers, [142, 143, 144, 145])
  assert.deepEqual(
    after.rows.slice(4).map(r => [r.turn, r.timber, r.boats.length]),
    [
      [160, 0, 0],
      [232, 100, 0],
      [244, 200, 0],
      [314, 300, 0],
      [322, 400, 0],
      [323, 0, 1],
    ]
  )
  assert.equal(after.rows[4].inside, 4)
  assert.deepEqual(after.rows.at(-1).boats[0].slice(1), [1, 144])
  assert.equal(after.rendered, true)
  assert.doesNotMatch(after.message, /Boat launched/)
  console.log(
    'PASS: Mission 19 Red selection, checkpoint, order 8, four timber deliveries and rendered Boat'
  )
} finally {
  await browser.close()
}
