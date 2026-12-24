import { browserCapMs, browserScenarios } from '../scripts/tutorial-browser/scenario-policy.mjs'
import { assertNativeFrameExport, m2NativePointerTarget } from '../scripts/tutorial-browser/frame-export.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { checkpointCodec } from '../scripts/tutorial-browser/checkpoint-codec.mjs'
import {
  assertM2Input,
  m2FunctionalLimitMs,
  m2AuthoredMessageReady,
  m2PausedSummaryPoint,
  m2SummarySettled,
  m2SummaryPointerReady,
  openM2AuthoredMessage,
} from '../scripts/tutorial-browser/m2-pointer-f8.mjs'
import { createMessages, addMessage, stepMessages } from '../app/messages.ts'
import originalMessages from '../app/original-messages.json' with { type: 'json' }

test('checkpoint codec preserves shared buffers, typed offsets, Maps, Sets, cycles and special scalars', () => {
  const buffer = new ArrayBuffer(32),
    view = new Uint16Array(buffer, 4, 5)
  view.set([1, 257, 65535, 42, 19])
  const a = {
    view,
    second: new Uint8Array(buffer),
    data: new DataView(buffer, 2, 7),
    map: new Map(),
    set: new Set(),
    sparse: Array(4),
    values: [undefined, NaN, Infinity, -Infinity, -0, 1n],
  }
  a.self = a
  a.map.set(a, view)
  a.set.add(a)
  const encoded = checkpointCodec(a)
  const result = checkpointCodec(JSON.parse(JSON.stringify(encoded)), true)
  assert.deepEqual(result, a)
  assert.equal(result.view.buffer, result.second.buffer)
  assert.equal(result.map.get(result), result.view)
  assert.equal(result.self, result)
  assert.deepEqual(checkpointCodec(result), encoded)
})

test('codec is self-contained for browser initialization and rejects unsupported values', () => {
  const remote = runInNewContext(`(${checkpointCodec.toString()})`)
  const encoded = checkpointCodec({ a: new Float32Array([1.25, -0]), b: new Map([[2, 3]]) })
  const copied = JSON.parse(JSON.stringify(remote(remote(encoded, true))))
  assert.deepEqual(copied, encoded)
  assert.throws(() => checkpointCodec({ fn() {} }), /Unsupported/)
  assert.throws(() => checkpointCodec(new Date()), /Unsupported/)
  assert.throws(
    () => checkpointCodec({ root: ['ref', 0], nodes: [{ type: 'view', name: 'Function' }] }, true),
    /Unsupported/
  )
})

test('M2 functional acceptance rejects level, selection, order, clock and Scene drift', () => {
  const before = { level: 2, sameScene: true, selected: [1], orders: [[1, null]], turn: 12 }
  assertM2Input(before, structuredClone(before))
  for (const change of [
    { level: 1 },
    { sameScene: false },
    { selected: [2] },
    { orders: [[1, 'attack']] },
    { turn: 13 },
  ])
    assert.throws(() => assertM2Input(before, { ...before, ...change }))
})

test('M2 has isolated selection and default append; legacy scenarios and bounds retained', () => {
  const run = readFileSync(new URL('../scripts/tutorial-browser/run.mjs', import.meta.url), 'utf8')
  assert.match(run, /POPULOUS_BROWSER_SCENARIO \|\| 'tutorial'/)
  assert.deepEqual(browserScenarios, ['tutorial', 'm2-pointer-f8', 'pause-checkpoint-recovery', 'pause-checkpoint-style', 'profile-recovery', 'mission10-profile', 'gameplay-frames', 'follower-corpse', 'gameplay-resources', 'snapshot-protocol', 'ordinary-pointer-smoke', 'ordinary-pointer-calibration', 'ordinary-pointer-trace', 'query-art-evidence', 'building-icon-evidence', 'compact-message-layout', 'frontend-held-escape', 'building-panel-edges', 'globe-held-enter'])
  assert.equal(browserCapMs('m2-pointer-f8'), 180000)
  assert.equal(browserCapMs('ordinary-pointer-smoke'), 90000)
  assert.equal(browserCapMs('ordinary-pointer-calibration'), 1200000)
  assert.match(run, /120000/)
  assert.ok(run.indexOf('receipt.result =') < run.indexOf('receipt.selectorInspection ='))
  assert.ok(run.indexOf('receipt.selectorInspection =') < run.indexOf('receipt.sceneryPlacement ='))
  assert.ok(run.indexOf('receipt.sceneryPlacement =') < run.lastIndexOf('receipt.m2PointerF8 ='))
  assert.equal(m2FunctionalLimitMs, 45000)
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(source, /loadBoundaryMatched = true/)
  assert.ok(
    source.indexOf('timer = setTimeout') < source.indexOf('await page.goto'),
    '45-second bound includes admission'
  )
  assert.match(source, /tx.oncomplete = resolve/)
  assert.doesNotMatch(source, /showAllMissions|\.tick\(|\.startMission\(|\.setWorld\(|--no-sandbox/)
})

test('M2 terminal acceptance includes late errors, timeout and cleanup failure', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { finishM2Functional } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  const output = mkdtempSync(join(tmpdir(), 'm2-contract-'))
  try {
    const good = { errors: [] }
    await finishM2Functional({ context: { async close() {} }, report: good, output })
    assert.equal(good.status, 'passed')
    assert.equal(good.contextClosed, true)
    for (const kind of ['late', 'cleanup', 'timeout', 'scenario']) {
      const report = { errors: [], timedOut: kind === 'timeout' }
      const context = {
        async close() {
          if (kind === 'late') report.errors.push('late page error')
          if (kind === 'cleanup') throw Error('close failure')
        },
      }
      await assert.rejects(
        finishM2Functional({
          context,
          report,
          output,
          failure: kind === 'scenario' ? Error('original') : undefined,
        })
      )
      assert.equal(JSON.parse(readFileSync(join(output, 'm2-pointer-f8.json'))).status, 'failed')
    }
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
})

test('ordinary null-mode pointer witnesses use processed tooltip cells, not placement pointer', async () => {
  const { m2RouteReady } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  const scene = {
    pointer: null,
    pointerScreen: { clientX: 700, clientY: 340 },
    tooltipInput: {
      pointer: { clientX: 700, clientY: 340 },
      route: 'unmapped-cell',
      cell: 12000,
    },
  }
  const ready = runInNewContext(`(${m2RouteReady.toString()})`, {
    window: { testSceneRef: { current: scene } },
  })
  assert.equal(ready({ x: 700, y: 340, world: true }), true)
  scene.tooltipInput.cell = 0xa020
  assert.equal(ready({ x: 700, y: 340, world: true }), true)
  for (const invalid of [1, 0xffff, -2, 2 ** 32, NaN]) {
    scene.tooltipInput.cell = invalid
    assert.equal(ready({ x: 700, y: 340, world: true }), false)
  }
  scene.tooltipInput.cell = null
  assert.equal(ready({ x: 700, y: 340, world: true }), false)
  scene.tooltipInput.cell = 12000
  scene.tooltipInput.pointer.clientX = 699
  assert.equal(ready({ x: 700, y: 340, world: true }), false)
  scene.pointerScreen = null
  scene.tooltipInput.route = 'hud'
  assert.equal(ready({ x: 100, y: 300, world: false }), true)
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(source, /await settleOpeningMessages\(page\)/)
  const shared = readFileSync(new URL('../scripts/browser-game.mjs', import.meta.url), 'utf8')
  assert.match(shared, /document.querySelector\('\.skip-introduction'\)\?\.click\(\)/)
  assert.doesNotMatch(source, /name: 'Skip introduction', exact: true/)
})

test('public Load readiness uses accessible bitmap-menu state, not absent text or native disabled', async () => {
  const { m2LoadReady } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  let state = 'true',
    present = true
  const ready = runInNewContext(`(${m2LoadReady.toString()})`, {
    document: {
      querySelector(selector) {
        assert.equal(selector, 'nav[aria-label="Main menu choices"] button[aria-label="Load Game"]')
        return present
          ? {
              textContent: '',
              disabled: false,
              getAttribute(name) {
                assert.equal(name, 'aria-disabled')
                return state
              },
            }
          : null
      },
    },
  })
  assert.equal(ready(), false)
  state = 'false'
  assert.equal(ready(), true)
  state = null
  assert.equal(ready(), false)
  present = false
  assert.equal(ready(), false)
})

test('M2 waits for delayed public Skip or naturally ready input, not one-shot visibility', async () => {
  const { m2StartupReady } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  const world = { inputMask: 128, flyby: { flags: 16 }, outcome: { level: 2 } }
  let visible = false,
    mounted = false
  const button = { disabled: false, getClientRects: () => (visible ? [{}] : []) }
  const ready = runInNewContext(`(${m2StartupReady.toString()})`, {
    window: { testStore: { getWorld: () => world } },
    document: { querySelector: () => (mounted ? button : null) },
    getComputedStyle: () => ({ visibility: 'visible' }),
  })
  assert.equal(ready(), false)
  world.flyby.flags = 17
  world.inputMask = 192
  assert.equal(ready(), false, 'Active script before React control is still waiting')
  mounted = true
  assert.equal(ready(), false, 'Hidden Skip is not actionable')
  visible = true
  assert.equal(ready().action, 'skip')
  assert.equal(ready().inputMask, 192)
  world.inputMask = 0
  mounted = false
  assert.equal(ready().action, 'ready')
})

function authoredMessageFixture() {
  const expectedText = originalMessages.messages[102].text,
    message = { serial: 7, stringId: 641, flags: 0x40010, position: 60000 },
    world = { turn: 71, status: 'playing', paused: true, inputMask: 0,
      outcome: { level: 2 }, messages: { slots: [message] } },
    canvas = { isConnected: true }, scene = { world, messageModal: true, renderer: { domElement: canvas } },
    paragraph = { textContent: expectedText, visible: true, visibility: 'visible',
      getClientRects() { return this.visible ? [{}] : [] } },
    details = { open: true, serial: 7, querySelector(selector) {
      assert.equal(selector, 'div > p'); return paragraph
    } },
    window = { testScene: scene, testSceneRef: { current: scene }, testStore: { getWorld: () => world } },
    document = { querySelector(selector) {
      return selector === `.campaign-messages details[data-message-serial="${details.serial}"]` ? details : null
    } },
    ready = runInNewContext(`(${m2AuthoredMessageReady.toString()})`, {
      window, document, getComputedStyle: node => ({ visibility: node.visibility }),
    })
  return { expectedText, message, world, canvas, scene, paragraph, details, window, document, ready: () => ready(expectedText) }
}

test('authored M2 readiness rejects missing, entering, pending, closed and hidden messages without mutating them', () => {
  const cases = [
    f => { f.world.messages.slots = [] },
    f => { f.message.stringId = 642 },
    f => { f.message.flags = 0x20010 },
    f => { f.message.flags = 0x80012 },
    f => { f.message.flags = 0xa0012 },
    f => { f.message.flags |= 0x20000 },
    f => { f.details.open = false },
    f => { f.details.serial++ },
    f => { f.details.querySelector = () => null },
    f => { f.paragraph.visible = false },
    f => { f.paragraph.visibility = 'hidden' },
    f => { f.paragraph.textContent = 'unrelated message' },
    f => { f.world.paused = false },
    f => { f.scene.messageModal = false },
    f => { f.world.inputMask = 64 },
    f => { f.world.status = 'lost' },
    f => { f.world.outcome.level = 3 },
    f => { f.scene.world = { ...f.world } },
    f => { f.window.testScene = {} },
    f => { f.canvas.isConnected = false },
  ]
  for (const mutate of cases) {
    const f = authoredMessageFixture(); mutate(f)
    const before = structuredClone(f.world)
    assert.equal(f.ready(), false, String(mutate))
    assert.deepEqual(f.world, before)
  }
  const f = authoredMessageFixture(), before = structuredClone(f.world), ready = f.ready()
  assert.deepEqual(JSON.parse(JSON.stringify(ready)), { turn: 71, serial: 7, stringId: 641,
    flags: 0x40010, position: 60000, text: f.expectedText, open: true })
  assert.deepEqual(f.world, before)
})

test('guard feedback starts after the closed summary owns the pointer sample', () => {
  const f = authoredMessageFixture()
  const ready = runInNewContext(`(${m2SummaryPointerReady})`, { window: f.window })
  f.scene.tooltipInput = { route: 'message', message: 1 }
  assert.equal(ready(7), false, 'the message is still modal')
  f.scene.messageModal = false
  f.scene.tooltipInput = { route: 'outside', message: 0 }
  assert.equal(ready(7), false, 'stale frame before pointer sampling')
  f.scene.tooltipInput = { route: 'message', message: 1 }
  assert.equal(ready(8), false, 'different message serial')
  assert.equal(ready(7), true)
})

test('reopening 641 waits out the rebound before the summary click pauses motion', async () => {
  const f = authoredMessageFixture()
  f.message.flags = 0x80050
  f.details.open = false
  f.scene.messageModal = false
  f.world.paused = false
  const settled = runInNewContext(`(${m2SummarySettled})`, f)
  let clicks = 0, disposed = 0
  const witness = await openM2AuthoredMessage({
    evaluate: async (predicate, arg) => predicate === m2SummarySettled ? settled(arg) : f.ready(),
    async waitForFunction(predicate, text) {
      if (predicate === m2SummarySettled) {
        assert.equal(clicks, 0)
        assert.equal(settled(), false)
        f.message.flags = 0xe0050
        assert.equal(settled(), false, 'a pending popup still owns admission')
        f.message.flags = 0xc0050
        assert.equal(settled(), true, 'the notification tab caller gets the same boolean predicate')
        assert.deepEqual({ ...settled(text) }, { open: false, serial: 7 })
        return { jsonValue: () => settled(text), dispose() { disposed++ } }
      }
      assert.equal(predicate, m2AuthoredMessageReady)
      assert.equal(text, f.expectedText)
      assert.equal(f.ready(), false, 'the paragraph is not visible yet')
      f.paragraph.visible = true
      return { jsonValue: f.ready, dispose() { disposed++ } }
    },
    locator: () => ({ locator: () => ({ click: async () => {
      assert.deepEqual({ ...settled(true) }, { open: false, serial: 7 })
      clicks++
      f.paragraph.visible = false
      f.details.open = f.scene.messageModal = f.world.paused = true
    } }) }),
  })
  assert.equal(clicks, 1)
  assert.equal(disposed, 2)
  assert.equal(witness.serial, f.message.serial)
})

test('a settled M2 message uses two direct reads and still rejects a replacement', async () => {
  const f = authoredMessageFixture()
  const settled = runInNewContext(`(${m2SummarySettled})`, f)
  const calls = []
  const page = {
    async evaluate(predicate, text) {
      calls.push(predicate)
      if (predicate === m2SummarySettled) return settled(text)
      assert.equal(text, f.expectedText)
      return f.ready()
    },
    waitForFunction: () => assert.fail('both observations are ready'),
    locator: () => ({ locator: () => ({ click: () => {
      f.message.serial = f.details.serial = 8
      f.details.open = true
    } }) }),
  }
  assert.equal((await openM2AuthoredMessage(page)).serial, 7)
  assert.deepEqual(calls, [m2SummarySettled, m2AuthoredMessageReady])
  f.details.open = false
  await assert.rejects(openM2AuthoredMessage(page), /never a replacement/)
})

test('only an unobstructed stable paused summary gets a direct mouse click', async () => {
  const f = authoredMessageFixture(), baseline = f.ready()
  f.details.open = f.scene.messageModal = false
  const rect = { x: 65, y: 120, width: 32, height: 36 }
  const tab = {}
  const summary = {
    parentElement: f.details,
    isConnected: true,
    contains: node => node === tab,
    getBoundingClientRect: () => ({ ...rect }),
    closest: () => null,
  }
  const calls = []
  let hit = tab, move = false
  const target = runInNewContext(`(${m2PausedSummaryPoint})`, {
    window: f.window,
    document: {
      querySelectorAll: selector => {
        assert.equal(selector, '.campaign-messages details[data-message-serial="7"] > summary')
        return [summary]
      },
      elementFromPoint: (x, y) => x === 81 && y === 138 ? hit : null,
    },
    getComputedStyle: () => ({ visibility: 'visible' }),
    requestAnimationFrame(callback) {
      if (move) rect.x++
      callback()
    },
  })
  const open = method => {
    calls.push(method)
    f.details.open = f.scene.messageModal = true
  }
  const settled = runInNewContext(`(${m2SummarySettled})`, f)
  const page = {
    evaluate: async (predicate, arg) => {
      if (predicate === m2SummarySettled) return settled(arg)
      if (predicate === m2PausedSummaryPoint) return target(arg)
      assert.equal(predicate, m2AuthoredMessageReady)
      return f.ready()
    },
    mouse: { click: (x, y) => open([x, y]) },
    locator: () => ({ locator: () => ({ click: () => open('locator') }) }),
  }
  await openM2AuthoredMessage(page, baseline)
  assert.deepEqual(calls, [[81, 138]])
  f.details.open = f.scene.messageModal = false
  hit = {}
  await openM2AuthoredMessage(page, baseline)
  assert.deepEqual(calls, [[81, 138], 'locator'])
  f.details.open = f.scene.messageModal = false
  hit = tab
  assert.equal(await target({ ...baseline, turn: 70 }), null)
  move = true
  assert.equal(await target(baseline), null)
  await assert.rejects(openM2AuthoredMessage(page, { ...baseline, serial: 8 }), /original paused message/)
  assert.equal(calls.length, 2)
})

test('actual message motion must settle and the matching authored DOM must open before M2 readiness', () => {
  const f = authoredMessageFixture(), state = createMessages(), slot = addMessage(state, 641, () => 0, 480, 1),
    message = state.slots[slot]
  message.flags |= 0x20000
  f.world.messages = state
  f.details.serial = message.serial; f.details.open = false
  assert.equal(f.ready(), false)
  let sawOpenSignal = false, visits = 0
  for (; visits < 300 && !(message.flags & 0x40000); visits++) {
    stepMessages(state)
    sawOpenSignal ||= !!(message.flags & 2)
    assert.equal(f.ready(), false, 'Native state alone does not admit missing React opening')
  }
  assert.ok(visits > 0 && visits < 300)
  assert.equal(message.flags & 0x20000, 0)
  assert.equal(sawOpenSignal, true)
  message.flags &= ~2
  assert.equal(f.ready(), false, 'Cleared transient bit2 is not DOM readiness')
  f.details.open = true
  const before = structuredClone(state)
  assert.equal(f.ready().serial, message.serial)
  assert.equal(f.ready().stringId, 641)
  assert.deepEqual(state, before)
})

test('HUD witness stays inside transformed compact and wide docks and rejects an obstructed target', async () => {
  const { m2HudPoint } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  for (const [width, height, right] of [
    [640, 480, 96],
    [1440, 1000, 200],
  ]) {
    const hud = { getBoundingClientRect: () => ({ left: 0, top: 0, right, bottom: height - 20 }) }
    let owned = true
    const point = runInNewContext(`(${m2HudPoint.toString()})`, {
      innerWidth: width,
      innerHeight: height,
      document: {
        querySelector: () => hud,
        elementFromPoint(x, y) {
          assert.ok(x > 0 && x < right)
          assert.ok(y > 0 && y < height - 20)
          return { closest: () => (owned ? hud : null) }
        },
      },
    })
    assert.equal(point().x, right / 2)
    owned = false
    assert.throws(point, /not owned/)
  }
})

test('sample publication readiness rejects absent, empty and reset overlay fields', async () => {
  const { m2SamplesReady } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  let field = null
  const ready = runInNewContext(`(${m2SamplesReady.toString()})`, {
    document: { querySelector: () => field },
  })
  assert.equal(ready(), false)
  for (const textContent of ['', '0 samples', '0 / 240 samples']) {
    field = { textContent }
    assert.equal(ready(), false)
  }
  field = { textContent: '12 / 240 samples' }
  assert.equal(ready(), true)
})

test('compact notice is publicly dismissed before the paused witness, never during it', () => {
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  const dismiss = source.indexOf(
    "desktopNotice.getByRole('button', { name: /^Continue anyway/ }).click()"
  )
  assert.ok(dismiss > 0)
  assert.ok(source.indexOf("await desktopNotice.waitFor({ state: 'visible' })") < dismiss)
  assert.ok(dismiss < source.indexOf("name: 'Pause game'"))
  assert.ok(dismiss < source.indexOf('report.before = await observe()'))
  assert.equal(source.match(/Continue anyway/g).length, 1)
})

test('public zoom readiness follows settled preset/configuration, not flyby zoom scalar', async () => {
  const { m2ViewReady } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  const target = { scale: 42, pitch: 300, bounds: [1, 2] }
  const scene = {
    viewZoom: 0,
    viewPreset: 0,
    viewTransition: null,
    overviewActive: false,
    view: { config: structuredClone(target), projection: { width: 544, height: 480 } },
    container: { clientWidth: 544, clientHeight: 480 },
    currentPreset: () => structuredClone(target),
  }
  const ready = runInNewContext(`(${m2ViewReady.toString()})`, {
    window: { testSceneRef: { current: scene } },
  })
  assert.equal(ready(2), false)
  scene.viewPreset = 2
  scene.viewTransition = { remaining: 1 }
  assert.equal(ready(2), false)
  scene.viewTransition = null
  assert.equal(ready(2), true, 'Ordinary preset change correctly leaves viewZoom at zero')
  scene.view.config.scale = 41
  assert.equal(ready(2), false, 'Requested preset alone is not reached-render proof')
  scene.view.config.scale = 42
  scene.view.projection.width = 1240
  assert.equal(ready(2), false, 'Stale pre-resize projection must not pass')
  scene.view.projection.width = 544
  scene.overviewActive = true
  assert.equal(ready(2), false)
})

test('pause-overlay regression detects occlusion while permitting edge-touching rectangles', async () => {
  const { m2RectanglesOverlap } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  const graph = { left: 104, top: 8, right: 632, bottom: 350 }
  assert.equal(m2RectanglesOverlap(graph, { left: 272, top: 177, right: 464, bottom: 254 }), true)
  assert.equal(m2RectanglesOverlap(graph, { left: 490, top: 410, right: 632, bottom: 464 }), false)
  assert.equal(m2RectanglesOverlap(graph, { left: 8, top: 20, right: 104, bottom: 80 }), false)
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(source, /\[900, 360\]/)
  assert.match(source, /m2RectanglesOverlap\(layout, layout.pause\)/)
  assert.match(source, /m2RectanglesOverlap\(layout.pause, ui\)/)
  assert.match(source, /pauseActionable/)
})

test('bounded M2 avoids duplicate initial-wide PNG while retaining all viewport captures and stage evidence', () => {
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.doesNotMatch(source, /m2-pointer-wide\.png/)
  assert.match(source, /m2-pointer-\$\{width\}\.png/)
  assert.match(source, /\[1440, 1000\]/)
  assert.match(source, /stage\('deadline'\)/)
  assert.match(source, /stage\('load-boundary-matched'\)/)
  assert.match(source, /stage\('menu-returned'\)/)
  assert.match(source, /assert\.deepEqual\(\s*readback,\s*fixture\.transfer/)
  assert.equal(m2FunctionalLimitMs, 45000)
})

test('open campaign panel regression rejects the captured short-wide collision without hiding either panel', async () => {
  const { m2RectanglesOverlap } = await import('../scripts/tutorial-browser/m2-pointer-f8.mjs')
  const message = { left: 72, top: 241, right: 412, bottom: 341 }
  assert.equal(m2RectanglesOverlap({ left: 332, top: 8, right: 892, bottom: 350 }, message), true)
  assert.equal(m2RectanglesOverlap({ left: 428, top: 8, right: 892, bottom: 350 }, message), false)
  assert.equal(
    m2RectanglesOverlap(
      { left: 104, top: 8, right: 632, bottom: 350 },
      { left: 96, top: 355, right: 436, bottom: 455 }
    ),
    false
  )
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(source, /layout\.campaignPanels\.length > 0/)
  assert.match(source, /m2RectanglesOverlap\(layout, panel\)/)
  assert.match(source, /panel\.contentFits, true/)
  assert.match(source, /layout\.exportFits, true/)
  assert.match(source, /layout\.exportActionable,\s*true/)
  assert.match(source, /panel\.closeActionable,\s*true/)
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.match(css, /--campaign-message-width:340px/)
  assert.match(css, /\.world-viewport\{position:absolute;inset:0 0 0 var\(--side\)/)
  assert.match(css, /@media \(min-width:900px\) and \(max-height:700px\)/)
  assert.match(css, /max-width:calc\(100% - var\(--campaign-message-width\) - 24px\)/)
  assert.match(css, /\.campaign-messages details\[open\]\{width:var\(--campaign-message-width\)\}/)
  assert.match(css, /\.fps-renderer\{max-height:none;overflow:visible\}/)
  for (const side of [72, 100, 140]) {
    const worldWidth = 900 - side
    const graphWidth = Math.min(560, worldWidth - 340 - 24)
    const graphLeft = 900 - 8 - graphWidth
    assert.equal(graphLeft - (side + 340), 16, 'HUD is excluded once by the containing viewport')
  }
})

test('hosted M2 route awaits actual pointer and keyboard export checks inside existing scene deadline', () => {
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(source, /import \{ checkFrameExport, m2NativePointerTarget \} from '\.\/frame-export\.mjs'/)
  assert.match(source, /await checkFrameExport\(\{ page, output, keyboard: width === 1280 \}\)/)
  assert.match(source, /\[1280, 720\]/)
  const helper = readFileSync(
    new URL('../scripts/tutorial-browser/frame-export.mjs', import.meta.url),
    'utf8'
  )
  assert.match(helper, /waitForEvent\('download'\)/)
  assert.match(helper, /readFileSync\(await download\.path\(\), 'utf8'\)/)
  assert.match(helper, /keyboard\.press\('Space'\)/)
  assert.doesNotMatch(helper, /newContext|page\.goto|setTimeout/)
  assert.equal(m2FunctionalLimitMs, 45000)
})

test('full checkpoint protocol transport uses JSON text without weakening structured equality', () => {
  const buffer = new ArrayBuffer(16)
  const view = new Float64Array(buffer)
  view.set([NaN, -0])
  const world = { buffer, view, map: new Map([[1n, Infinity]]), absent: undefined }
  world.self = world
  const encoded = checkpointCodec(world)
  const transported = JSON.parse(JSON.stringify(encoded))
  assert.deepEqual(transported, encoded)
  const decoded = checkpointCodec(transported, true)
  assert.equal(decoded.self, decoded)
  assert.equal(decoded.view.buffer, decoded.buffer)
  assert.ok(Number.isNaN(decoded.view[0]))
  assert.ok(Object.is(decoded.view[1], -0))
  assert.equal(decoded.map.get(1n), Infinity)
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(source, /const transfer = JSON\.parse\(transferJson\)/)
  assert.match(source, /JSON\.stringify\(fixture\.transfer\)/)
  assert.match(source, /const readback = JSON\.parse\(readbackJson\)/)
  assert.match(source, /assert\.deepEqual\(\s*readback,\s*fixture\.transfer/)
  assert.match(
    source,
    /JSON\.parse\(await page\.evaluate\(\(\) => window\.m2LoadBoundary\)\),\s*fixture\.expected/
  )
  assert.match(source, /JSON\.stringify\(window\.m2CheckpointCodec\(store\.getWorld\(\)\)\)/)
  assert.equal(m2FunctionalLimitMs, 45000)
})


test('actual downloaded M2 frames require versioned finite native counters without duration thresholds', () => {
  const native = { version: 1, submissionKeyMs: 0, projectionMs: 0, triangleScanMs: 0,
    pixelCacheHits: 0, pixelCacheMisses: 1, cacheCold: 1, cachePositionChanged: 0,
    cacheKeyChanged: 0, cacheHits: 0, projectedVertices: 6, submittedTriangles: 2 }
  const frames = [{ pointerBreakdown: null }, { pointerBreakdown: { nativeOcclusion: native } }]
  const result = assertNativeFrameExport(frames)
  assert.equal(result.measuredFrames, 1)
  assert.equal(result.nativeWorkFrames, 1)
  assert.equal(result.counters.projectedVertices, 6)
  for (const mutate of [
    value => { value.version = 2 }, value => { delete value.projectionMs },
    value => { value.triangleScanMs = Infinity }, value => { value.submissionKeyMs = -1 },
    value => { value.pixelCacheMisses = 0.5 }, value => { value.cacheHits = NaN },
    value => { value.submittedTriangles = Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    const invalid = structuredClone(frames)
    mutate(invalid[1].pointerBreakdown.nativeOcclusion)
    assert.throws(() => assertNativeFrameExport(invalid))
  }
  assert.throws(() => assertNativeFrameExport([{ pointerBreakdown: {} }]))
  assert.throws(() => assertNativeFrameExport([{ pointerBreakdown: null }]))
  const helper = readFileSync(new URL('../scripts/tutorial-browser/frame-export.mjs', import.meta.url), 'utf8')
  assert.match(helper, /const nativeDiagnostics = assertNativeFrameExport\(report.frames\)/)
  assert.match(helper, /bounds, nativeDiagnostics/)
  assert.match(helper, /assert.ok\(nativeDiagnostics.nativeWorkFrames > 0/)
  assert.doesNotMatch(helper, /newContext|page\.goto|setTimeout|waitForTimeout/)
  assert.equal(m2FunctionalLimitMs, 45000)
})


test('native export target uses rendered bounds and real input without invoking the picker', () => {
  const canvas = { getBoundingClientRect: () => ({ left: 200, top: 0, right: 1000, bottom: 600 }) }
  const layer = { visible: true }
  const group = { visible: true, userData: { layers: [layer] } }
  const scene = { renderer: { domElement: canvas }, unitMeshes: new Map([[54, group]]),
    view: { painter: { source: value => value === layer ? {} : null } },
    picking: { personBounds: () => ({ x: 100, y: 100, width: 20, height: 30 }),
      pick: () => assert.fail('must not invoke picker') } }
  const context = { window: { testSceneRef: { current: scene } },
    document: { elementFromPoint: () => canvas } }
  const choose = () => runInNewContext(`(${m2NativePointerTarget.toString()})()`, context)
  assert.equal(choose().x, 310)
  assert.equal(choose().y, 115)
  context.document.elementFromPoint = () => ({})
  assert.equal(choose(), null, 'HUD-obstructed points are rejected')
  context.document.elementFromPoint = () => canvas
  group.userData.pickable = false
  assert.equal(choose(), null)
  delete group.userData.pickable
  scene.view.painter.source = () => null
  assert.equal(choose(), null, 'unsubmitted sprites cannot establish native hit route')
  const route = readFileSync(new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url), 'utf8')
  assert.match(route, /page.evaluate\(m2NativePointerTarget\)/)
  assert.match(route, /\[nativeTarget.x, nativeTarget.y, true\]/)
  const helper = readFileSync(new URL('../scripts/tutorial-browser/frame-export.mjs', import.meta.url), 'utf8')
  assert.ok(helper.indexOf('await download.saveAs') < helper.indexOf('const report = JSON.parse'))
  assert.ok(helper.indexOf("filename.replace('.json', '-native-summary.json')") < helper.indexOf('assert.ok(nativeDiagnostics.nativeWorkFrames'))
  assert.match(helper, /examined > 128/)
  assert.equal(m2FunctionalLimitMs, 45000)
})

test('M2 separates visible modal layout captures from nonmodal pointer input', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url), 'utf8')
  const loop = source.slice(source.indexOf('const visibleMessage = await openM2AuthoredMessage(page)'), source.indexOf("stage('f8-reset-matched')"))
  const order = ['assert.equal(visibleMessage.serial', 'graph.evaluate(m2DiagnosticLayout)', 'assertM2DiagnosticLayout(layout', 'await page.screenshot', 'await closeM2AuthoredMessage(page)', 'const routed = await moveAndObserve']
  let previous = -1
  for (const step of order) {
    const index = loop.indexOf(step)
    assert.ok(index > previous, `Expected ordered modal/input step: ${step}`)
    previous = index
  }
  const opening = source.slice(source.indexOf('export async function openM2AuthoredMessage'), source.indexOf('// Keep the legacy'))
  assert.match(opening, /detail\.locator\('summary'\)\.click\(\)/)
  assert.match(opening, /page\.keyboard\.press\('Enter'\)/)
  assert.doesNotMatch(opening, /force:|\.dispatchEvent|\.open\s*=(?!=)|\.paused\s*=(?!=)/)
})


test('default and compact admission reduce only setup viewport, preserving explicit coverage and deadline', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url), 'utf8')
  assert.match(source, /const admissionViewport = pickingPaths \|\| campaignCallbacks\s*\? \{ width: 1440, height: 1000 \}\s*: \{ width: 1280, height: 720 \}/)
  assert.match(source, /viewport: admissionViewport/)
  assert.match(source, /if \(!compactMessages && !pickingPaths\) await page.setViewportSize\(admissionViewport\)/)
  assert.match(source, /if \(compactMessages \|\| pickingPaths\) \{\s+assert\.deepEqual\(report.before.viewport, \[640, 480\]/)
  assert.match(source, /scenario,\s*admissionViewport,/)
  for (const size of ['[640, 480]', '[900, 360]', '[1280, 720]', '[1440, 1000]'])
    assert.ok(source.includes(size))
  assert.match(source, /\[900, 400, true\]/)
  assert.match(source, /keyboard: width === 1280/)
  assert.equal(m2FunctionalLimitMs, 45000)
})


test('M2 reopening combines read-only state probes without dropping visible readiness', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url), 'utf8')
  const helper = source.slice(source.indexOf('export async function openM2AuthoredMessage'), source.indexOf('// Native modal Enter'))
  assert.match(helper, /const \{ serial, open \} = await readM2WhenReady\(page, m2SummarySettled, true\)/)
  assert.match(m2SummarySettled.toString(), /open: details\.open === true/)
  assert.match(helper, /if \(!open\) \{[\s\S]*?if \(point\) await page.mouse.click\(point.x, point.y\)\s*else await detail.locator\('summary'\).click\(\)/)
  assert.match(helper, /readM2WhenReady\(page, m2AuthoredMessageReady/)
  assert.match(helper, /assert.equal\(witness.serial, serial/)
  assert.doesNotMatch(helper, /detail.waitFor|detail.getAttribute|force:|dispatchEvent|\.open\s*=(?!=)|\.paused\s*=(?!=)/)
})
