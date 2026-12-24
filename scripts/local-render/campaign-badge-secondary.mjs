// Run with the local render harness in a fresh, disposable browser context.
// Only M2 uses the existing stepped campaign route. All badge and spell inputs
// are trusted browser gestures, with no writes to the store or message slots.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bindGame, clearSelectionWithEscape } from '../browser-game.mjs'
import { waitForCheckpointReadback } from '../checkpoint-readback.mjs'
import { earnTornadoNotice } from '../mission2-tornado-route.mjs'
import { checkpointObservation, readCommittedCheckpoint } from './checkpoint-observer.mjs'

function observe() {
  const s = window.testScene,
    w = s.world
  const read = () => ({
    same: window.testStore.getWorld() === w && window.testSceneRef.current === s,
    turn: w.turn,
    slots: w.messages.slots.flatMap((m, slot) =>
      m
        ? [
            {
              slot,
              id: m.stringId,
              serial: m.serial,
              nativeId: m.nativeId,
              removable: !!(m.flags & 1),
            },
          ]
        : []
    ),
    visible: Array.from(document.querySelectorAll('.campaign-messages details')).map(d => ({
      serial: Number(d.dataset.messageSerial),
      open: d.open,
    })),
    controls: {
      selected: [...w.selected],
      target: { ...s.cameraMotion.target },
      mode: w.mode,
      paused: w.paused,
      modal: s.messageModal,
      gesture: !!s.pointerGesture,
      orderCursor: w.orderCursor,
      lastOrderTurn: w.lastOrderTurn,
      lastOrderCell: w.lastOrderCell,
      disabled: w.manaWorld.spells[0].disabled,
    },
  })
  const events = []
  const monitor = e => {
    const d = e.target.closest('summary')?.closest('details[data-message-serial]')
    events.push({
      e,
      target: {
        serial: d ? Number(d.dataset.messageSerial) : null,
        spell: e.target.closest('[data-spell-id]')?.dataset.spellId,
        canvas: e.target === s.renderer.domElement,
      },
      at: read(),
    })
  }
  const names = ['pointerdown', 'contextmenu', 'pointerup']
  for (const name of names) window.addEventListener(name, monitor, true)
  window.badgeMonitor = {
    read,
    drain: () =>
      events.splice(0).map(({ e, target, at }) => ({
        type: e.type,
        button: e.button,
        shift: e.shiftKey,
        trusted: e.isTrusted,
        prevented: e.defaultPrevented,
        x: e.clientX,
        y: e.clientY,
        ...target,
        at,
      })),
    close: () => {
      for (const name of names) window.removeEventListener(name, monitor, true)
    },
  }
}

async function checkpoint(page, report, save) {
  const menu = page.getByRole('dialog', { name: 'Game menu', exact: true })
  const choose = name => menu.getByRole('button', { name, exact: true }).click()
  const open = () => page.getByRole('button', { name: 'Game settings', exact: true }).click()
  await open()
  await choose('Save Game')
  const { turn, owners } = await page.evaluate(() => {
    const w = window.testStore.getWorld()
    return { turn: w.turn, owners: w.secondaryEffects.reservations }
  })
  await choose('Save checkpoint')
  assert.ok(
    await waitForCheckpointReadback(async () => {
      report.saved = await readCommittedCheckpoint(page)
      return report.saved?.level === 2 && report.saved.turn === turn
    })
  )
  save()
  await choose('Back')
  await choose('Continue Game')
  await clearSelectionWithEscape(page)
  await open()
  await choose('Load Game')
  await page.evaluate(version => {
    const store = window.testStore,
      previous = store.getWorld()
    const off = store.subscribe(() => {
      const world = store.getWorld()
      if (world === previous) return
      off()
      window.badgeLoad = { version, world: structuredClone(world) }
    })
  }, report.saved.version)
  await choose('Load checkpoint')
  await bindGame(page)
  await page.waitForFunction(
    () => !!window.badgeLoad && window.testStore.getWorld().turn > window.badgeLoad.world.turn
  )
  report.loaded = await page.evaluate(checkpointObservation, { observationName: 'badgeLoad' })
  save()
  // restoreSecondaryEffects clears temporary HUD reservations. Reattach
  // only the observed owners on a clone to compare the full original digest.
  const cleared = await page.evaluate(owners => {
    const row = structuredClone(window.badgeLoad)
    const cleared = row.world.secondaryEffects.reservations
    row.world.secondaryEffects.reservations = owners
    window.badgeRoundTrip = row
    return cleared
  }, owners)
  report.reservations = { owners, cleared }
  report.roundTrip = await page.evaluate(checkpointObservation, {
    observationName: 'badgeRoundTrip',
  })
  save()
  assert.ok(owners.every(v => /^(?:(?:object|building)-panel:-?\d+|placement-preview)$/.test(v)))
  assert.deepEqual(cleared, [])
  assert.deepEqual(report.roundTrip, report.saved)
  assert.deepEqual(await readCommittedCheckpoint(page), report.saved)
}

async function scenario({ page, openMission, output }, level) {
  const report = { level }
  const save = () =>
    writeFileSync(join(output, 'm' + level + '.json'), JSON.stringify(report, null, 2))
  const read = () => page.evaluate(() => window.badgeMonitor.read())
  const drain = () => page.evaluate(() => window.badgeMonitor.drain())
  const tab = serial =>
    page.locator('.campaign-messages details[data-message-serial="' + serial + '"] summary')
  const card = page.locator('.spell-card[data-spell-id="lightning"]')
  const ready = async id =>
    page.waitForFunction(id => {
      const s = window.testScene,
        n = s.world.messages.slots.find(m => m?.stringId === id)
      return !s.messageModal && n && n.flags & 0x40000 && !(n.flags & 0x20002)
    }, id)
  const capture = async (name, clip) =>
    page.screenshot({ path: join(output, 'm' + level + '-' + name + '.png'), clip })
  const press = async (name, target, shift) => {
    await target.hover()
    await drain()
    if (shift) await page.keyboard.down('Shift')
    const before = await read()
    await page.mouse.down({ button: 'right' })
    const held = await read()
    await page.mouse.up({ button: 'right' })
    if (shift) await page.keyboard.up('Shift')
    await page.evaluate(
      () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    )
    const after = await read(),
      events = await drain()
    report[name] = { before, held, after, events }
    save()
    assert.deepEqual(
      events.map(e => e.type),
      ['pointerdown', 'contextmenu', 'pointerup']
    )
    assert.ok(events.every(e => e.trusted && e.shift === shift && e.button === 2 && e.at.same))
    assert.ok(before.same && held.same && after.same)
    return report[name]
  }
  const checkBadge = (result, serial, remove) => {
    const { events, before, held, after } = result
    assert.equal(events[0].serial, serial)
    assert.deepEqual(events[0].at.controls, before.controls)
    assert.equal(
      events[0].at.slots.some(v => v.serial === serial),
      true
    )
    assert.equal(before.controls.gesture, false)
    const keep = item => !remove || item.serial !== serial
    assert.ok(before.slots.some(v => v.serial === serial))
    for (const state of [held, after]) {
      assert.deepEqual(
        state.slots,
        before.slots.filter(keep),
        'slot change while button held or after release'
      )
      assert.deepEqual(state.visible, before.visible.filter(keep))
      assert.deepEqual(state.controls, before.controls)
    }
  }

  report.introduction = await openMission(level, { settleMessages: true })
  const resume = page.getByRole('button', { name: 'Resume game', exact: true })
  if (await resume.isVisible()) await resume.click()
  await page.evaluate(observe)
  if (level === 2) {
    report.earned = await page.evaluate(earnTornadoNotice)
    assert.equal(report.earned.instruction.flags, 0x2d1)
    assert.equal(report.earned.guidance.flags, 0x36f1)
  } else {
    assert.equal(await card.getAttribute('aria-label'), 'Lightning, 0 shots')
    const pause = await press('pauseMana', card, true)
    assert.equal(pause.events[0].spell, 'lightning')
    assert.deepEqual([pause.before.controls.disabled, pause.after.controls.disabled], [0, 22])
    await page.locator('.campaign-messages details[open] summary').click()
  }
  await ready(level === 2 ? 642 : 1187)
  const initial = await read()
  const notice = initial.slots.find(m => m.id === (level === 2 ? 642 : 1187))
  const { serial } = notice
  assert.equal(notice.removable, level === 2)
  if (level === 6) assert.equal(notice.nativeId, -255)
  else
    assert.deepEqual(
      initial.slots.map(v => v.id),
      [641, 644, 642]
    )
  const target = tab(serial)
  await target.waitFor({ state: 'visible' })
  const rect = await target.boundingBox()
  const clip = {
    x: Math.floor(rect.x) - 32,
    y: Math.floor(page.viewportSize().height) - 226,
    width: 250,
    height: 226,
  }
  assert.ok(initial.visible.every(v => !v.open))
  const plain = await press('plain', target, false)
  checkBadge(plain, serial, false)
  assert.equal(plain.events[0].prevented, false)
  await capture('before', clip)
  const modified = await press('modified', target, true)
  assert.deepEqual(modified.before.slots, plain.after.slots)
  assert.deepEqual(modified.before.visible, plain.after.visible)
  assert.deepEqual(modified.before.controls, plain.after.controls)
  await capture('after', clip)
  if (level === 6) {
    checkBadge(modified, serial, false)
    // The protected summary still accepts ordinary keyboard activation.
    await target.focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => window.testScene.messageModal)
    report.keyboardOpen = await read()
    assert.ok(report.keyboardOpen.visible.some(v => v.serial === serial && v.open))
    await page.keyboard.press('Enter')
    await ready(1187)
    report.keyboardClosed = await read()
    save()
    assert.deepEqual(report.keyboardClosed.slots, initial.slots)
    assert.deepEqual(report.keyboardClosed.visible, initial.visible)
    assert.deepEqual(report.keyboardClosed.controls, modified.after.controls)
    const restored = await press('resumeMana', card, false)
    assert.equal(restored.events[0].spell, 'lightning')
    assert.deepEqual(
      [restored.before.controls.disabled, restored.after.controls.disabled],
      [22, 18]
    )
    assert.equal(
      restored.after.slots.some(m => m.id === 1187),
      false
    )
    await tab(serial).waitFor({ state: 'detached' })
    await capture('resumed', clip)
  } else {
    await page.evaluate(() => window.badgeMonitor.close())
    await checkpoint(page, report, save)
    await page.evaluate(observe)
    report.resumed = await read()
    save()
    assert.deepEqual(report.resumed.slots, modified.after.slots)
    const guidance = initial.slots.find(v => v.id === 644)
    await tab(guidance.serial).click()
    await page.waitForFunction(() => window.testScene.messageModal)
    const modal = await press('modal', tab(guidance.serial), true)
    checkBadge(modal, guidance.serial, false)
    assert.equal(modal.after.controls.modal, true)
    assert.equal(modal.after.controls.target.x, 0xcd00)
    assert.equal(modal.after.controls.target.y, 0x6100)
    await page.getByRole('button', { name: 'Dismiss campaign message', exact: true }).click()
    await tab(guidance.serial).waitFor({ state: 'detached' })
    await page.waitForFunction(() => !window.testScene.messageModal)
    report.dismissed = await read()
    save()
    checkBadge(modified, serial, true)
    assert.equal(modal.events[0].prevented, true)
    assert.ok(modified.events.slice(1).every(e => e.canvas))
    assert.deepEqual(
      report.dismissed.slots.map(v => v.id),
      [641]
    )
  }
  assert.equal(modified.events[0].prevented, true)
  assert.equal(modified.events[1].prevented, true)
  await page.evaluate(() => window.badgeMonitor.close())
  return report
}

export default async function campaignBadges(args) {
  const removable = await scenario(args, 2)
  await args.page.reload({ waitUntil: 'domcontentloaded' })
  const protectedReminder = await scenario(args, 6)
  assert.deepEqual(await readCommittedCheckpoint(args.page), removable.saved)
  assert.deepEqual(args.receipt.errors, [])
  return { removable, protectedReminder }
}
