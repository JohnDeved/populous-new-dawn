import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages, bindGame } from './browser-game.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = process.argv[2]
assert.ok(out)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 3)
  await settleOpeningMessages(page)
  // Mission 3 starts the flyby on turn 16. Fixed ticks alone cannot finish it.
  await page.waitForFunction(() => {
    const world = window.testScene.world
    return (
      world.turn >= 16 && (!(world.flyby.flags & 1) || document.querySelector('.skip-introduction'))
    )
  })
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
      const ai = w.campaignAIs[2],
        rows = []
      const read = () => {
        const people = w.units.filter(u => u.team === 'yellow' && u.hp > 0 && u.native)
        const task = ai.tasks.find(t => t.type === 5 && t.flags & 1)
        const marks = people.filter(u => u.native.flags4 & 0x40000).map(u => u.id)
        const selected = people.filter(u => u.native.state === 14).map(u => u.id)
        const moving = people.flatMap(u => {
          const p = u.native,
            order = currentPersonOrder(w.buildingOrders, p)
          return order?.model === 3
            ? [[u.id, p.commands[p.commandCursor], order.a, order.b, order.references]]
            : []
        })
        rows.push({
          turn: w.turn,
          attempts: ai.producers.find(p => p.id === 10).attempts,
          phase: task?.phase ?? null,
          lock: ai.selectionOwner,
          marks,
          selected,
          moving,
        })
      }
      if (w.turn === 258) read()
      while (w.turn < end) {
        const prev = w.turn
        tick(w, 1 / 12)
        if (w.turn === prev) throw Error('stalled at ' + prev)
        if ([157, 253, 254, 255, 258, 261, 264, 267, 318, 338].includes(w.turn)) read()
      }
      const focus = w.units.find(u => u.id === 3413)
      scene.focus(focus)
      scene.startGroundView(3, Math.PI / 4)
      for (let i = 0; i < 18; i++) scene.updateCameraMotion(1 / 24)
      scene.onChange()
      scene.animate(scene.previous)
      cancelAnimationFrame(scene.frame)
      return { rows }
    }, end)
  const before = await sample(258)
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
  const after = await sample(338)
  console.log(JSON.stringify(after))
  await page.screenshot({ path: out + '/home.png' })
  writeFileSync(out + '/runs.json', JSON.stringify({ before, after, errors }))
  assert.deepEqual(errors, [])
  assert.deepEqual(before.rows.at(-1), after.rows[0])
  const rows = [...before.rows, ...after.rows.slice(1)]
  assert.deepEqual(
    rows.map(r => r.turn),
    [157, 253, 254, 255, 258, 261, 264, 267, 318, 338]
  )
  const [first, marked, created, locked, chosen, waiting, issued, retired, later, finished] = rows
  assert.deepEqual(first.marks, [3413])
  assert.equal(marked.marks.length, 13)
  assert.deepEqual(
    [marked.attempts, created.attempts, created.phase, locked.phase, locked.lock],
    [0, 1, 0, 3, 2]
  )
  assert.deepEqual([chosen.phase, chosen.lock, chosen.marks, waiting.phase], [4, 2, [], 5])
  assert.deepEqual(chosen.selected, marked.marks)
  assert.deepEqual(waiting.selected, marked.marks)
  assert.deepEqual([issued.phase, issued.lock, issued.selected], [6, 10, []])
  const commands = issued.moving.filter(([id]) => marked.marks.includes(id))
  assert.deepEqual(
    commands.map(([id]) => id),
    marked.marks
  )
  assert.equal(new Set(commands.map(([, slot]) => slot)).size, 1)
  for (const order of commands) assert.deepEqual(order.slice(2), [56960, 21120, 13])
  assert.equal(retired.phase, null)
  assert.equal(later.phase, null)
  assert.ok(!finished.moving.some(([id]) => marked.marks.includes(id)))
  console.log(
    'PASS: Yellow selects thirteen converts, restores the selection after Load and shares one return order'
  )
} finally {
  await browser.close()
}
