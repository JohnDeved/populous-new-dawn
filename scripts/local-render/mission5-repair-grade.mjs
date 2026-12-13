import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import {
  showAllMissions,
  bindGame,
  settleOpeningMessages,
  collapseCampaignMessages,
} from '../browser-game.mjs'
// Observe the defeated tribe's foundations after a normal order to Red Hut 83.
// Camera focus only. Keep the result overlay open so the simulation continues.
export default async function ({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 5', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  await collapseCampaignMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () =>
      window.testScene.world.turn >= 72 &&
      !window.testScene.world.paused &&
      !window.testScene.world.inputMask
  )
  const start = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world
    const bs = w.buildings.filter(b => b.team === 'blue')
    const { buildingPose, buildingGradeVertices } = await import('/app/building-shapes.ts')
    const grid = bs.map(b => buildingGradeVertices(buildingPose(b)).map(v => v.index))
    const snapshot = () =>
      bs.map((b, k) => [
        b.id,
        b.hp,
        b.damageState?.plan?.remaining,
        w.buildings.includes(b),
        grid[k].filter(i => w.land.cliffs[i] === 127 && w.land.flags[i] & 0x4000000).length,
      ])
    window.gradeRows = []
    const previous = s.gameClock.afterTurn
    let last
    s.gameClock.afterTurn = () => {
      previous()
      const fields = snapshot(),
        key = JSON.stringify(fields)
      if (key !== last) window.gradeRows.push([w.turn, w.status, fields])
      last = key
    }
    const people = w.units.filter(u => u.team === 'blue' && u.hp > 0 && u.inside === null)
    window.gradeEvents = []
    for (const type of ['pointerdown', 'pointerup'])
      s.renderer.domElement.addEventListener(
        type,
        e => window.gradeEvents.push([type, e.isTrusted, e.button, w.turn]),
        true
      )
    s.focus(people[0])
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const rect = s.renderer.domElement.getBoundingClientRect()
    window.gradeLocate = o => {
      const p = s.screen(o)
      return [
        Math.round(rect.left + ((p.x + 1) * rect.width) / 2),
        Math.round(rect.top + ((1 - p.y) * rect.height) / 2),
      ]
    }
    const points = people.map(window.gradeLocate)
    const xs = points.map(p => p[0]),
      ys = points.map(p => p[1])
    return {
      turn: w.turn,
      ids: people.map(u => u.id),
      grid,
      points,
      box: [Math.min(...xs) - 55, Math.min(...ys) - 45, Math.max(...xs) + 55, Math.max(...ys) + 45],
    }
  })
  const record = async () => {
    const r = await page.evaluate(() => ({
      turn: window.testScene.world.turn,
      status: window.testScene.world.status,
      selected: window.testScene.world.selected,
      events: window.gradeEvents,
      rows: window.gradeRows,
    }))
    writeFileSync(join(output, 'report.json'), JSON.stringify({ start, ...r }))
    return r
  }
  assert.deepEqual(start.ids, [111, 112, 113, 114, 115])
  const [x, y, a, b] = start.box
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(a, b, { steps: 10 })
  await page.mouse.up()
  const chosen = await record()
  assert.deepEqual([...chosen.selected].sort(), [...start.ids].sort())
  const hit = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world,
      obj = w.buildings.find(o => o.id === 83)
    s.focus(obj)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const [cx, cy] = window.gradeLocate(obj)
    for (let r = 0; r < 81; r += 3)
      for (let k = 0; k < 16; k++) {
        const x = Math.round(cx + r * Math.cos((k * Math.PI) / 8)),
          y = Math.round(cy + r * Math.sin((k * Math.PI) / 8)),
          e = { clientX: x, clientY: y }
        if (
          document.elementFromPoint(x, y) === s.renderer.domElement &&
          !s.pickUnit(e) &&
          s.picking.pick(e) === 83
        )
          return [x, y]
      }
    throw Error('Hut 83 not pickable at ' + [cx, cy])
  })
  await page.mouse.click(...hit)
  await record()
  await page.screenshot({ path: join(output, 'order.png') })
  await page.mouse.move(330, 630)
  await page.waitForFunction(
    () =>
      window.testScene.world.turn >= 2000 ||
      window.gradeRows.at(-1)?.[2].every(b => !b[3]) ||
      window.testScene.world.paused,
    null,
    { timeout: 360000 }
  )
  const result = await record()
  assert.ok(result.events.length >= 4 && result.events.every(e => e[1]))
  assert.equal(result.status, 'lost')
  assert.deepEqual(result.rows.at(-1)[2], [
    [61, 0, 0, false, 20],
    [62, 0, 0, false, 16],
    [63, 0, 0, false, 4],
    [96, 0, 0, false, 4],
  ])
  for (const [, , fields] of result.rows) {
    for (const [k, [, hp, , , count]] of fields.entries())
      assert.equal(count, hp > 0 ? 0 : start.grid[k].length)
  }
  return {
    order: result.events,
    chosen: chosen.selected,
    turn: result.turn,
    status: result.status,
    last: result.rows.at(-1),
  }
}
