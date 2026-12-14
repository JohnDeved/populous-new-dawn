import { bindGame } from '../browser-game.mjs'
import assert from 'node:assert/strict'
import {
  meleeCameraInput,
  meleeTargetPoint,
  shiftClickMeleeTarget,
  readMeleeRouteState,
} from '../tutorial-browser/melee-attack.mjs'
import { readCorpseMinimap } from '../tutorial-browser/follower-corpse.mjs'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const text =
  'The Shaman has been killed but, provided you have some Followers left, she will be reincarnated on the Reincarnation Site.'

// Stock Mission 2. Read positions and the hit test, then play through DOM input only.
export default async function shamanNotice({ page, openMission, output, clickOk = false }) {
  page.setDefaultTimeout(75000)
  const report = { attempts: [], samples: [] },
    save = () => writeFileSync(join(output, 'journey.json'), JSON.stringify(report, null, 2))
  const button = name => page.getByRole('button', { name, exact: true })
  const settle = () =>
    page.waitForFunction(() => {
      const s = globalThis.testScene
      return !s.cameraMotion.active && !s.viewTransition && !s.resultCamera.active
    })
  const sample = async () => {
    const r = await page.evaluate(() => {
      const w = globalThis.testScene.world,
        u = w.units.find(unit => unit.kind === 'shaman' && unit.team === 'blue' && !unit.ghost)
      return {
        turn: w.turn,
        status: w.status,
        paused: w.paused,
        mask: w.inputMask,
        hp: u?.hp,
        actor: u?.id,
        fight: !!u?.fight,
        target: u?.target,
        selected: w.selected,
        respawn: w.respawn,
        notice: document.querySelector('.world-message')?.textContent,
        message: w.message,
        history: w.messages.tutorialHistory,
        slots: w.messages.slots.filter(Boolean).map(m => [m.stringId, m.flags]),
        modal: globalThis.testScene.messageModal,
        gameFlags: w.manaWorld.gameFlags,
        landFlags: w.land.landFlags,
        manaFlags: w.manaWorld.manaFlags,
        tribeFlags: w.castingTribes[0].flags,
      }
    })
    report.samples.push(r)
    save()
    return r
  }
  await openMission(2, { settleMessages: true })
  if (await button('Pause game').isVisible()) await button('Pause game').click()
  const shaman = button('Select shaman')
  await shaman.click({ button: 'right' })
  await settle()
  await page.keyboard.press('-')
  await settle()
  const geometry = await page.evaluate(readCorpseMinimap, null)
  const q = meleeCameraInput(geometry)
  await page.mouse.click(q.x, q.y)
  await settle()
  await page.keyboard.press('Escape')
  await shaman.click()
  const first = await sample()
  await button('Resume game').click()
  const targetId = 20
  report.route = await page.evaluate(readMeleeRouteState, { targetId, actorId: first.actor })
  save()
  const bounds = await page.evaluate(id => {
    const s = globalThis.testScene,
      r = s.renderer.domElement.getBoundingClientRect(),
      b = s.picking.personBounds(id, r)
    return b && { x: r.left + b.x, y: r.top + b.y, width: b.width, height: b.height }
  }, targetId)
  const point = await meleeTargetPoint(page, bounds, report.attempts, save, targetId)
  await shiftClickMeleeTarget(page, point)
  await page.screenshot({ path: join(output, 'attack.png') })
  for (let n = 0; n < 150; n++) {
    const r = await sample()
    if (
      r.respawn > 0 ||
      r.status !== 'playing' ||
      r.modal ||
      !r.actor ||
      r.turn > first.turn + 1600
    )
      break
    await page.waitForFunction(t => {
      const s = globalThis.testScene,
        w = s.world
      return w.turn >= t + 9 || w.respawn > 0 || w.status !== 'playing' || s.messageModal
    }, r.turn)
  }

  const death = report.samples.at(-1)
  assert.ok(death.respawn > 0)
  assert.equal(death.actor, undefined)
  assert.equal(death.history & 0x1000, 0x1000)
  assert.notEqual(death.message, 'Your shaman will reincarnate.')
  assert.deepEqual(
    death.slots.map(([id]) => id),
    [641, 593]
  )
  const panel = page.locator('details[open] [data-native-campaign-panel]')
  await panel.waitFor({ state: 'visible' })
  await panel
    .locator('[data-campaign-text] [data-popup-glyph]')
    .first()
    .waitFor({ state: 'visible' })
  assert.equal(await panel.locator('[data-campaign-text]').getAttribute('aria-label'), text)
  assert.equal(await panel.locator('button').count(), 1)
  const shown = await sample()
  assert.ok(shown.paused && shown.modal)
  await page.screenshot({ path: join(output, 'reincarnation.png') })
  assert.equal(await panel.getAttribute('data-art-failed'), null)
  assert.equal((await sample()).turn, shown.turn)
  assert.equal(await page.locator('.world-message').count(), 0)
  if (clickOk) await panel.getByRole('button', { name: 'Dismiss campaign message' }).click()
  else await page.keyboard.press('Enter')
  await panel.waitFor({ state: 'hidden' })
  await page.waitForFunction(t => globalThis.testScene.world.turn > t + 2, shown.turn)
  const closed = await sample()
  assert.equal(closed.modal, false)
  assert.equal(closed.paused, false)
  assert.deepEqual(
    closed.slots.map(([id]) => id),
    [641]
  )
  assert.equal(closed.history & 0x1000, 0x1000)
  await page.screenshot({ path: join(output, 'after-close.png') })
  await button('Pause game').click()
  const saved = await sample()
  assert.ok(saved.paused && saved.respawn > 0)
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  await button('Game settings').click()
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await menu.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  await button('Back').click()
  await button('Load Game').click()
  // Load publishes the saved world synchronously, then resumes it before the canvas is ready.
  await page.evaluate(() => {
    const store = globalThis.testStore,
      before = store.getWorld()
    const off = store.subscribe(() => {
      const w = store.getWorld()
      if (w === before) return
      globalThis.pndNoticeRestored = {
        turn: w.turn,
        paused: w.paused,
        respawn: w.respawn,
        slots: w.messages.slots.filter(Boolean).map(m => [m.stringId, m.flags]),
        history: w.messages.tutorialHistory,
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
  const loaded = await page.evaluate(() => globalThis.pndNoticeRestored)
  assert.equal(loaded.turn, saved.turn)
  assert.equal(loaded.respawn, saved.respawn)
  assert.equal(loaded.history, saved.history)
  assert.deepEqual(loaded.slots, saved.slots)
  assert.ok(loaded.paused)
  await page.waitForFunction(t => globalThis.testScene.world.turn > t + 15, loaded.turn)
  const resumed = await sample()
  assert.ok(resumed.respawn < loaded.respawn && !resumed.modal)
  assert.equal(resumed.history, loaded.history)
  assert.deepEqual(
    resumed.slots.map(([id]) => id),
    [641]
  )
  await page.screenshot({ path: join(output, 'loaded.png') })
  await page.waitForFunction(
    () => {
      const scene = globalThis.testScene
      return !scene.world.respawn || scene.messageModal || scene.world.status !== 'playing'
    },
    undefined,
    { timeout: 180000 }
  )
  const returned = await sample()
  assert.equal(returned.status, 'playing')
  assert.equal(returned.modal, false)
  assert.equal(returned.respawn, 0)
  assert.ok(returned.actor && returned.actor !== first.actor && returned.hp > 0)
  assert.equal(returned.history & 0x1000, 0x1000)
  assert.ok(!returned.slots.some(([id]) => id === 593))
  await shaman.click({ button: 'right' })
  await settle()
  await page.screenshot({ path: join(output, 'returned.png') })
  return { clickOk, first, death, shown, closed, saved, loaded, resumed, returned }
}
