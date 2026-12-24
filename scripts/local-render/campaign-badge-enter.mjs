import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

// The summary's default activation runs after keydown. Observe the same key
// before and after the page listener, while the details element is still closed.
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
    if (e.key !== 'Enter') return
    current = e
    events.push({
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
  window.badgeKeys = {
    read,
    events,
    close() {
      window.removeEventListener('keydown', capture, true)
      window.removeEventListener('keydown', bubble)
    },
  }
}

const ground = { stage: null, active: false, preset: 0, draw: 0 }

function checkBadge(state, open) {
  assert.ok(state.same && state.summaryFocus)
  assert.equal(state.mask, 0)
  assert.deepEqual(state.slots, [[1187, 0]])
  assert.equal(state.open, open)
  assert.equal(state.modal, open)
  assert.equal(state.paused, open)
  assert.deepEqual(state.camera, ground)
  assert.equal(state.mode, 'blast')
}

function checkRoute(item) {
  assert.equal(item.events.length, 2)
  for (const [index, event] of item.events.entries()) {
    assert.ok(event.trusted && event.onSummary && !event.repeat && !event.modified)
    assert.equal(event.code, item.key)
    assert.equal(event.prevented, false)
    assert.equal(event.before.turn, event.after.turn)
    checkBadge(event.before, index === 1)
    checkBadge(event.after, index === 1)
  }
  checkBadge(item.before, false)
  checkBadge(item.opened, true)
  checkBadge(item.closed, false)
  checkBadge(item.settled, false)
  for (const state of [item.overview, item.returned]) {
    assert.ok(state.same && !state.modal && !state.open && !state.paused)
    assert.equal(state.focus, 'CANVAS')
    assert.equal(state.mode, null)
  }
  assert.deepEqual(item.overview.camera, { stage: null, active: true, preset: 4, draw: 2 })
  assert.deepEqual(item.returned.camera, ground)
}

export default async function campaignBadgeEnter({ page, openMission, output, receipt }) {
  const report = []
  const save = () => writeFileSync(join(output, 'keys.json'), JSON.stringify(report, null, 2))
  const read = () => page.evaluate(() => window.badgeKeys.read())
  const settle = () =>
    page.waitForFunction(() => {
      const s = window.testScene
      return !s.messageModal && !s.overviewStage && !s.viewTransition && !s.globeMorph.active
    })
  for (const key of ['Enter', 'NumpadEnter']) {
    if (report.length) await page.reload({ waitUntil: 'domcontentloaded' })
    const item = { key, intro: await openMission(6, { settleMessages: true }) }
    report.push(item)
    const capture = name =>
      page.screenshot({
        path: join(output, key + '-' + name + '.png'),
        clip: { x: 200, y: 716, width: 454, height: 284 },
      })
    const resume = page.getByRole('button', { name: 'Resume game', exact: true })
    if (await resume.isVisible()) await resume.click()
    // Keep a real spell selected. Entering World View would also clear it.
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
    await page.evaluate(observeKeys)
    try {
      item.before = await read()
      assert.ok(item.before.summaryFocus)
      await capture('before')
      await page.keyboard.press(key)
      await page.waitForFunction(() => window.testScene.messageModal)
      await page
        .locator(
          '.campaign-messages details[open] [data-native-campaign-panel] p [data-popup-glyph]'
        )
        .first()
        .waitFor()
      item.opened = await read()
      await page.keyboard.press(key)
      await page.waitForFunction(() => !window.testScene.messageModal)
      item.closed = await read()
      await settle()
      item.settled = await read()
      await capture('after')
    } finally {
      item.events = await page.evaluate(() => {
        window.badgeKeys.close()
        return window.badgeKeys.events
      })
      save()
    }
    // With battlefield focus the same key must still enter World View.
    const canvas = page.locator('.world-viewport canvas.battlefield')
    await canvas.focus()
    await page.keyboard.press(key)
    await settle()
    item.overview = await read()
    await capture('battlefield-enter')
    await canvas.focus()
    await page.keyboard.press('Control+Enter')
    item.returned = await read()
    save()
  }
  assert.deepEqual(receipt.errors, [])
  report.forEach(checkRoute)
  return report
}
