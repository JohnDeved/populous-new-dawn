import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { bindGame } from '../browser-game.mjs'
import {
  meleeCameraInput,
  meleeTargetPoint,
  shiftClickMeleeTarget,
} from '../tutorial-browser/melee-attack.mjs'
import { readCorpseMinimap } from '../tutorial-browser/follower-corpse.mjs'

function groundHit() {
  const s = globalThis.testScene,
    canvas = s.renderer.domElement,
    rect = canvas.getBoundingClientRect()
  for (const [x, z] of [
    [-105, -107],
    [-109, -107],
    [-111, -105],
    [-103, -105],
    [-113, -103],
    [-109, -109],
  ]) {
    const screen = s.screen({ x, z })
    for (let dy = -12; dy <= 12; dy += 4)
      for (let dx = -12; dx <= 12; dx += 4) {
        const px = Math.round(rect.left + ((screen.x + 1) * rect.width) / 2 + dx)
        const py = Math.round(rect.top + ((1 - screen.y) * rect.height) / 2 + dy)
        const ev = { clientX: px, clientY: py }
        if (
          document.elementFromPoint(px, py) !== canvas ||
          s.pickUnit(ev) ||
          s.picking.pickPerson(ev) ||
          s.pickWorldObject(ev) ||
          s.picking.pick(ev) !== null
        )
          continue
        const p = s.pick(ev)
        if (!p || Math.hypot(p.x - x, p.z - z) > 0.42) continue
        return { x: px, y: py, point: { x: p.x, z: p.z } }
      }
  }
  throw new Error('No dry ground hit')
}

function observeRelease() {
  const s = globalThis.testScene,
    w = s.world,
    next = w.nextId,
    sound = s.onSound,
    cues = [],
    actor = w.units.find(u => u.team === 'blue' && u.kind === 'shaman' && !u.ghost)
  if (!actor || w.paused || w.inputMask || !w.selected.includes(actor.id))
    throw new Error('Shaman is not ready')
  s.onSound = function (cue, ...args) {
    cues.push(cue)
    return Reflect.apply(sound, this, [cue, ...args])
  }
  const record = () => {
    globalThis.orderSample = {
      cues,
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

function orderState() {
  const w = globalThis.testScene.world
  return {
    turn: w.turn,
    paused: w.paused,
    until: w.messageUntil,
    time: w.time,
    message: w.message,
    serial: w.orderAnnouncementSerial,
    target: w.units.find(u => u.id === 54).target,
  }
}

// All missions → Mission 2. Read real canvas hits and the synchronous release.
// Never advance the clock or write the selection, actor or order state.
export default async function orders({ page, openMission, output }) {
  page.setDefaultTimeout(75000)
  const report = { attempts: [], release: [] },
    save = () => writeFileSync(join(output, 'orders.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  const settle = () =>
    page.waitForFunction(() => {
      const s = globalThis.testScene
      return !s.cameraMotion.active && !s.viewTransition && !s.resultCamera.active
    })
  async function issue(point, target, label) {
    await page.evaluate(observeRelease)
    if (target) await shiftClickMeleeTarget(page, point)
    else await page.mouse.click(point.x, point.y)
    const result = await page.evaluate(() => globalThis.orderSample)
    report.release.push({ point, result })
    save()
    assert.equal(result.orderTurn, result.turn)
    assert.equal(result.pointer, target)
    assert.ok(result.acknowledged)
    assert.deepEqual(result.cues.slice(-2), [0x6a, 0x19])
    assert.equal(result.marker.length, target ? 0 : 1)
    if (target) assert.equal(result.target, target)
    const expected = target ? 'Your followers march to battle.' : 'Your followers are on the move.'
    assert.equal(result.message, expected)
    assert.ok(result.serial > 0)
    assert.equal(result.until, result.time + 9)
    await page.waitForFunction(
      t => document.querySelector('[data-order-announcement]')?.textContent === t,
      expected
    )
    assert.equal(await page.locator('.world-message').count(), 0)
    const region = page.locator('[data-order-announcement]')
    assert.equal(await region.getAttribute('role'), 'status')
    assert.equal(await region.getAttribute('aria-atomic'), 'true')
    assert.equal(await region.evaluate(el => getComputedStyle(el).pointerEvents), 'none')
    const bounds = await region.boundingBox()
    assert.equal(bounds.width, 1)
    assert.equal(bounds.height, 1)
    await page.screenshot({ path: join(output, `${label}.png`) })
    const after = await page.evaluate(() => {
      const w = globalThis.testScene.world
      return {
        turn: w.turn,
        notice: document.querySelector('.world-message')?.textContent,
        announcement: document.querySelector('[data-order-announcement]')?.textContent,
        remaining: w.messageUntil - w.time,
      }
    })
    report.release.at(-1).after = after
    save()
    assert.ok(after.remaining > 0)
    assert.equal(after.notice, undefined)
    assert.equal(after.announcement, expected)
  }
  await openMission(2, { settleMessages: true })
  if (await button('Pause game').isVisible()) await button('Pause game').click()
  const shaman = button('Select shaman')
  await shaman.click({ button: 'right' })
  await settle()
  await page.keyboard.press('-')
  await settle()
  await page.keyboard.press('Escape')
  await shaman.click()
  await button('Resume game').click()
  const ground = await page.evaluate(groundHit)
  await issue(ground, 0, 'move')
  assert.equal(report.release[0].result.target, null)
  await page.waitForFunction(({ actor, x, z }) => {
    const u = globalThis.testScene.world.units.find(candidate => candidate.id === actor)
    return u && Math.hypot(u.x - x, u.z - z) > 1
  }, report.release[0].result)
  await button('Pause game').click()
  const q = meleeCameraInput(await page.evaluate(readCorpseMinimap, null))
  await page.mouse.click(q.x, q.y)
  await settle()
  await page.keyboard.press('Escape')
  await shaman.click()
  await button('Resume game').click()
  const bounds = await page.evaluate(() => {
    const s = globalThis.testScene,
      r = s.renderer.domElement.getBoundingClientRect(),
      b = s.picking.personBounds(20, r)
    return b && { x: r.left + b.x, y: r.top + b.y, width: b.width, height: b.height }
  })
  const point = await meleeTargetPoint(page, bounds, report.attempts, save, 20)
  await issue(point, 20, 'attack')
  assert.ok(report.release[1].result.serial > report.release[0].result.serial)
  await button('Pause game').click()
  report.saved = await page.evaluate(orderState)
  save()
  assert.equal(report.saved.target, 20)
  assert.ok(report.saved.paused && report.saved.until > report.saved.time)
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  await button('Game settings').click()
  assert.equal(await page.locator('[data-order-announcement]').textContent(), '')
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await menu.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  await button('Back').click()
  await button('Load Game').click()
  await page.evaluate(() => {
    const store = globalThis.testStore,
      before = store.getWorld()
    const off = store.subscribe(() => {
      const w = store.getWorld()
      if (w === before) return
      globalThis.orderLoaded = {
        turn: w.turn,
        paused: w.paused,
        until: w.messageUntil,
        time: w.time,
        message: w.message,
        serial: w.orderAnnouncementSerial,
        target: w.units.find(u => u.id === 54).target,
      }
      off()
    })
  })
  await button('Load checkpoint').click()
  await menu.waitFor({ state: 'hidden' })
  await page.waitForFunction(
    () =>
      globalThis.testSceneRef.current &&
      globalThis.testSceneRef.current.world !== globalThis.testScene.world
  )
  await bindGame(page)
  report.loaded = await page.evaluate(() => globalThis.orderLoaded)
  save()
  assert.deepEqual(report.loaded, report.saved)
  await page.waitForFunction(t => globalThis.testScene.world.turn > t + 4, report.loaded.turn)
  report.resumed = await page.evaluate(orderState)
  save()
  assert.equal(report.resumed.paused, false)
  assert.equal(report.resumed.target, 20)
  assert.ok(report.resumed.until > report.resumed.time)
  assert.equal(report.resumed.serial, report.loaded.serial)
  assert.equal(await page.locator('[data-order-announcement]').textContent(), report.loaded.message)
  assert.equal(await page.locator('.world-message').count(), 0)
  await page.screenshot({ path: join(output, 'loaded.png') })
  await page.waitForFunction(() => {
    const w = globalThis.testScene.world
    return w.time >= w.messageUntil
  })
  await page.waitForFunction(
    () => document.querySelector('[data-order-announcement]')?.textContent === ''
  )
  assert.equal(await page.locator('.world-message').count(), 0)
  return report
}
