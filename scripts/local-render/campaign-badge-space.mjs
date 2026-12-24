import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Measure browser disclosure behavior on Space down and up, with actual page handlers.
function observeKeys() {
  const scene = window.testSceneRef.current,
    world = scene.world
  const summary = document.querySelector('.campaign-messages summary')
  const events = []
  const read = () => ({
    same:
      scene === window.testSceneRef.current &&
      scene.world === world &&
      window.testStore.getWorld() === world,
    turn: world.turn,
    mode: world.mode,
    direction: world.buildingDirections.hut,
    mask: world.inputMask,
    camera: {
      stage: scene.overviewStage,
      active: scene.overviewActive,
      preset: scene.viewPreset,
      draw: world.drawMode,
    },
    focus: document.activeElement?.tagName,
    summaryFocus: summary === document.activeElement,
    modal: scene.messageModal,
    open: summary.parentElement.open,
    paused: world.paused,
    slots: world.messages.slots.filter(Boolean).map(m => [m.stringId, m.serial]),
  })
  let current
  function capture(e) {
    if (e.code !== 'Space') return
    current = e
    events.push({
      type: e.type,
      code: e.code,
      repeat: e.repeat,
      modified: e.shiftKey || e.ctrlKey || e.altKey || e.metaKey,
      trusted: e.isTrusted,
      onSummary: e.target === summary,
      before: read(),
    })
  }
  function bubble(e) {
    if (e !== current) return
    current = null
    Object.assign(events.at(-1), { prevented: e.defaultPrevented, after: read() })
  }
  window.addEventListener('keydown', capture, true)
  window.addEventListener('keydown', bubble)
  window.addEventListener('keyup', capture, true)
  window.addEventListener('keyup', bubble)
  window.badgeKeys = {
    read,
    events,
    close() {
      window.removeEventListener('keydown', capture, true)
      window.removeEventListener('keydown', bubble)
      window.removeEventListener('keyup', capture, true)
      window.removeEventListener('keyup', bubble)
    },
  }
}

function checkRoute(r) {
  const check = (s, open, paused = open, direction = 0, focus = 'SUMMARY') => {
    assert.ok(s.same)
    assert.equal(s.focus, focus)
    assert.equal(s.summaryFocus, focus === 'SUMMARY')
    assert.equal(s.mode, r.mode)
    assert.equal(s.direction, direction)
    assert.equal(s.open, open)
    assert.equal(s.paused, paused)
    assert.equal(s.modal, open)
    assert.equal(s.mask, 0)
    assert.deepEqual(s.slots, [[1187, 0]])
    assert.deepEqual(s.camera, { stage: null, active: false, preset: 0, draw: 0 })
  }
  check(r.before, false)
  assert.deepEqual(
    r.events.map(e => e.type),
    ['keydown', 'keyup', 'keydown', 'keyup']
  )
  for (const [i, e] of r.events.entries()) {
    assert.ok(e.trusted && e.onSummary && !e.repeat && !e.modified)
    assert.equal(e.prevented, false)
    assert.deepEqual(e.before, e.after)
    check(e.before, i >= 2)
  }
  check(r.down, false)
  check(r.opened, true)
  check(r.closing, true)
  check(r.closed, false)
  if (r.mode === 'hut') {
    check(r.battlefield, false, false, 1, 'CANVAS')
    check(r.modified, false, false, 1, 'CANVAS')
  } else {
    check(r.battlefield, false, true, 0, 'CANVAS')
    check(r.resumed, false, false, 0, 'CANVAS')
  }
}

export default async function campaignBadgeSpace({ page, openMission, output, receipt }) {
  const report = []
  const save = () => writeFileSync(join(output, 'keys.json'), JSON.stringify(report, null, 2))
  const read = () => page.evaluate(() => window.badgeKeys.read())
  const settle = () =>
    page.waitForFunction(() => {
      const s = window.testScene
      return !s.messageModal && !s.overviewStage && !s.viewTransition && !s.globeMorph.active
    })
  for (const mode of ['blast', 'hut']) {
    if (report.length) await page.reload({ waitUntil: 'domcontentloaded' })
    const item = { mode, intro: await openMission(6, { settleMessages: true }) }
    report.push(item)
    const capture = name =>
      page.screenshot({
        path: join(output, mode + '-' + name + '.png'),
      })
    const resume = page.getByRole('button', { name: 'Resume game', exact: true })
    if (await resume.isVisible()) await resume.click()
    // Use a real action so a lost selection cannot pass unnoticed.
    const spell = page.locator('.spell-card[data-spell-id="blast"]')
    await spell.click()
    assert.equal(await spell.getAttribute('aria-pressed'), 'true')
    const card = page.locator('.spell-card[data-spell-id="lightning"]')
    assert.equal(await card.getAttribute('aria-label'), 'Lightning, 0 shots')
    await card.click({ button: 'right', modifiers: ['Shift'] })
    await page.waitForFunction(
      () =>
        window.testScene.messageModal &&
        window.testScene.world.messages.slots.some(v => v?.stringId === 1187)
    )
    const badge = page.locator('.campaign-messages details summary')
    await badge.click()
    await settle()
    assert.equal(await badge.count(), 1)
    if (mode === 'hut') {
      await page.getByRole('button', { name: 'buildings B', exact: true }).click()
      await page.locator('.building-card[aria-label^="Hut,"]').click()
      await badge.focus()
    }
    const press = async () => {
      await page.keyboard.down('Space')
      const pressed = await read()
      await page.keyboard.up('Space')
      // The keyup default activates the summary, then the toggle event
      // updates the modal. Also finish recording both controls on old builds.
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      )
      return pressed
    }
    await page.evaluate(observeKeys)
    try {
      item.before = await read()
      assert.ok(item.before.summaryFocus)
      item.down = await press()
      item.opened = await read()
      if (item.opened.open)
        await page
          .locator(
            '.campaign-messages details[open] [data-native-campaign-panel] p [data-popup-glyph]'
          )
          .first()
          .waitFor()
      await capture('open')
      item.closing = await press()
      item.closed = await read()
      await capture('closed')
    } finally {
      item.events = await page.evaluate(() => {
        window.badgeKeys.close()
        return window.badgeKeys.events
      })
      save()
    }
    const canvas = page.locator('.world-viewport canvas.battlefield')
    await canvas.focus()
    await page.keyboard.press('Space')
    item.battlefield = await read()
    await canvas.focus()
    if (mode === 'hut') {
      await page.keyboard.press('Shift+Space')
      item.modified = await read()
    } else {
      await page.keyboard.press('Space')
      item.resumed = await read()
    }
    save()
  }
  assert.deepEqual(receipt.errors, [])
  report.forEach(checkRoute)
  return report
}
