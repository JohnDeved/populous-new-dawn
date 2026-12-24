import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { createGameStore, CHECKPOINT_VERSION } from '../app/game-store.ts'
import { encodeCheckpoint } from '../app/clearance-checkpoint-codec.ts'
import { cancelInteraction } from '../app/selection-runtime.ts'
import { installHutSelectionClear } from '../scripts/local-render/hut-tooltip-input.mjs'
import { closeHutMenu, hutCheckpointControl, openHutMenu, installHutCheckpointBoundary, assertHutCheckpointRestore,
  finishHutHandles, hutReportSummary, assertHutInspectionLifecycle, assertHutAdmission } from '../scripts/local-render/hut-tooltip-input.mjs'
import { checkpointObservation } from '../scripts/local-render/checkpoint-observer.mjs'
import hutTooltip from '../scripts/local-render/hut-tooltip.mjs'

const pageSource = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8')
const loadSource = pageSource.slice(pageSource.indexOf('  function beginLoad('), pageSource.indexOf('\n  function restart('))
const bindLoad = bindings => Function(...Object.keys(bindings), `${stripTypeScriptTypes(loadSource)};return beginLoad`)(...Object.values(bindings))

test('named ordinary driver imports without executing the harness or runtime', () => {
  assert.equal(typeof hutTooltip, 'function')
})

test('actual route prepares ground while selected, clears once, then admits cell and Hut history', async () => {
  const source = readFileSync(new URL('../scripts/local-render/hut-tooltip.mjs', import.meta.url), 'utf8')
  const start = source.indexOf("    await hoverBlast('blast-history')"), end = source.indexOf('    const initial = await point(hut)')
  assert.ok(start >= 0 && end > start)
  const body = source.slice(start, end), AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
  const state = { level: 1, status: 'playing', speed: 1, paused: false, inputMask: 0, mode: null, selected: [30] }
  const events = [], ground = { x: 10, y: 20, rejection: null }, hut = { id: 37 }, report = { declaration: { ground: { x: -11, z: 39 } }, preparations: [] }
  const bindings = { assert, assertHutAdmission, report, hut, output: 'unused', resolve: (...parts) => parts.join('/'), save() {},
    hoverBlast: async () => {}, wait: async kind => { if (kind === 'cell') { assertHutAdmission(state); events.push('cell') } },
    page: { screenshot: async () => {}, evaluate: async () => ({ sceneFrame: 1, rendererFrame: 1 }), mouse: { move: async () => {} } },
    input: { view: async target => { if (target === hut) { assertHutAdmission(state); events.push('hut-view') } },
      fixedGround: async () => { assert.deepEqual(state.selected, [30]); events.push('selected-ground'); return ground } },
    clear: async () => { events.push('Escape'); state.selected = [] },
    naturalBoundary: async () => { assert.deepEqual(state.selected, []); events.push('natural-boundary') },
    status: async () => ({ epochs: [{ state }] }), phase: async () => {}, action: async (_label, run) => run() }
  await new AsyncFunction(...Object.keys(bindings), body)(...Object.values(bindings))
  assert.deepEqual(events, ['selected-ground', 'Escape', 'natural-boundary', 'cell', 'hut-view'])
  assert.throws(() => assertHutAdmission({ ...state, selected: [30] }))
})

test('explicit inspection requires ordered activation then release and cleared actual ownership', () => {
  const status = { phaseInspections: ['explicit:reused', 'release'], epochs: [{ state: { heldPointer: null, pendingInputs: [] } }] }
  assert.doesNotThrow(() => assertHutInspectionLifecycle(status))
  for (const change of [
    s => { s.phaseInspections.reverse() },
    s => { s.phaseInspections = ['explicit:rejected', 'release'] },
    s => { s.epochs[0].state.heldPointer = 7 },
    s => { s.epochs[0].state.pendingInputs = [{ kind: 'up' }] },
  ]) { const bad = structuredClone(status); change(bad); assert.throws(() => assertHutInspectionLifecycle(bad)) }
})

test('selection evidence follows the consumed Escape key inside its own store publication', () => {
  const saved = ['window', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  try {
    const store = createGameStore(), world = store.getWorld()
    const listeners = new Set()
    globalThis.document = { activeElement: null }
    globalThis.window = { testStore: store, testSceneRef: { current: { world } },
      addEventListener(type, fn, capture) { assert.deepEqual([type, capture], ['keydown', true]); listeners.add(fn) },
      removeEventListener(type, fn, capture) { assert.deepEqual([type, capture], ['keydown', true]); listeners.delete(fn) } }
    world.inputMask = 0
    for (const phase of ['live', 'later', 'not-consumed']) {
      world.selected = [world.units.find(u => u.team === 'blue').id]
      const selected = [...world.selected]
      const observer = installHutSelectionClear()
      const key = { key: 'Escape', isTrusted: true, currentTarget: window }
      for (const fn of listeners) fn(key)
      key.defaultPrevented = true
      key.cancelBubble = phase !== 'not-consumed'
      if (phase === 'later') key.currentTarget = null
      store.change(cancelInteraction)
      key.currentTarget = null
      store.change(w => { w.selected = [...selected] })
      const { event } = observer.close()
      assert.deepEqual(event.before.selected, selected)
      if (phase === 'live') {
        assert.deepEqual(event.after.selected, [])
        assert.deepEqual(event.after.orders, event.before.orders)
      } else assert.equal(event.after, undefined)
      assert.equal(listeners.size, 0)
    }
  } finally {
    for (const [key, descriptor] of saved) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]
  }
})

function checkpointFixture(kind) {
  const savedGlobals = ['window', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  let world = { paused: true, turn: 12, time: 1, outcome: { level: 1 }, units: [], terrain: new Uint16Array([3, 4]),
    mana: 10, wood: 20, shots: { blast: 1 }, giftCounts: {}, slots: new Map([[1, new Set([4, 5])]]) }
  const listeners = new Set(), clicks = new Set()
  const button = { isConnected: true, disabled: false,
    contains: () => false, addEventListener(_type, fn) { clicks.add(fn) }, removeEventListener(_type, fn) { clicks.delete(fn) } }
  const store = { getWorld: () => world, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    change(fn) { fn(world); for (const fn of listeners) fn() },
    hasCheckpoint: () => true,
    loadCheckpoint() { world = structuredClone(world); for (const fn of listeners) fn(); return true },
    resumeLoadedCheckpoint() { this.change(w => { w.paused = false; w.selected = [] }) } }
  globalThis.window = globalThis
  globalThis.testStore = store
  const label = kind === 'save' ? 'Save checkpoint' : 'Load checkpoint'
  globalThis.document = { querySelector: selector => selector === `dialog[data-original-pause-menu][open][data-panel="${kind}"]`
    ? { querySelectorAll: target => target === `button[aria-label="${label}"]` ? [button] : [] } : null }
  return { store, button, listeners, clicks, click(trusted = true) { for (const fn of clicks) fn({ isTrusted: trusted, target: button }) },
    publish() { for (const fn of listeners) fn() },
    restore() {
      delete globalThis.testStore; delete globalThis.hutTooltipCheckpointBoundary
      for (const [key, descriptor] of savedGlobals) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]
    } }
}

test('Save and Load traverse the actual pause panels without resuming between them', async () => {
  const menuSource = readFileSync(new URL('../app/original-pause-menu.tsx', import.meta.url), 'utf8')
  for (const label of ['Continue Game', 'Save Game', 'Load Game', 'Save checkpoint', 'Load checkpoint', 'Back'])
    assert.ok(menuSource.includes(`'${label}'`) || menuSource.includes(`"${label}"`))
  const calls = []
  let panel, paused = false, before
  const button = (role, { name, exact }) => {
    assert.equal(role, 'button'); assert.equal(exact, true)
    const expected = { root: ['Continue Game', 'Save Game', 'Load Game'], save: ['Save checkpoint', 'Back'],
      load: ['Load checkpoint', 'Back'] }[panel] ?? ['Game settings', paused ? 'Resume game' : 'Pause game']
    assert.ok(expected.includes(name), `${panel} cannot activate ${name}`)
    return { async waitFor() {}, async isEnabled() { return true }, async click() {
      calls.push(name)
      if (name === 'Game settings') { panel = 'root'; before = paused; paused = true }
      if (name === 'Pause game') paused = true
      if (name === 'Resume game') paused = false
      if (name === 'Back') panel = 'root'
      if (name === 'Continue Game') { panel = null; paused = before }
      if (name === 'Save Game') panel = 'save'
      if (name === 'Load Game') panel = 'load'
    } }
  }
  const page = { locator(selector) {
    assert.equal(selector, 'dialog[data-original-pause-menu][open]')
    return { getByRole: button, getAttribute: async name => { assert.equal(name, 'data-panel'); return panel },
      async waitFor({ state }) { assert.equal(state, panel ? 'visible' : 'hidden') } }
  }, getByRole: button, evaluate: async () => paused,
  async waitForFunction() {} }
  const route = { page, remaining: () => 100, action: async (_label, run) => run() }
  await openHutMenu(route)
  await hutCheckpointControl({ ...route, kind: 'save' })
  await closeHutMenu(route)
  assert.equal(paused, false)
  assert.deepEqual(calls.splice(0), ['Game settings', 'Save Game', 'Back', 'Continue Game'])
  await openHutMenu({ ...route, pause: true })
  await (await hutCheckpointControl({ ...route, kind: 'save' })).click()
  await hutCheckpointControl({ ...route, kind: 'load' })
  assert.equal(paused, true)
  assert.deepEqual(calls, ['Pause game', 'Game settings', 'Save Game', 'Save checkpoint', 'Back', 'Load Game'])
  await closeHutMenu(route)
  assert.equal(paused, false)
  assert.deepEqual(calls.slice(-3), ['Back', 'Continue Game', 'Resume game'])
})

test('the checkpoint boundary rejects a different panel, disabled control or obsolete version', () => {
  const f = checkpointFixture('save')
  try {
    assert.throws(() => installHutCheckpointBoundary({ kind: 'load', encodeCheckpoint }), /unavailable/)
    f.button.disabled = true
    assert.throws(() => installHutCheckpointBoundary({ kind: 'save', encodeCheckpoint }), /unavailable/)
    assert.equal(f.listeners.size, 0)
    assert.throws(() => assertHutCheckpointRestore({ version: 1 }, { version: 1 }))
  } finally { f.restore() }
})

for (const mission of [1, 2]) test(`Mission ${mission} Save observes the shipped store's exact typed envelope`, async () => {
  let committed
  const store = createGameStore({ write: async (key, value) => {
    assert.equal(key, 'latest'); committed = value; return true
  } })
  store.startMission(mission)
  store.change(world => { world.paused = true })
  const f = checkpointFixture('save')
  let api
  try {
    globalThis.testStore = store
    api = installHutCheckpointBoundary({ kind: 'save', encodeCheckpoint })
    f.click()
    assert.equal(await store.saveCheckpoint(true), true)
    assert.equal(committed.version, CHECKPOINT_VERSION)
    assert.deepEqual(globalThis.hutTooltipCheckpointBoundary, committed)
    assert.deepEqual(api.close().errors, [])
  } finally { api?.close(); f.restore() }
})

test('supplied Save publication preserves the typed clone and its immutable digest', async () => {
  const f = checkpointFixture('save'); let api
  try {
    api = installHutCheckpointBoundary({ kind: 'save', encodeCheckpoint }); f.publish()
    assert.equal(api.read().captured, false)
    f.click(); f.store.getWorld().terrain[0] = 99; f.publish()
    const clone = globalThis.hutTooltipCheckpointBoundary.world
    assert.ok(clone.terrain instanceof Uint16Array); assert.equal(clone.terrain[0], 99)
    assert.ok(clone.slots instanceof Map); assert.ok(clone.slots.get(1) instanceof Set)
    const a = await checkpointObservation({ observationName: api.read().observationName })
    f.store.getWorld().terrain[0] = 2; f.publish()
    const b = await checkpointObservation({ observationName: api.read().observationName })
    assert.equal(a.checkpointSha256, b.checkpointSha256)
    assert.deepEqual(api.close().errors, []); assert.equal(f.listeners.size, 0); assert.equal(f.clicks.size, 0)
  } finally { api?.close(); f.restore() }
})

test('actual beginLoad captures replacement before its ordinary auto-resume', () => {
  const f = checkpointFixture('load'); let api
  try {
    const changes = []
    const followerPress = { current: {} }, menuSession = { current: {} }, pendingMenuCamera = { current: [1] }
    const engine = { current: { nearbyFollowersHudActive: true } }
    const beginLoad = bindLoad({ store: f.store, audio: { current: { reset() {} } },
      followerPress, menuSession, pendingMenuCamera, engine,
      setCheatsOpen: value => changes.push(['cheats', value]), cancelNearbyInput: () => changes.push(['cancel']),
      setSelectorOpen() {}, setMenu: value => changes.push(['menu', value]), setReady() {}, setError() {},
      loadRequest: {}, setTab() {}, setStartup() {} })
    api = installHutCheckpointBoundary({ kind: 'load', encodeCheckpoint }); f.click()
    const original = f.store.getWorld(); beginLoad({ kind: 'checkpoint' })
    assert.notEqual(f.store.getWorld(), original)
    assert.equal(globalThis.hutTooltipCheckpointBoundary.world.paused, true)
    assert.equal(f.store.getWorld().paused, false)
    assert.deepEqual(changes, [['cheats', false], ['cancel'], ['menu', false]])
    assert.equal(followerPress.current, null); assert.equal(menuSession.current, null)
    assert.deepEqual(pendingMenuCamera.current, []); assert.equal(engine.current.nearbyFollowersHudActive, false)
    assert.deepEqual(api.close().errors, [])
  } finally { api?.close(); f.restore() }
})

test('untrusted checkpoint input cannot authorize capture; cleanup preserves foreign ownership', () => {
  const f = checkpointFixture('load'); let api
  try {
    api = installHutCheckpointBoundary({ kind: 'load', encodeCheckpoint }); f.click(false); f.store.loadCheckpoint()
    assert.equal(api.read().captured, false); assert.equal(api.read().errors.length, 1)
    const foreign = {}; globalThis.hutTooltipCheckpointBoundary = foreign
    const result = api.close(); assert.equal(result.errors.length, 2)
    assert.equal(globalThis.hutTooltipCheckpointBoundary, foreign)
    assert.equal(f.listeners.size, 0); assert.equal(f.clicks.size, 0)
  } finally { api?.close(); f.restore() }
})

test('final trace keeps every recorded visit and image across its JSON transfer', async () => {
  const trace = { closed: true, errors: [], frames: { panel: { png: 'data:image/png;base64,QQ==' } },
    records: Array.from({ length: 8192 }, (_, ordinal) => ({ ordinal, phase: 'input' })) }
  const report = {}
  let closed = 0, disposed = false, saved
  const handle = { async evaluate(run) { return run({ close() { closed++; return trace } }) }, async dispose() { disposed = true } }
  await finishHutHandles([['observation', handle]], report, () => { saved = JSON.stringify(report) }, { failed: false })
  assert.equal(closed, 1)
  assert.equal(disposed, true)
  assert.equal(saved, JSON.stringify({ observation: trace }))
})

test('successful scenario receipts reference the complete trace without copying its rows or images', () => {
  const lifecycle = { heldVisits: 4, trained: 1, release: 2690 }
  const observation = { closed: true, records: Array(8192).fill({ phase: 'training' }),
    epochs: [{ id: 1 }, { id: 2 }], frames: { panel: { png: 'panel.png' } } }
  const status = 'observed-pending-controller-and-pixel-review'
  for (const [reportFile, extra] of [['hut-tooltip.json', {}], ['camp-inspection.json', {}],
    ['camp-inspection.json', { lifecycle }]]) {
    const result = hutReportSummary({ status, observation, ...extra }, reportFile)
    assert.deepEqual(result, { status, reportFile, recordCount: 8192, epochCount: 2, captures: ['panel'], ...extra })
    assert.ok(JSON.stringify(result).length < 512)
  }
  assert.equal(observation.records.length, 8192)
  assert.throws(() => hutReportSummary({ status, observation: { ...observation, closed: false } }, 'hut-tooltip.json'))
})

for (const failure of [undefined, null, 0, false, 'failure'])
  test(`cleanup preserves primitive primary failure ${String(failure)}`, async () => {
    let disposed = false, persisted = false, caught = false, actual
    const handle = { async evaluate() { throw Error('cleanup'); }, async dispose() { disposed = true } }
    try { await finishHutHandles([['observer', handle]], {}, () => { persisted = true }, { failed: true, failure }) }
    catch (error) { caught = true; actual = error }
    assert.equal(caught, true); assert.strictEqual(actual, failure)
    assert.equal(disposed, true); assert.equal(persisted, true)
  })
