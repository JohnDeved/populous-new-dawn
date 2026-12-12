import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { showAllMissions, bindGame, settleOpeningMessages } from '../browser-game.mjs'
// #1335. Follow the default orientation, with camera-assisted clicks only.
// Retain one row per simulation turn so the cause of the delay can be checked
// independently of the rendered frame rate.
export default async function grade({ page, output }) {
  await showAllMissions(page)
  await page.getByRole('button', { name: 'Mission 20', exact: true }).click()
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(
    () => !window.testScene.world.paused && !window.testScene.world.inputMask
  )
  await page.getByRole('button', { name: 'buildings B', exact: true }).click()
  const button = page.getByRole('button', { name: 'Boat House, 5 wood', exact: true })
  await button.waitFor()
  const target = await page.evaluate(async () => {
    const { buildingPlanPose, placementError, browserPosition } = await import('/app/model.ts')
    const s = window.testScene,
      w = s.world,
      site = { x: -18, z: -38 }
    const pose = buildingPlanPose(w, 'boatHouse', site)
    const center = browserPosition({ x: pose.anchorX, y: pose.anchorY })
    s.focus(center)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const p = s.screen(center),
      r = s.renderer.domElement.getBoundingClientRect()
    for (let n = 0; n < 65; n += 2)
      for (let k = 0; k < 16; k++) {
        const x = Math.round(r.left + ((p.x + 1) * r.width) / 2 + n * Math.cos((k * Math.PI) / 8))
        const y = Math.round(r.top + ((1 - p.y) * r.height) / 2 + n * Math.sin((k * Math.PI) / 8))
        if (document.elementFromPoint(x, y) !== s.renderer.domElement) continue
        const picked = s.pick({ clientX: x, clientY: y })
        if (!picked || placementError(w, 'boatHouse', picked)) continue
        const test = buildingPlanPose(w, 'boatHouse', picked)
        if (test.anchorX !== pose.anchorX || test.anchorY !== pose.anchorY) continue
        return {
          x,
          y,
          center,
          site,
          turn: w.turn,
          angle: pose.angle,
          selected: [...w.selected],
          prior: w.buildings.map(b => b.id),
        }
      }
    throw Error(
      JSON.stringify({
        center,
        site,
        why: placementError(w, 'boatHouse', site),
        angle: pose.angle,
        turn: w.turn,
      })
    )
  })
  await button.click()
  await page.mouse.move(target.x, target.y)
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  )
  await page.evaluate(() =>
    document.addEventListener(
      'pointerup',
      e =>
        (window.placement = {
          trusted: e.isTrusted,
          tag: e.target.tagName,
          turn: window.testScene.world.turn,
        }),
      { once: true, capture: true }
    )
  )
  await page.mouse.click(target.x, target.y)
  const first = await page.evaluate(async target => {
    const { buildingPose, buildingGradeVertices, buildingFootprintCells } =
      await import('/app/building-shapes.ts')
    const { dockLaneClear } = await import('/app/building-terrain.ts')
    const { nativePosition } = await import('/app/world-terrain-runtime.ts')
    const s = window.testScene,
      w = s.world
    const b = w.buildings.find(
      o => o.kind === 'boatHouse' && o.team === 'blue' && !target.prior.includes(o.id)
    )
    if (!b)
      throw Error(JSON.stringify({ input: window.placement, mode: w.mode, selected: w.selected }))
    const pose = buildingPose(b),
      verts = buildingGradeVertices(pose),
      cells = new Set(buildingFootprintCells(pose))
    const sample = () => {
      const plan = b.preparation
      const workers = w.units.filter(u => u.work === b.id)
      return {
        turn: w.turn,
        foundation: b.foundation * 45,
        laneClear: dockLaneClear(w.land.heights, pose),
        shore: [w.land.heights[2301], w.land.heights[2302]],
        shots: w.shots.convertWild,
        wild: w.units.find(u => u.id === 242)?.team ?? null,
        casts: w.spellCasts[0][17],
        progress: b.progress,
        logs: b.logs,
        plan: plan && {
          height: plan.height,
          alternate: plan.alternateHeight,
          work: plan.work,
          counter: plan.counter,
          dirty: plan.dirty,
        },
        heights: verts.map(v => [v.index, v.mask, w.land.heights[v.index]]),
        present: w.buildings.includes(b),
        crew: workers.map(u => {
          const task = u.builder,
            p = task?.person,
            pos = nativePosition(w, u)
          return {
            id: u.id,
            task: task?.task,
            phase: task?.phase,
            busy: task?.busy,
            restart: task?.restart,
            x: p?.x,
            y: p?.y,
            goalX: p?.goalX,
            goalY: p?.goalY,
            onSite: cells.has(((pos.y & 65535) >> 9) * 128 + ((pos.x & 65535) >> 9)),
          }
        }),
      }
    }
    window.gradeTrace = { b, rows: [sample()] }
    const previous = s.gameClock.afterTurn
    s.gameClock.afterTurn = (...args) => {
      previous?.apply(s.gameClock, args)
      window.gradeTrace.rows.push(sample())
    }
    return { input: window.placement, pose, id: b.id, row: sample() }
  }, target)
  assert.ok(first.input.trusted && first.input.tag === 'CANVAS')
  await page.screenshot({ path: join(output, 'placed.png') })
  await page.getByRole('button', { name: /^spells/ }).click()
  const spell = page.getByRole('button', { name: /^Convert Wild, / })
  await spell.click({ button: 'right', modifiers: ['Control'] })
  await page.waitForFunction(
    turn => {
      const w = window.testScene.world
      return w.turn >= turn + 400 && w.shots.convertWild >= 1
    },
    first.row.turn,
    { timeout: 125000 }
  )
  const point = await page.evaluate(async () => {
    const s = window.testScene,
      w = s.world
    const u = w.units.find(u => u.id === 242)
    if (!u || u.team !== 'wild' || window.gradeTrace.b.progress !== 0)
      throw Error('Control did not reach blocked placement')
    s.focus(u)
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const p = s.screen(u),
      r = s.renderer.domElement.getBoundingClientRect()
    for (let n = 0; n < 45; n++)
      for (let k = 0; k < 16; k++) {
        const x = Math.round(r.left + ((p.x + 1) * r.width) / 2 + n * Math.cos((k * Math.PI) / 8))
        const y = Math.round(r.top + ((1 - p.y) * r.height) / 2 + n * Math.sin((k * Math.PI) / 8))
        if (document.elementFromPoint(x, y) !== s.renderer.domElement) continue
        const picked = s.pick({ clientX: x, clientY: y })
        if (picked && Math.hypot(picked.x - u.x, picked.z - u.z) < 0.6)
          return { x, y, picked, id: u.id, before: w.shots.convertWild, turn: w.turn }
      }
    throw Error('Wild target hidden')
  })
  await page.screenshot({ path: join(output, 'blocked.png') })
  await spell.click()
  await page.mouse.move(point.x, point.y)
  await page.evaluate(() =>
    document.addEventListener(
      'pointerup',
      e =>
        (window.castInput = {
          trusted: e.isTrusted,
          tag: e.target.tagName,
          turn: window.testScene.world.turn,
        }),
      { once: true, capture: true }
    )
  )
  await page.mouse.click(point.x, point.y)
  const castInput = await page.evaluate(() => window.castInput)
  assert.ok(castInput.trusted && castInput.tag === 'CANVAS')
  await page.waitForFunction(
    turn => window.testScene.world.turn >= turn + 950 || window.gradeTrace.b.progress === 1,
    castInput.turn,
    { timeout: 160000 }
  )
  writeFileSync(join(output, 'cast.json'), JSON.stringify({ castInput, point }))
  await page.screenshot({ path: join(output, 'late.png') })
  // #1469. Follow the completed building for the same interval as the blocked control.
  await page.waitForFunction(
    () => {
      const completed = window.gradeTrace.rows.find(r => r.progress === 1)
      return completed && window.testScene.world.turn >= completed.turn + 200
    },
    null,
    { timeout: 85000 }
  )
  await page.screenshot({ path: join(output, 'lane.png') })
  const rows = await page.evaluate(() => window.gradeTrace.rows)
  writeFileSync(join(output, 'site.json'), JSON.stringify({ target, first, rows }))
  const water = rows.map(r => r.heights.find(v => v[0] === 2301)?.[2])
  assert.ok(rows.every((r, i) => !i || r.turn === rows[i - 1].turn + 1))
  assert.equal(first.pose.angle, 0)
  assert.deepEqual(target.center, { x: -18, z: -38 })
  const blocked = rows.filter(r => r.turn >= first.row.turn + 350 && r.turn < castInput.turn)
  assert.ok(blocked.length >= 50)
  assert.ok(
    blocked.every(
      r => r.wild === 'wild' && r.progress === 0 && r.plan?.work === 100 && r.crew.length === 6
    )
  )
  const cleared = rows.find(r => r.wild === null)
  const allocated = rows.find(r => r.progress > 0)
  assert.ok(cleared && cleared.turn > castInput.turn)
  assert.ok(allocated && allocated.turn > cleared.turn)
  assert.ok(
    rows
      .filter(r => r.turn < allocated.turn)
      .every(r => r.heights.some(([i, mask, h]) => i === 2301 && mask === 134 && h === 2))
  )
  assert.equal(rows.at(-1).progress, 1)
  assert.ok(rows.some(r => r.casts > 0))
  const finished = rows.slice(rows.findIndex(r => r.progress === 1))
  assert.ok(finished.length >= 201)
  assert.ok(finished.every(r => r.present && r.progress === 1))
  assert.ok(finished.every(r => r.foundation === 1))
  for (const [visit, row] of finished.entries()) {
    assert.equal(row.laneClear, visit >= 6, 'lane at turn ' + row.turn)
    assert.deepEqual(row.shore, visit >= 6 ? [0, 0] : [1, 2])
  }
  return {
    input: first.input,
    id: first.id,
    center: target.center,
    selected: target.selected,
    angle: target.angle,
    water: [...new Set(water)],
    turns: rows.length,
    start: rows[0].turn,
    cast: castInput.turn,
    cleared: cleared.turn,
    allocated: allocated.turn,
    complete: finished[0].turn,
    laneClear: finished.find(r => r.laneClear).turn,
    last: finished.at(-1).turn,
  }
}
