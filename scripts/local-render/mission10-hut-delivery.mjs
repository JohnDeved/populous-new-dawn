import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { openMission10, queueMission10Trees } from './mission10-timber-input.mjs'

export default async function mission10HutDelivery({ page, output }) {
  await openMission10(page)

  await page.evaluate(async () => {
    const { entranceWood } = await import('/app/live-construction-runtime.ts')
    const { buildingPose, buildingOutsidePoint } = await import('/app/building-shapes.ts')
    const s = testScene
    const { nativePosition } = await import('/app/world-terrain-runtime.ts')
    const trace = (window.m10Trace = { orderIds: [], turns: [], inputs: [] })
    const inDoorCell = (a, b) => !(((a.x ^ b.x) | (a.y ^ b.y)) & 0xfe00)
    const after = s.gameClock.afterTurn
    const input = e =>
      trace.inputs.push({
        ctrl: e.ctrlKey,
        trusted: e.isTrusted,
        tag: e.target.tagName,
        turn: s.world.turn,
      })
    document.addEventListener('pointerup', input, true)
    window.sampleTimberTrip = w => {
      const u = w.units.find(unit => unit.id === 120)
      const tree = w.trees.find(t => t.id === 109)
      const p = u.native
      const plan = w.buildings.find(b => b.id === trace.plan)
      return {
        turn: w.turn,
        phase: p.substate,
        counter: p.counter,
        current: p.commands[p.commandCursor],
        refs: trace.orderIds.map(id => w.buildingOrders.records[id].references),
        recipients: w.buildingOrders.records[trace.orderIds[1]]?.timberRecipients?.map(
          ({ id, quota, assigned }) => [id, quota, assigned]
        ),
        stock: tree.logs,
        tree: u.tree,
        work: u.harvest?.remaining,
        cargo: p.cargo,
        motion: p.motionGroup,
        target: p.target,
        x: p.x,
        y: p.y,
        goal: [p.goalX, p.goalY],
        door: plan && buildingOutsidePoint(buildingPose(plan)),
        wood: plan && entranceWood(w, plan),
        loose: w.trees
          .filter(
            t =>
              t.model === 11 &&
              t.logs === 1 &&
              t.sceneryBirth === 'loose-log' &&
              plan &&
              inDoorCell(nativePosition(w, t), buildingOutsidePoint(buildingPose(plan)))
          )
          .map(t => t.id),
      }
    }
    s.gameClock.afterTurn = () => {
      after()
      trace.turns.push(window.sampleTimberTrip(s.world))
    }
    window.finishTrip = () => {
      s.gameClock.afterTurn = after
      document.removeEventListener('pointerup', input, true)
      return trace
    }
  })
  const { picked, orders, pick } = await queueMission10Trees(page)
  picked.push(await pick(119, true))
  assert.deepEqual(await page.evaluate(() => testScene.world.selected), [119])
  const button = name => page.getByRole('button', { name, exact: true })
  await button('buildings B').click()
  const site = await page.evaluate(async () => {
    const s = testScene,
      point = { x: 31, z: 11 }
    s.focus(point)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const v = s.screen(point),
      rect = s.renderer.domElement.getBoundingClientRect()
    const { buildingPlanPose } = await import('/app/construction-runtime.ts')
    for (let i = 0; i < 60; i++) {
      const x = Math.round(rect.left + ((1 + v.x) * rect.width) / 2)
      const y =
        Math.round(rect.top + ((1 - v.y) * rect.height) / 2) + (i % 2 ? 1 : -1) * Math.ceil(i / 2)
      const ground = s.pick({ clientX: x, clientY: y })
      if (!ground || document.elementFromPoint(x, y) !== s.renderer.domElement) continue
      const pose = buildingPlanPose(s.world, 'hut', ground)
      if (pose.anchorX === 9728 && pose.anchorY === 60416) return { x, y, ground }
    }
    throw Error('Cannot pick the Mission 10 Hut site')
  })
  await button('Hut, 3 wood').click()
  await page.waitForFunction(() => testScene.world.mode === 'hut', null, { timeout: 5000 })
  await page.mouse.move(site.x, site.y)
  await page.waitForFunction(
    () => testScene.cursor.visible && !testScene.cursor.userData.invalid,
    null,
    { timeout: 5000 }
  )
  await page.mouse.click(site.x, site.y)
  const plan = await page.evaluate(async () => {
    const { buildingPose } = await import('/app/building-shapes.ts')
    const w = testScene.world,
      b = w.buildings.at(-1)
    m10Trace.plan = b.id
    return {
      turn: w.turn,
      id: b.id,
      team: b.team,
      kind: b.kind,
      builders: b.builders,
      pose: buildingPose(b),
      message: w.message,
    }
  })
  assert.ok(
    plan.team === 'blue' &&
      plan.kind === 'hut' &&
      plan.builders.includes(119) &&
      !plan.builders.includes(120),
    JSON.stringify(plan)
  )
  assert.deepEqual(plan.pose, { object: 107, angle: 0, anchorX: 9728, anchorY: 60416 })
  await page.screenshot({ path: join(output, 'plan.png') })
  const second = orders[1].id
  const menu = page.locator('dialog[data-original-pause-menu]')
  const row = name => menu.getByRole('button', { name, exact: true })
  let saved
  try {
    await page.waitForFunction(
      () =>
        m10Trace.turns.some(
          t => (t.phase === 4 && t.motion && t.target === m10Trace.plan) || t.refs[1] === 0
        ),
      null,
      { timeout: 75000 }
    )
    await button('Game settings').click()
    saved = await page.evaluate(() => sampleTimberTrip(testScene.world))
    assert.ok(
      saved.phase === 4 && saved.target === plan.id && saved.cargo === 100 && saved.motion,
      'Expected a route from the second tree to the Blue Hut'
    )
    await row('Save Game').click()
    await row('Save checkpoint').click()
    await menu.getByText('Checkpoint saved in this browser.', { exact: true }).waitFor()
    await row('Back').click()
    await row('Continue Game').click()
    await page.waitForFunction(
      () =>
        m10Trace.turns.some(
          t =>
            t.phase === 4 &&
            t.motion &&
            t.cargo === 100 &&
            t.target === m10Trace.plan &&
            Math.abs(t.y - t.goal[1]) < 1600
        ),
      null,
      { timeout: 110000 }
    )
    await page.screenshot({ path: join(output, 'approach.png') })
    await page.waitForFunction(
      () => m10Trace.turns.some(t => t.phase === 5 && t.cargo === 0 && t.loose.length === 1),
      null,
      { timeout: 15000 }
    )
    await page.screenshot({ path: join(output, 'deposit.png') })
    await page.waitForFunction(() => m10Trace.turns.some(t => t.refs[1] === 0), null, {
      timeout: 130000,
    })
  } finally {
    const trace = await page.evaluate(() => window.finishTrip())
    writeFileSync(
      join(output, 'delivery.json'),
      JSON.stringify({ ...trace, plan, site, picked, orders })
    )
  }
  const { inputs, turns } = await page.evaluate(() => m10Trace)
  assert.ok(inputs.every(e => e.trusted))
  assert.equal(inputs.filter(e => e.tag === 'CANVAS' && e.ctrl).length, 2)
  const harvest = turns.find(
    t => t.current === second && t.tree === 109 && t.work > 0 && t.cargo === 100
  )
  assert.ok(harvest && plan.turn < harvest.turn)
  const trip = turns.filter(t => t.turn > harvest.turn && t.current === second)
  const route = trip.find(t => t.phase === 4 && t.target === plan.id && t.motion)
  assert.ok(route, 'Expected a route from the second tree to the Blue Hut')
  const arrival = trip.find(t => t.phase === 5 && t.cargo === 100)
  const drop = trip.find(t => t.phase === 5 && !t.cargo && t.loose.length === 1)
  const release = turns.find(t => t.refs[1] === 0)
  assert.ok(
    arrival &&
      drop &&
      route.turn < arrival.turn &&
      arrival.turn + 1 === drop.turn &&
      drop.turn < release.turn
  )
  assert.equal(drop.wood, arrival.wood + 100)
  assert.deepEqual(
    route.recipients.map(([id, , assigned]) => [id, assigned]),
    [[plan.id, 1]]
  )
  assert.deepEqual(drop.recipients, route.recipients)
  assert.equal(release.recipients, undefined)
  assert.deepEqual(route.goal, [9984, 59776])
  assert.deepEqual(drop.goal, [10496, 59776])
  assert.equal(arrival.counter & 1, 0)
  assert.equal(release.counter & 1, 0)
  assert.equal(release.stock, harvest.stock)
  assert.equal(release.cargo, 0)
  assert.deepEqual(release.refs, [0, 0])
  await page.screenshot({ path: join(output, 'exit.png') })
  const expected = turns.filter(t => t.turn >= saved.turn && t.turn <= release.turn)
  assert.deepEqual(expected[0], saved)
  assert.equal(expected.length, release.turn - saved.turn + 1)
  // Observe the replacement synchronously, then replay each visit before the next animation frame.
  await page.evaluate(async count => {
    const { tick } = await import('/app/model.ts')
    const prior = testStore.getWorld()
    const unsubscribe = testStore.subscribe(() => {
      const w = testStore.getWorld()
      if (w === prior) return
      unsubscribe()
      const rows = [sampleTimberTrip(w)]
      queueMicrotask(() => {
        try {
          if (w.paused) throw Error('Load left the world paused')
          while (rows.length < count) {
            tick(w, 1 / 12)
            rows.push(sampleTimberTrip(w))
          }
          window.reloadedTrip = { rows }
        } catch (error) {
          window.reloadedTrip = { error: String(error) }
        }
      })
    })
  }, expected.length)
  await button('Game settings').click()
  await row('Load Game').click()
  await row('Load checkpoint').click()
  await page.waitForFunction(() => window.reloadedTrip)
  const loaded = await page.evaluate(() => window.reloadedTrip)
  writeFileSync(join(output, 'reloaded.json'), JSON.stringify(loaded))
  assert.equal(loaded.error, undefined)
  assert.deepEqual(loaded.rows, expected)
  return { picked, plan, harvest, route, saved, arrival, drop, release, compared: expected.length }
}
