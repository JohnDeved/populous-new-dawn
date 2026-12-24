import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CHECKPOINT_VERSION } from '../../app/checkpoint-format.ts'

// Observe before entry. The shared harness waits for the skippable flyby,
// permits one public Skip and verifies actual input unlock before handoff.
export async function enterHutMission({ page, root, openMission, remaining, action, mission = 1 }) {
  const { showAllMissions, waitForShamanReadiness } = await import(
    pathToFileURL(resolve(root, 'scripts/browser-game.mjs')).href)
  await action('All missions', () => showAllMissions(page))
  let introduction
  await action(`Mission ${mission}`, async () => { introduction = await openMission(mission) })
  const readiness = await waitForShamanReadiness(page, { timeout: remaining() })
  remaining()
  return { ...readiness, introduction }
}

const pauseMenu = page => page.locator('dialog[data-original-pause-menu][open]')
const control = (parent, name) => parent.getByRole('button', { name, exact: true })

export async function openHutMenu({ page, remaining, action, pause = false }) {
  // Save persists the pause state from before the menu opened. Pause through
  // the public control so the published clone and committed save agree.
  if (pause) {
    await action('Pause game', () => control(page, 'Pause game').click({ timeout: remaining() }))
    await page.waitForFunction(() => window.testStore.getWorld().paused, null, { timeout: remaining() })
  }
  await action('Game settings', () => control(page, 'Game settings').click({ timeout: remaining() }))
  const menu = pauseMenu(page)
  await menu.waitFor({ state: 'visible', timeout: remaining() })
  assert.equal(await menu.getAttribute('data-panel'), 'root')
}

async function rootPanel({ page, remaining, action }) {
  const menu = pauseMenu(page)
  const panel = await menu.getAttribute('data-panel', { timeout: remaining() })
  assert.ok(['root', 'save', 'load'].includes(panel), `Unexpected pause panel ${panel}`)
  if (panel !== 'root')
    await action('Back', () => control(menu, 'Back').click({ timeout: remaining() }))
  await control(menu, 'Continue Game').waitFor({ state: 'visible', timeout: remaining() })
  return menu
}

export async function hutCheckpointControl({ page, remaining, action, kind }) {
  assert.ok(['save', 'load'].includes(kind))
  const menu = await rootPanel({ page, remaining, action })
  const label = kind === 'save' ? 'Save Game' : 'Load Game'
  await action(label, () => control(menu, label).click({ timeout: remaining() }))
  const button = control(menu, kind === 'save' ? 'Save checkpoint' : 'Load checkpoint')
  await button.waitFor({ state: 'visible', timeout: remaining() })
  assert.equal(await menu.getAttribute('data-panel'), kind)
  assert.equal(await button.isEnabled(), true)
  return button
}

export async function closeHutMenu({ page, remaining, action }) {
  const menu = await rootPanel({ page, remaining, action })
  await action('Continue Game', () => control(menu, 'Continue Game').click({ timeout: remaining() }))
  await menu.waitFor({ state: 'hidden', timeout: remaining() })
  if (await page.evaluate(() => window.testStore.getWorld().paused))
    await action('Resume game', () => page.getByRole('button', { name: 'Resume game', exact: true }).click({ timeout: remaining() }))
  await page.waitForFunction(() => !window.testStore.getWorld().paused, null, { timeout: remaining() })
}

export function assertHutAdmission(state, mission = 1) {
  assert.equal(state.level, mission); assert.equal(state.status, 'playing')
  assert.equal(state.speed, 1); assert.equal(state.paused, false)
  assert.equal(state.inputMask, 0); assert.equal(state.mode, null)
  assert.deepEqual(state.selected, [])
  for (const name of ['overview', 'overviewStage', 'drag', 'flying', 'camera', 'transition', 'dialog'])
    assert.ok(!state[name], `Ordinary Hut admission: ${name}`)
}

// Reuses the resident witness's trusted-click/subscription boundary. Save is
// captured at the synchronous publication after saveCheckpoint rebuilt its
// derived state and cloned the actual checkpoint, not before that mutation.
// checkpointObservation hashes this typed clone; no live World is exported.
export async function observeHutCheckpoint(page, kind) {
  const encoder = await page.evaluateHandle(async () =>
    (await import('/app/clearance-checkpoint-codec.ts')).encodeCheckpoint)
  try {
    return await page.evaluateHandle(installHutCheckpointBoundary, { kind, encodeCheckpoint: encoder })
  } finally { await encoder.dispose() }
}

export function installHutCheckpointBoundary({ kind, encodeCheckpoint }) {
  if (!['save', 'load'].includes(kind)) throw Error('Unknown checkpoint boundary')
  const store = window.testStore, previous = store.getWorld()
  const observationName = 'hutTooltipCheckpointBoundary'
  if (Object.hasOwn(window, observationName)) throw Error('Checkpoint observation already owned')
  const label = kind === 'save' ? 'Save checkpoint' : 'Load checkpoint'
  const menu = document.querySelector(`dialog[data-original-pause-menu][open][data-panel="${kind}"]`)
  const matches = menu?.querySelectorAll(`button[aria-label="${label}"]`)
  const button = matches?.[0]
  if (matches?.length !== 1 || !button?.isConnected || button.disabled || !previous.paused)
    throw Error('Paused public checkpoint control unavailable')
  let record = null, admitted = false, closed = false, unsubscribe = () => {}
  const errors = [], fail = e => { if (errors.length < 8) errors.push(String(e?.stack ?? e)) }
  window[observationName] = record
  const click = event => {
    try {
      if (admitted || !event.isTrusted || store.getWorld() !== previous ||
        (event.target !== button && !button.contains(event.target))) throw Error('One trusted checkpoint click required')
      admitted = true
    } catch (error) { fail(error) }
  }
  try {
    button.addEventListener('click', click, true)
    unsubscribe = store.subscribe(() => {
      if (closed || record || !admitted || errors.length) return
      const world = store.getWorld()
      if (kind === 'load' && world === previous) return
      try {
        if (window[observationName] !== record || (kind === 'save' && world !== previous))
          throw Error('Checkpoint observation ownership changed')
        record = encodeCheckpoint(world)
        window[observationName] = record
      } catch (error) { fail(error) }
    })
  } catch (error) {
    button.removeEventListener('click', click, true)
    if (window[observationName] === record) delete window[observationName]
    throw error
  }
  const read = () => ({ kind, observationName, admitted, captured: !!record, errors: [...errors], closed,
    reservations: record ? structuredClone(record.world.secondaryEffects?.reservations ?? []) : null })
  return { read, close() {
    if (!closed) {
      closed = true
      try { button.removeEventListener('click', click, true) } catch (error) { fail(error) }
      try { unsubscribe() } catch (error) { fail(error) }
      if (window[observationName] === record) delete window[observationName]
      else fail('Foreign checkpoint observation preserved')
    }
    return read()
  } }
}

export function assertHutCheckpointRestore(saved, loaded) {
  assert.equal(saved?.version, CHECKPOINT_VERSION); assert.equal(loaded?.version, CHECKPOINT_VERSION)
  for (const key of ['level', 'turn', 'time', 'actorsSha256', 'terrainSha256', 'stockSha256'])
    assert.deepEqual(loaded[key], saved[key], `Public Load boundary ${key}`)
  // The full typed digest is retained for review. Existing migration and
  // presentation reservation rebuilding may change the whole-record digest.
}

export function assertHutInspectionLifecycle(status) {
  const events = status.phaseInspections
  const activation = events.findIndex(event => event === 'explicit:created' || event === 'explicit:reused')
  const release = events.indexOf('release')
  assert.ok(activation >= 0 && release > activation, 'Actual explicit acquisition must precede its consumed release')
  assert.ok(!events.some(event => event === 'cancel-stale' || event.startsWith('explicit:rejected')))
  const state = status.epochs.at(-1).state
  assert.equal(state.heldPointer, null, 'Consumed release clears the actual Hut held-pointer owner')
  assert.deepEqual(state.pendingInputs, [], 'Actual explicit input queue is drained before departure')
}

// Existing DOM control only. No focus(), click(), picker, or state mutation.
export function readHutPanelControl(hutId) {
  const scene = window.testSceneRef.current, panel = scene.buildingPanels.get(hutId)
  const button = panel?.querySelector('.dismantle-control')
  if (!panel?.isConnected || panel.hidden || !button?.isConnected || button.hidden || button.disabled)
    throw Error('Visible same-Hut panel control unavailable')
  const rect = button.getBoundingClientRect(), x = Math.round(rect.x + rect.width / 2), y = Math.round(rect.y + rect.height / 2)
  const receiver = document.elementFromPoint(x, y)
  if (!(rect.width > 0 && rect.height > 0) || !(receiver === button || button.contains(receiver)))
    throw Error('Same-Hut panel control does not own its point')
  return { hutId, x, y, label: button.getAttribute('aria-label'), panelLabel: panel.getAttribute('aria-label') }
}

// The page stops further Escape listeners before store.change(cancelInteraction).
// Read the synchronous publication inside that dispatch, never a later frame.
export function installHutSelectionClear({ mission = 1 } = {}) {
  const scene = window.testSceneRef.current, world = scene.world, store = window.testStore
  if (world !== store.getWorld() || world.mode !== null || world.inputMask || world.paused || world.outcome.level !== mission ||
    document.activeElement?.closest('input,dialog')) throw Error('Ordinary Escape prerequisites missing')
  const snapshot = () => structuredClone({ selected: world.selected, mode: world.mode, orderCursor: world.orderCursor,
    turn: world.turn, lastOrderTurn: world.lastOrderTurn, randomState: world.randomState, orders: world.buildingOrders })
  let dispatch, eventRecord = null, closed = false
  const before = event => {
    if (event.key !== 'Escape' || eventRecord) return
    dispatch = event
    eventRecord = { trusted: event.isTrusted, key: event.key,
      modifiers: [event.ctrlKey, event.shiftKey, event.altKey, event.metaKey], before: snapshot() }
  }
  const unsubscribe = store.subscribe(() => {
    if (dispatch?.currentTarget === window && dispatch.defaultPrevented && dispatch.cancelBubble &&
      !eventRecord.after && store.getWorld() === world && window.testSceneRef.current === scene)
      eventRecord.after = snapshot()
  })
  window.addEventListener('keydown', before, true)
  return { close() {
    if (!closed) { closed = true; window.removeEventListener('keydown', before, true); unsubscribe() }
    return { event: eventRecord, closed, errors: [] }
  } }
}

// Persist every cleanup result and preserve primitive original exceptions.
export async function finishHutHandles(handles, report, save, primary) {
  let { failed, failure } = primary
  const fail = error => {
    report.status = 'failed'
    ;(report.cleanupErrors ??= []).push(String(error?.stack ?? error))
    if (!failed) { failed = true; failure = error }
  }
  for (const [label, handle] of handles) if (handle) {
    try {
      // Playwright's per-value serialization can take minutes on the complete
      // trace. Transfer the terminal report in its on-disk JSON format once.
      report[label] = label === 'observation'
        ? JSON.parse(await handle.evaluate(api => JSON.stringify(api.close())))
        : await handle.evaluate(api => api.close())
      assert.equal(report[label].closed, true); assert.deepEqual(report[label].errors, [])
    } catch (error) { fail(error) }
    finally { try { await handle.dispose() } catch (error) { fail(error) } }
  }
  try { save() } catch (error) { fail(error) }
  if (failed) throw failure
}

// The harness copies its result to both receipt.json and stdout. The complete
// trace and extracted PNGs already live alongside the receipt after cleanup.
export function hutReportSummary({ status, observation, lifecycle }, reportFile) {
  assert.equal(observation.closed, true)
  return { status, reportFile, recordCount: observation.records.length,
    epochCount: observation.epochs.length, captures: Object.keys(observation.frames),
    ...(lifecycle ? { lifecycle } : {}) }
}
