import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'

function findHit(kind) {
  const scene = globalThis.testScene,
    w = scene.world,
    canvas = scene.renderer.domElement,
    rect = canvas.getBoundingClientRect()
  // The replay follows the same reachable opening target on both builds.
  // Tree 9 can instead trigger the independent route-failure warning (603).
  const trees = w.trees.filter(t => t.id === 19 && t.logs > 0 && t.model === 5)
  const people = w.units.filter(
    u => u.team === 'blue' && u.kind === 'brave' && u.inside === null && !u.ghost && u.hp > 0
  )
  for (const candidate of kind === 'tree' ? trees : people) {
    const y = scene.y(candidate)
    for (let offset = kind === 'tree' ? 2 : 0; offset < 9; offset += 0.5) {
      const q = scene.screen(candidate, y + offset)
      const x = Math.round(rect.left + ((q.x + 1) * rect.width) / 2)
      const row = Math.round(rect.top + ((1 - q.y) * rect.height) / 2)
      if (
        x < rect.left + 50 ||
        x > rect.right - 50 ||
        row < 90 ||
        row > rect.bottom - 90 ||
        document.elementFromPoint(x, row) !== canvas
      )
        continue
      const ev = { clientX: x, clientY: row },
        person = scene.pickUnit(ev)?.id,
        model = scene.picking.pick(ev)
      if (
        kind === 'brave'
          ? person === candidate.id
          : !person &&
            model === candidate.id &&
            scene.picking.pickPerson(ev) === null &&
            !scene.pickWorldObject(ev)
      ) {
        return {
          id: candidate.id,
          x,
          y: row,
          model: candidate.model,
          logs: candidate.logs,
          turn: w.turn,
        }
      }
    }
  }
  throw new Error(`No exposed ${kind} of ${people.length} Braves and ${trees.length} trees`)
}

function observeRelease(brave) {
  const s = globalThis.testScene,
    w = s.world,
    next = w.nextId,
    sound = s.onSound,
    cues = [],
    actor = w.units.find(u => u.team === 'blue' && u.kind === 'brave' && u.id === brave)
  if (!actor || w.paused || w.inputMask || !w.selected.includes(actor.id))
    throw new Error('Brave is not ready')
  s.onSound = function (cue, ...args) {
    cues.push(cue)
    return Reflect.apply(sound, this, [cue, ...args])
  }
  const record = event => {
    globalThis.orderSample = {
      cues,
      release: {
        button: event.button,
        trusted: event.isTrusted,
        model: s.picking.pick(event),
        person: s.picking.pickPerson(event),
      },
      tree: actor.tree,
      notice: w.routeNotice,
      turn: w.turn,
      orderTurn: w.lastOrderTurn,
      cell: w.lastOrderCell,
      message: w.message,
      serial: w.orderAnnouncementSerial,
      until: w.messageUntil,
      time: w.time,
      marker: w.effects
        .filter(f => f.id >= next && f.kind === 'orderMarker')
        .map(f => [f.id, f.x, f.z]),
      pointer: s.pointerAck.target,
      acknowledged: s.pointerAck.until > performance.now(),
      actor: actor.id,
      x: actor.x,
      z: actor.z,
      target: actor.target,
      selected: [...w.selected],
    }
    s.onSound = sound
  }
  s.renderer.domElement.addEventListener('pointerup', record, { once: true })
}

export default async function harvest({ page, output, openMission }) {
  page.setDefaultTimeout(75000)
  const report = {},
    save = () => writeFileSync(join(output, 'gather.json'), JSON.stringify(report, null, 2))
  await openMission(1, { settleMessages: true })
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.waitForFunction(() => {
    const s = globalThis.testScene,
      w = s.world
    return w.turn >= 98 && !w.paused && !w.inputMask && !s.cameraMotion.active && !s.messageModal
  })
  if (await page.evaluate(() => globalThis.testScene.world.selected.length))
    await page.keyboard.press('Escape')
  const tree = await page.evaluate(findHit, 'tree')
  assert.equal(tree.id, 19)
  report.tree = tree
  save()
  await page.mouse.move(tree.x, tree.y)
  await page.waitForFunction(
    id =>
      globalThis.testScene.tooltipController.key === id &&
      !globalThis.testScene.tooltipElement.hidden,
    tree.id,
    { timeout: 9400 }
  )
  await page.screenshot({ path: join(output, 'hover.png') })
  const hover = await page.evaluate(() => ({
    key: globalThis.testScene.tooltipController.key,
    text: globalThis.testScene.tooltip.text,
    visible: !globalThis.testScene.tooltipElement.hidden,
    turn: globalThis.testScene.world.turn,
  }))
  assert.equal(hover.key, tree.id)
  assert.equal(hover.text, 'Tree: Select Braves and {}to gather wood. |}query.')
  assert.equal(hover.visible, true)
  report.hover = hover
  save()
  const brave = await page.evaluate(findHit, 'brave')
  report.brave = brave
  save()
  await page.mouse.click(brave.x, brave.y)
  await page.waitForFunction(id => globalThis.testScene.world.selected.includes(id), brave.id, {
    timeout: 8500,
  })
  assert.deepEqual(await page.evaluate(() => globalThis.testScene.world.selected), [brave.id])
  await page.mouse.move(tree.x, tree.y)
  await page.waitForFunction(() => globalThis.testScene.tooltipElement.hidden)
  const ready = await page.evaluate(({ x, y }) => {
    const s = globalThis.testScene,
      ev = { clientX: x, clientY: y }
    return {
      hit: s.picking.pick(ev),
      under: s.pickUnit(ev)?.id ?? null,
      selected: s.world.selected,
      turn: s.world.turn,
      canvas: document.elementFromPoint(x, y) === s.renderer.domElement,
    }
  }, tree)
  report.ready = ready
  save()
  assert.equal(ready.hit, tree.id)
  assert.equal(ready.canvas, true)
  assert.equal(ready.under, null)
  assert.deepEqual(ready.selected, [brave.id])
  await page.evaluate(observeRelease, brave.id)
  await page.mouse.click(tree.x, tree.y)
  const result = await page.evaluate(() => globalThis.orderSample)
  report.result = result
  save()
  assert.equal(result.release.trusted, true)
  assert.equal(result.release.button, 0)
  assert.equal(result.orderTurn, result.turn)
  assert.equal(result.tree, tree.id)
  assert.equal(result.release.model, tree.id)
  assert.equal(result.message, 'Your followers are on the move.')
  assert.equal(result.pointer, tree.id)
  assert.equal(result.acknowledged, true)
  assert.equal(result.release.person, null)
  assert.deepEqual(result.marker, [])
  assert.deepEqual(result.cues.slice(0, 2), [106, 55])
  assert.equal(result.notice, null)
  assert.ok(result.serial > 0)
  assert.ok(Math.abs(result.until - result.time - 9) < 1e-8)
  const status = page.locator('[data-order-announcement] span')
  await status.waitFor({ state: 'attached', timeout: 4500 })
  assert.equal(await status.textContent(), result.message)
  assert.equal(await page.locator('.world-message').count(), 0)
  await page.screenshot({ path: join(output, 'gather.png') })
  await page.waitForFunction(
    ({ id, x, z }) => {
      const actor = globalThis.testScene.world.units.find(u => u.id === id)
      return actor.x !== x || actor.z !== z
    },
    { id: brave.id, x: result.x, z: result.z },
    { timeout: 13000 }
  )
  const moved = await page.evaluate(id => {
    const w = globalThis.testScene.world,
      actor = w.units.find(u => u.id === id)
    return { x: actor.x, z: actor.z, tree: actor.tree, turn: w.turn, time: w.time }
  }, brave.id)
  report.moved = moved
  save()
  assert.ok(moved.turn > result.turn)
  assert.equal(moved.tree, tree.id)
  assert.ok(moved.time < result.until)
  assert.equal(await status.textContent(), result.message)
  await page.waitForFunction(until => globalThis.testScene.world.time >= until, result.until, {
    timeout: 33000,
  })
  await status.waitFor({ state: 'detached' })
  assert.equal(await page.locator('.world-message').count(), 0)
  return report
}
