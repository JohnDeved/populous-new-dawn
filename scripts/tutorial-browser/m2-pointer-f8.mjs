import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { waitForStartupMenu } from '../browser-new-game.mjs'
import { checkFrameExport, m2NativePointerTarget } from './frame-export.mjs'
import { checkpointCodec } from './checkpoint-codec.mjs'
import originalMessages from '../../app/original-messages.json' with { type: 'json' }

// Render introductions above the compact notice breakpoint. Public Load clicks
// and the callback checks still run at their original desktop sizes.
export async function setCampaignViewport(page, size = { width: 960, height: 540 }) {
  await page.setViewportSize(size)
  const actual = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  assert.deepEqual(actual, size)
  return actual
}

export const m2FunctionalLimitMs = 45000

// Compact startup includes real checkpoint admission, modal ownership and guard
// feedback. On successful hosted runs it took 20–24 s; a slower attempt took
// 31 s, leaving only 14 s for four complete viewport capture/restore witnesses.
export const compactBudgetMs = Object.freeze({ startup: 40000, exercise: 25000 })

export function startCompactBudget({
  report, stage, close, started, now = () => performance.now(),
  set = setTimeout, clear = clearTimeout,
}) {
  let phase = 'startup', phaseStart = started, timer, expired = false
  let deadline = started + compactBudgetMs.startup
  const budget = report.phaseBudget = { phases: [{ phase, enteredMs: 0, deadlineMs: compactBudgetMs.startup }] }
  const expire = () => {
    if (expired) return
    expired = true
    const lastCompletedStage = report.stages.at(-1)?.name ?? null
    budget.expired = { phase, lastCompletedStage, elapsedMs: now() - started, phaseElapsedMs: now() - phaseStart }
    report.timedOut = true
    stage('deadline')
    void close().catch(() => {})
  }
  const assertOnTime = at => {
    if (expired || at >= deadline) {
      expire()
      throw Error(`Compact ${phase} deadline exceeded after ${budget.expired.lastCompletedStage}`)
    }
  }
  timer = set(expire, compactBudgetMs.startup)
  return {
    enterExercise() {
      const at = now()
      assertOnTime(at)
      assert.equal(phase, 'startup', 'Compact budget transitions once, at the verified paused baseline')
      clear(timer)
      phase = 'exercise'
      phaseStart = at
      deadline = phaseStart + compactBudgetMs.exercise
      budget.phases.push({ phase, enteredMs: phaseStart - started, deadlineMs: deadline - started })
      timer = set(expire, compactBudgetMs.exercise)
    },
    finish() {
      assertOnTime(now())
      assert.equal(phase, 'exercise')
    },
    recordFailure() {
      budget.failure ??= { phase, lastCompletedStage: budget.expired?.lastCompletedStage ?? report.stages.at(-1)?.name ?? null }
    },
    stop() { clear(timer) },
  }
}
export function assertM2Input(before, after) {
  assert.equal(after.level, 2)
  assert.equal(after.sameScene, true)
  assert.deepEqual(after.selected, before.selected, 'Pointer/camera inputs must not select units')
  assert.deepEqual(after.orders, before.orders, 'Pointer/camera inputs must not issue orders')
  assert.equal(after.turn, before.turn, 'Paused diagnostic must preserve the simulation turn')
}

export async function finishM2Functional({
  context,
  report,
  output,
  failure,
  fileName = 'm2-pointer-f8.json',
}) {
  try {
    await context.close()
    report.contextClosed = true
  } catch (error) {
    report.errors.push(String(error))
  }
  report.status = failure || report.errors.length || report.timedOut ? 'failed' : 'passed'
  if (failure) report.failure = { message: String(failure), stack: failure.stack }
  writeFileSync(resolve(output, fileName), JSON.stringify(report, null, 2))
  assert.equal(report.status, 'passed', 'M2 functional scenario failed; see receipt')
  return report
}

export const m2RouteReady = ({ x, y, world }) => {
  const s = window.testSceneRef.current,
    t = s.tooltipInput
  const worldRoute = ['world', 'unmapped-cell', 'unmapped-object'].includes(t?.route)
  if (!world) return s.pointerScreen === null && !worldRoute
  return (
    s.pointerScreen?.clientX === x &&
    s.pointerScreen?.clientY === y &&
    t?.pointer?.clientX === x &&
    t?.pointer?.clientY === y &&
    worldRoute &&
    Number.isInteger(t.cell) &&
    t.cell >= 0 &&
    t.cell <= 0xfefe &&
    (t.cell & ~0xfefe) === 0
  )
}

export function m2RectanglesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

export function m2ViewReady(preset) {
  const s = window.testSceneRef.current
  return (
    s.viewPreset === preset &&
    s.viewTransition === null &&
    !s.overviewActive &&
    JSON.stringify(s.view.config) === JSON.stringify(s.currentPreset()) &&
    s.view.projection.width === Math.max(1, Math.round(s.container.clientWidth)) &&
    s.view.projection.height === Math.max(1, Math.round(s.container.clientHeight))
  )
}

export function m2HudPoint() {
  const hud = document.querySelector('.native-hud')
  if (!hud) throw new Error('Native HUD missing')
  const r = hud.getBoundingClientRect()
  const x = Math.floor((Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2)
  const y = Math.floor((Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2)
  if (
    !(x > r.left && x < r.right && y > r.top && y < r.bottom) ||
    document.elementFromPoint(x, y)?.closest('.native-hud') !== hud
  )
    throw new Error('Measured HUD point is not owned by native HUD')
  return { x, y, left: r.left, right: r.right, top: r.top, bottom: r.bottom }
}

export function m2SamplesReady() {
  const text = document.querySelector('.fps-graph [data-metric="window"]')?.textContent
  return /^[1-9]\d* \/ 240 samples$/.test(text ?? '')
}

export function m2LoadReady() {
  const button = document.querySelector(
    'nav[aria-label="Main menu choices"] button[aria-label="Load Game"]'
  )
  return button?.getAttribute('aria-disabled') === 'false'
}

export function m2StartupReady() {
  const world = window.testStore.getWorld()
  const button = document.querySelector('button.skip-introduction')
  const skipVisible =
    !!button &&
    button.getClientRects().length > 0 &&
    getComputedStyle(button).visibility !== 'hidden' &&
    !button.disabled
  if (world.inputMask && !skipVisible) return false
  return {
    action: world.inputMask ? 'skip' : 'ready',
    inputMask: world.inputMask,
    flybyFlags: world.flyby.flags,
    level: world.outcome.level,
    skipVisible,
  }
}

export function m2SummaryPointerReady(serial) {
  const scene = window.testSceneRef.current, sample = scene.tooltipInput
  return !scene.messageModal && sample?.route === 'message' &&
    scene.world.messages.slots[sample.message - 1]?.serial === serial
}

export function m2SummarySettled(readDetails = false) {
  const message = window.testStore.getWorld().messages.slots.find(entry => entry?.stringId === 641)
  if (!message || !(message.flags & 0x40000) || (message.flags & 0x20000)) return false
  if (!readDetails) return true
  const details = document.querySelector(`.campaign-messages details[data-message-serial="${message.serial}"]`)
  return details && { serial: message.serial, open: details.open === true }
}

export function m2AuthoredMessageReady(expectedText) {
  const scene = window.testSceneRef.current, world = window.testStore.getWorld()
  if (scene !== window.testScene || scene?.world !== world || !scene.renderer.domElement.isConnected ||
    world.outcome.level !== 2 || world.status !== 'playing' || !world.paused || !scene.messageModal || world.inputMask) return false
  const message = world.messages.slots.find(message => message?.stringId === 641)
  if (!message || !(message.flags & 0x40000) || (message.flags & 0x20000)) return false
  const details = document.querySelector(`.campaign-messages details[data-message-serial="${message.serial}"]`),
    paragraph = details?.querySelector('div > p')
  if (!details?.open || !paragraph?.getClientRects().length ||
    getComputedStyle(paragraph).visibility !== 'visible' || paragraph.textContent !== expectedText) return false
  return { turn: world.turn, serial: message.serial, stringId: message.stringId,
    flags: message.flags, position: message.position, text: paragraph.textContent, open: details.open }
}

// Paused reopens normally satisfy both read-only predicates on the first read.
// If the message is still moving or opening, poll the exact same predicate.
async function readM2WhenReady(page, predicate, arg) {
  const current = await page.evaluate(predicate, arg)
  if (current) return current
  const ready = await page.waitForFunction(predicate, arg)
  try {
    return await ready.jsonValue()
  } finally {
    await ready.dispose()
  }
}

// Only the repeated, paused F8 toggles have a previously verified message.
// Use a real mouse click at its stable, unobstructed center. Let Playwright
// handle scrolling and retries whenever that point cannot be established.
export async function m2PausedSummaryPoint({ serial, turn }) {
  const selector = `.campaign-messages details[data-message-serial="${serial}"] > summary`
  const summaries = document.querySelectorAll(selector)
  if (summaries.length !== 1) return null
  const summary = summaries[0]
  const before = summary.getBoundingClientRect()
  await new Promise(resolve => requestAnimationFrame(resolve))
  const scene = window.testSceneRef.current, world = window.testStore.getWorld()
  if (!scene || scene !== window.testScene || scene.world !== world || !world.paused ||
    world.turn !== turn || world.inputMask || scene.messageModal) return null
  const { x, y, width, height } = summary.getBoundingClientRect()
  if (x !== before.x || y !== before.y || width !== before.width || height !== before.height ||
    width <= 0 || height <= 0 || !summary.isConnected || summary.parentElement.open ||
    summary.closest('[inert], [aria-disabled="true"]') || getComputedStyle(summary).visibility !== 'visible') return null
  const point = { x: x + width / 2, y: y + height / 2 }
  return summary.contains(document.elementFromPoint(point.x, point.y)) ? point : null
}

// Observe the actual authored modal, separately from subsequent world-input tests.
// Closing and reopening use the shipped summary; no message or pause state is forced.
export async function openM2AuthoredMessage(page, pausedMessage) {
  // The first bounce (0x80000) can expose the summary while it still moves.
  // Opening it now pauses motion before the required settled frame.
  const { serial, open } = await readM2WhenReady(page, m2SummarySettled, true)
  if (pausedMessage) assert.equal(serial, pausedMessage.serial, 'Keep the original paused message')
  const detail = page.locator(`.campaign-messages details[data-message-serial="${serial}"]`)
  // Click already waits for visible/actionable summary; the predicate below also
  // requires actual visible text when the same box is already open.
  if (!open) {
    const point = pausedMessage && await page.evaluate(m2PausedSummaryPoint, pausedMessage)
    if (point) await page.mouse.click(point.x, point.y)
    else await detail.locator('summary').click()
  }
  const witness = await readM2WhenReady(page, m2AuthoredMessageReady, originalMessages.messages[102].text)
  assert.equal(witness.serial, serial, 'Reopen the same authored message, never a replacement')
  return witness
}

// Native modal Enter closes the box without waiting for moving screen geometry.
// This is an actual keyboard event through the public modal owner, not DOM mutation.
export async function closeM2AuthoredMessage(page) {
  if (await page.locator('.campaign-messages details[open]').count())
    await page.keyboard.press('Enter')
  await page.waitForFunction(() => !window.testScene.messageModal && !document.querySelector('.campaign-messages details[open]'))
}

// Compact and expanded each use a fresh context. Only the compact episode
// separates startup from exercise; the shared browser cap is unchanged.
export async function runCompactDiagnosticEpisodes({ report, ...options }, runEpisode = runM2Functional) {
  report.compactMessageLayout = await runEpisode({ ...options, compactMessages: true })
  report.pickingPathReadout = await runEpisode({ ...options, pickingPaths: true })
}

export default async function runM2Functional({ browser, url, output, fixture, compactMessages = false, pickingPaths = false, campaignCallbacks = false }) {
  assert.ok([compactMessages, pickingPaths, campaignCallbacks].filter(Boolean).length <= 1, 'Diagnostic episodes must have independent contexts')
  const scenario = campaignCallbacks ? 'campaign-message-ownership' : pickingPaths ? 'picking-path-readout' : compactMessages ? 'compact-message-layout' : 'm2-pointer-f8'
  // Functional admission does not need to render the largest capture continuously.
  // Keep all explicit viewport proofs below and the other episodes unchanged.
  const admissionViewport = pickingPaths || campaignCallbacks
    ? { width: 1440, height: 1000 }
    : { width: 1280, height: 720 }
  const context = await browser.newContext({
    viewport: admissionViewport,
    deviceScaleFactor: 1,
  })
  const report = {
    status: 'running',
    scenario,
    admissionViewport,
    setup: fixture.receipt,
    errors: [],
    samples: [],
    stages: [],
    limits: [
      'Test-only imported M2 checkpoint, not campaign progression/unlock proof',
      compactMessages || pickingPaths
        ? 'Paused compact message/F8 layout and public HUD preference coverage, not performance acceptance'
        : 'Paused functional pointer/camera/F8 coverage, not timing, hardware FPS or responsiveness acceptance',
      'Seam crossing and hidden-tab transition not covered; actual reached camera states recorded',
    ],
  }
  let failure, timer
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => report.errors.push(String(e)))
  page.on('console', m => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  page.on('crash', () => report.errors.push('Page crashed'))
  const started = performance.now()
  const stage = name => report.stages.push({ name, elapsedMs: performance.now() - started })
  stage('start')
  const compactBudget = compactMessages
    ? startCompactBudget({ report, stage, close: () => context.close(), started })
    : null
  if (!compactBudget) {
    timer = setTimeout(() => {
      stage('deadline')
      report.timedOut = true
      void context.close().catch(() => {})
    }, m2FunctionalLimitMs)
  }
  try {
    // Only test setup writes storage. This context is new, has no user data/profile,
    // and closes at termination. The identical codec preserves structured values.
    await page.addInitScript({
      content: `window.m2CheckpointCodec = ${checkpointCodec.toString()};`,
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    stage('home-open')
    // The codec graph is already lossless JSON-safe tagged data. Transfer its
    // complete JSON text instead of expanding every numeric node through the
    // browser protocol serializer; keep full structural equality at both boundaries.
    const readbackJson = await page.evaluate(async transferJson => {
      const transfer = JSON.parse(transferJson)
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('populous-new-dawn', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('checkpoints')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => resolve(request.result)
      })
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction('checkpoints', 'readwrite')
          tx.objectStore('checkpoints').put(window.m2CheckpointCodec(transfer, true), 'latest')
          tx.oncomplete = resolve
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        })
        return await new Promise((resolve, reject) => {
          const tx = db.transaction('checkpoints', 'readonly')
          let value
          const request = tx.objectStore('checkpoints').get('latest')
          request.onsuccess = () => {
            value = request.result
          }
          tx.oncomplete = () => resolve(JSON.stringify(window.m2CheckpointCodec(value)))
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        })
      } finally {
        db.close()
      }
    }, JSON.stringify(fixture.transfer))
    const readback = JSON.parse(readbackJson)
    assert.deepEqual(
      readback,
      fixture.transfer,
      'Committed IDB preserves entire structured checkpoint'
    )
    stage('idb-readback-matched')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForStartupMenu(page)
    const load = page
      .getByRole('dialog', { name: 'Main menu', exact: true })
      .getByRole('button', { name: 'Load Game', exact: true })
    await load.waitFor({ state: 'visible' })
    await page.waitForFunction(m2LoadReady)
    await page.evaluate(() => {
      const main = document.querySelector('main')
      let fiber = main[Object.keys(main).find(key => key.startsWith('__reactFiber'))],
        store
      for (; fiber && !store; fiber = fiber.return)
        for (let hook = fiber.memoizedState; hook; hook = hook.next)
          if (hook.memoizedState?.getWorld && hook.memoizedState?.subscribe) {
            store = hook.memoizedState
            break
          }
      if (!store) throw Error('Store unavailable before public Load')
      const before = store.getWorld()
      window.m2LoadBoundary = null
      window.m2LoadError = null
      const unsubscribe = store.subscribe(() => {
        if (store.getWorld() === before) return
        try {
          window.m2LoadBoundary = JSON.stringify(window.m2CheckpointCodec(store.getWorld()))
        } catch (error) {
          window.m2LoadError = String(error)
        } finally {
          unsubscribe()
        }
      })
    })
    stage('public-load-ready')
    await load.click()
    assert.equal(await page.evaluate(() => window.m2LoadError), null)
    assert.deepEqual(
      JSON.parse(await page.evaluate(() => window.m2LoadBoundary)),
      fixture.expected,
      'Exact full post-migration world at public Load boundary'
    )
    report.loadBoundaryMatched = true
    stage('load-boundary-matched')
    if (compactMessages || pickingPaths || campaignCallbacks)
      report.introViewport = await setCampaignViewport(page)
    await bindGame(page)
    stage('scene-bound')
    // Scene binding can precede the campaign script's first flyby and React's
    // public Skip control. Wait for an actionable state, never sample once.
    const startup = await page.waitForFunction(m2StartupReady)
    report.startup = await startup.jsonValue()
    await startup.dispose()
    assert.equal(report.startup.level, 2)
    await settleOpeningMessages(page)
    stage('introduction-ready')
    // Admit the compact viewport through its shipped public notice before the
    // paused no-orders baseline: Continue intentionally resumes the simulation.
    await page.setViewportSize({ width: 640, height: 480 })
    const desktopNotice = page.locator('.desktop-recommendation')
    await desktopNotice.waitFor({ state: 'visible' })
    await desktopNotice.getByRole('button', { name: /^Continue anyway/ }).click()
    await desktopNotice.waitFor({ state: 'hidden' })
    report.compactNoticeDismissed = true
    stage('compact-admitted')
    // Both diagnostic episodes exercise compact controls first. The pointer
    // and campaign callback episodes still need their desktop coordinates.
    if (!compactMessages && !pickingPaths) await page.setViewportSize(admissionViewport)
    // An open authored box owns pause and blocks world input. Witness its real
    // visible text first, then close it before establishing the input baseline.
    report.authoredMessageReady = await openM2AuthoredMessage(page)
    stage('authored-message-ready')
    await closeM2AuthoredMessage(page)
    await page.waitForFunction(() => !window.testScene.messageModal && !window.testStore.getWorld().inputMask)
    if (compactMessages) report.hutRefusal = await showHutRefusal(page)
    await page.getByRole('button', { name: 'Pause game', exact: true }).click()
    await page.waitForFunction(() => window.testStore.getWorld().paused)
    if (compactMessages) stage('compact-paused')
    if (compactMessages || pickingPaths || campaignCallbacks) {
      const reopened = await openM2AuthoredMessage(page)
      assert.equal(reopened.serial, report.authoredMessageReady.serial)
      report.pausedAuthoredMessage = reopened
    }
    const observe = () =>
      page.evaluate(() => {
        const s = window.testSceneRef.current,
          w = window.testStore.getWorld(),
          canvas = s.renderer.domElement
        const gl = s.renderer.getContext(),
          debug = gl.getExtension('WEBGL_debug_renderer_info')
        return {
          level: w.outcome.level,
          turn: w.turn,
          paused: w.paused,
          sameScene: s === window.testScene && s.world === w && canvas.isConnected,
          selected: [...w.selected],
          orders: w.units.map(u => [
            u.id,
            u.target,
            u.work,
            u.tree,
            u.guard,
            u.path.map(p => [p.x, p.z]),
          ]),
          pointerScreen: s.pointerScreen ? { ...s.pointerScreen } : null,
          hover: s.hoveredObject,
          tooltip: s.tooltipInput
            ? {
                route: s.tooltipInput.route,
                cell: s.tooltipInput.cell,
                picked: s.tooltipInput.picked,
                pointer: s.tooltipInput.pointer,
              }
            : null,
          camera: {
            position: { ...s.cameraPosition },
            bearing: s.cameraBearing,
            zoom: s.viewZoom,
            preset: s.viewPreset,
            transitionRemaining: s.viewTransition?.remaining ?? null,
            config: s.view.config,
            targetConfig: s.currentPreset(),
            projectionSize: [s.view.projection.width, s.view.projection.height],
            viewPoint: { ...s.viewPoint },
          },
          renderer: debug
            ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
            : gl.getParameter(gl.RENDERER),
          webgl: gl.getParameter(gl.VERSION),
          viewport: [innerWidth, innerHeight],
          dpr: devicePixelRatio,
        }
      })
    if (compactMessages) {
      stage('compact-message-reopened')
      report.guardKeyFeedback = {}
      await prepareCompactFeedback(page, observe, report.guardKeyFeedback)
      stage('public-feedback-ready')
    }
    report.before = await observe()
    stage('paused-baseline')
    assert.equal(report.before.level, 2)
    assert.match(report.before.webgl, /WebGL 2/)
    if (compactMessages || pickingPaths) {
      assert.deepEqual(report.before.viewport, [640, 480], 'Keep the admitted compact viewport')
      assert.equal(report.before.sameScene, true)
      assert.equal(report.before.turn, report.pausedAuthoredMessage.turn)
    }
    if (compactBudget) {
      assert.equal(report.before.paused, true, 'Compact layout exercise must begin from a real paused baseline')
      compactBudget.enterExercise()
    }
    if (campaignCallbacks) {
      assert.deepEqual(report.before.viewport, [admissionViewport.width, admissionViewport.height])
      const { checkCampaignMessageOwnership } = await import('./campaign-message-ownership.mjs')
      report.campaignMessageOwnership = {}
      await checkCampaignMessageOwnership({ page, admissionViewport, output, stage, report: report.campaignMessageOwnership, messageReady: m2AuthoredMessageReady, expectedText: originalMessages.messages[102].text })
    } else if (pickingPaths) {
      const { checkExpandedPickingPaths } = await import('./compact-message-layout.mjs')
      report.pickingPaths = {}
      await checkExpandedPickingPaths({ page, output, stage, report: report.pickingPaths })
    } else if (compactMessages) {
      const { checkCompactMessages } = await import('./compact-message-layout.mjs')
      report.compactMessages = { cases: [] }
      await checkCompactMessages({ page, output, stage, report: report.compactMessages, baseline: report.pausedAuthoredMessage })
      report.after = await observe()
      assertM2Input(report.before, report.after)
      assert.equal(report.after.paused, true)
      stage('compact-world-preserved')
      compactBudget.finish()
    } else {
      const graph = page.locator('.fps-graph')
      await graph.waitFor({ state: 'hidden' })
      await page.keyboard.press('F8')
      await graph.waitFor({ state: 'visible' })
      assert.match(await graph.innerText(), /Pointer \+ tooltip CPU/)
      assert.match(await graph.innerText(), /CPU excludes overlay\/GPU\. Async GPU: export only/)
      assert.equal(await graph.evaluate(el => getComputedStyle(el).pointerEvents), 'none')
      const moveAndObserve = async (x, y, world) => {
        await page.mouse.move(x, y)
        await page.waitForFunction(m2RouteReady, { x, y, world })
        const state = await observe()
        assertM2Input(report.before, state)
        return state
      }
      const moveToHud = async () => {
        const point = await page.evaluate(m2HudPoint)
        report.hudPoints ??= []
        report.hudPoints.push(point)
        return moveAndObserve(point.x, point.y, false)
      }
      // Replace one arbitrary ground pixel with a rendered native person hit.
      const nativeTarget = await page.evaluate(m2NativePointerTarget)
      assert.ok(nativeTarget, 'bounded rendered-person target must be available')
      report.nativePointerTarget = nativeTarget
      // Pause gives an exact no-orders witness while ordinary RAF still drives picks.
      for (const [x, y, world] of [
        [nativeTarget.x, nativeTarget.y, true],
        [null, null, false],
        [900, 400, true],
      ]) {
        report.samples.push(world ? await moveAndObserve(x, y, true) : await moveToHud())
      }
      stage('initial-pointer-routes-matched')
      // All four explicit layout captures below remain required, including 1440.
      // Avoid an extra admission-only PNG inside the bounded functional episode.
      const beforeCamera = await observe()
      report.cameraBefore = beforeCamera
      assert.equal(beforeCamera.camera.preset, 0, 'Loaded ground view begins at normal preset')
      for (const key of ['ArrowRight', 'w']) {
        await page.keyboard.down(key)
        await page.waitForTimeout(250)
        await page.keyboard.up(key)
      }
      await page.keyboard.press('-')
      report.cameraRequested = await observe()
      await page.waitForFunction(m2ViewReady, 2)
      report.cameraAfter = await observe()
      stage('camera-reached')
      assertM2Input(report.before, report.cameraAfter)
      assert.notEqual(
        report.cameraAfter.camera.position.angle,
        beforeCamera.camera.position.angle,
        'Public rotation changed angle'
      )
      assert.notDeepEqual(
        [report.cameraAfter.camera.position.x, report.cameraAfter.camera.position.y],
        [beforeCamera.camera.position.x, beforeCamera.camera.position.y],
        'Public pan changed coordinates'
      )
      assert.equal(report.cameraAfter.camera.preset, 2, 'Public zoom reached bird’s-eye preset')
      assert.equal(report.cameraAfter.camera.transitionRemaining, null)
      assert.deepEqual(report.cameraAfter.camera.config, report.cameraAfter.camera.targetConfig)
      assert.notDeepEqual(
        report.cameraAfter.camera.config,
        beforeCamera.camera.config,
        'Public zoom changed actual rendered camera configuration'
      )
      for (const [width, height] of [
        [640, 480],
        [900, 360],
        [1280, 720],
        [1440, 1000],
      ]) {
        await page.setViewportSize({ width, height })
        await page.evaluate(
          () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        )
        await page.waitForFunction(m2ViewReady, 2)
        if (width === 640 || width === 1280) {
          report.exports ??= []
          report.exports.push(await checkFrameExport({ page, output, keyboard: width === 1280 }))
          stage(`export-${width}-verified`)
        }
        const visibleMessage = await openM2AuthoredMessage(page)
        assert.equal(visibleMessage.serial, report.authoredMessageReady.serial)
        const layout = await graph.evaluate(m2DiagnosticLayout)
        report.layouts ??= []
        report.layouts.push({ viewport: [width, height], ...layout })
        assertM2DiagnosticLayout(layout, width, height)
        await page.screenshot({ path: resolve(output, `m2-pointer-${width}.png`) })
        stage(`viewport-${width}x${height}-captured`)
        await closeM2AuthoredMessage(page)
        const routed = await moveAndObserve(width - 60, height - 100, true)
        const sidebar = await moveToHud()
        report.samples.push({ viewport: [width, height], layout, routed, sidebar })
        stage(`viewport-${width}x${height}-asserted`)
      }
      await page.keyboard.press('F8')
      await graph.waitFor({ state: 'hidden' })
      await page.evaluate(() => {
        window.m2ResetWindow = null
        const observer = new MutationObserver(() => {
          const graph = document.querySelector('.fps-graph')
          if (!graph) return
          window.m2ResetWindow = graph.querySelector('[data-metric="window"]').textContent
          observer.disconnect()
        })
        observer.observe(document.body, { childList: true, subtree: true })
      })
      await page.keyboard.press('F8')
      await graph.waitFor({ state: 'visible' })
      report.resetWindow = await page.evaluate(() => window.m2ResetWindow)
      assert.equal(
        report.resetWindow,
        '0 samples',
        'New F8 overlay begins with an empty window before RAF'
      )
      report.after = await observe()
      stage('f8-reset-matched')
      assertM2Input(report.before, report.after)
      await page.getByRole('button', { name: 'Resume game', exact: true }).click()
      await page.waitForFunction(
        turn => window.testStore.getWorld().turn > turn,
        report.before.turn
      )
      await page.waitForFunction(m2SamplesReady)
      report.resumed = await observe()
      stage('resumed')
      await page.getByRole('button', { name: 'Game settings', exact: true }).click()
      await page.locator('dialog[data-original-pause-menu]').waitFor({ state: 'visible' })
      await page.waitForFunction(() =>
        document.querySelector('.fps-graph [data-metric="state"]')?.textContent.startsWith('Menu')
      )
      report.menu = await observe()
      await page.keyboard.press('Escape')
      await page.locator('dialog[data-original-pause-menu]').waitFor({ state: 'hidden' })
      await page.waitForFunction(() => !window.testStore.getWorld().paused)
      report.returned = await observe()
      stage('menu-returned')
      assert.equal(report.returned.level, 2)
      assert.equal(report.returned.sameScene, true)
    }
  } catch (error) {
    failure = error
    compactBudget?.recordFailure()
    try {
      report.failureState = await page.evaluate(() => {
        const w = window.testStore?.getWorld(),
          button = document.querySelector('button.skip-introduction')
        return {
          level: w?.outcome.level,
          turn: w?.turn,
          inputMask: w?.inputMask,
          flybyFlags: w?.flyby.flags,
          paused: w?.paused,
          camera: window.testSceneRef?.current && {
            preset: window.testSceneRef.current.viewPreset,
            zoom: window.testSceneRef.current.viewZoom,
            position: window.testSceneRef.current.cameraPosition,
            transitionRemaining: window.testSceneRef.current.viewTransition?.remaining ?? null,
            config: window.testSceneRef.current.view.config,
          },
          skipVisible: !!button && button.getClientRects().length > 0,
          skipText: button?.textContent,
          body: document.body.innerText.slice(0, 2000),
        }
      })
    } catch (diagnosticError) {
      report.diagnosticError = String(diagnosticError)
    }
    try {
      await page.screenshot({
        path: resolve(
          output,
          campaignCallbacks ? 'campaign-message-ownership-failure.png' : pickingPaths ? 'picking-path-failure.png' : compactMessages ? 'compact-message-failure.png' : 'm2-pointer-failure.png'
        ),
        timeout: 3000,
      })
    } catch {
      // A closed deadline context may prevent capture; preserve the original failure.
    }
  } finally {
    compactBudget?.stop()
    clearTimeout(timer)
  }
  return finishM2Functional({
    context,
    report,
    output,
    failure,
    fileName: `${scenario}.json`,
  })
}

// Obtain a real refusal while time can still advance. The paused compact
// checks then verify that ignored input and an empty G preserve it.
export async function showHutRefusal(page) {
  const snapshot = () =>
    page.evaluate(() => {
      const w = globalThis.testStore.getWorld()
      return {
        selected: [...w.selected],
        buildings: w.buildings.filter(b => b.team === 'blue').map(b => b.id),
        mode: w.mode,
        message: w.message,
        until: w.messageUntil,
        turn: w.turn,
      }
    })
  const before = await snapshot()
  await page.keyboard.press('Shift+Insert')
  await page.getByRole('button', { name: 'Hut, 3 wood', exact: true }).click()
  await page.waitForFunction(() => globalThis.testScene.world.mode === 'hut')
  const candidates = await page.evaluate(() => {
    const s = globalThis.testScene,
      canvas = s.renderer.domElement,
      r = canvas.getBoundingClientRect()
    const targets = [...s.world.buildings, ...s.world.units.filter(u => u.kind === 'shaman')]
    return targets
      .filter(b => b.team === 'blue')
      .map(b => {
        const v = s.screen(b)
        return {
          x: Math.round(r.left + ((1 + v.x) * r.width) / 2),
          y: Math.round(r.top + ((1 - v.y) * r.height) / 2),
        }
      })
      .filter(({ x, y }) => document.elementFromPoint(x, y) === canvas)
  })
  let rejected
  for (const point of candidates) {
    await page.mouse.move(point.x, point.y)
    const blocked = await page.evaluate(async () => {
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
      const s = globalThis.testScene
      return s.cursor.visible && s.cursor.userData.invalid
    })
    if (blocked) {
      rejected = point
      break
    }
  }
  assert.ok(rejected, 'A visible, invalid Hut preview is required before clicking')
  await page.mouse.click(rejected.x, rejected.y)
  await page.waitForFunction(() => {
    const world = globalThis.testStore.getWorld()
    return (
      world.mode === 'hut' &&
      world.messageUntil > world.time &&
      document.querySelector('.world-message')?.textContent.includes(world.message)
    )
  })
  const refusal = await snapshot()
  assert.match(
    refusal.message,
    /^(Leave room around the other buildings and their entrances\.|Leave the reincarnation site clear\.|The whole building needs dry land, including its fence and doorway\.|Leave the worship site clear\.|This slope is too steep\. Choose a level building site\.)$/
  )
  assert.ok(refusal.until > before.until)
  await page.keyboard.press('Home')
  const after = await snapshot()
  assert.equal(after.mode, null)
  assert.deepEqual(after.selected, before.selected)
  assert.deepEqual(after.buildings, before.buildings)
  return { before, rejected, refusal, after }
}

// Campaign panels intentionally own keyboard input while open. Temporarily close
// them through public summaries, issue G with only the default Shaman selected
// (or no selection) and no existing guards, then
// restore the same authored panels before establishing the scenario baseline.
export async function prepareCompactFeedback(page, observe, guardKeyFeedback) {
  const panels = []
  for (const panel of await page.locator('.campaign-messages details[open]').all()) {
    const serial = await panel.getAttribute('data-message-serial')
    assert.match(serial, /^\d+$/, 'Authored panel must have a stable message identity')
    panels.push(page.locator(`.campaign-messages details[data-message-serial="${serial}"]`))
  }
  const texts = []
  for (const panel of panels) {
    texts.push(await panel.locator('div > p').textContent())
    await panel.locator('summary').click()
  }
  assert.equal(await page.locator('.campaign-messages details[open]').count(), 0)
  // A summary click queues a pointer sample. Include it in both sides of
  // the paused-world comparison instead of racing the next scene frame.
  if (panels.length) {
    const serial = await panels.at(-1).getAttribute('data-message-serial')
    await page.waitForFunction(m2SummaryPointerReady, Number(serial))
  }
  const beforeFeedback = await observe()
  const selection = await page.evaluate(() => {
    const world = window.testStore.getWorld()
    const shaman = world.units.find(unit => unit.team === 'blue' && unit.kind === 'shaman' && !unit.ghost && unit.hp > 0)
    return { shamanId: shaman?.id, selected: [...world.selected] }
  })
  assert.equal(typeof selection.shamanId, 'number', 'Feedback requires the living player Shaman')
  assert.ok(selection.selected.every(id => id === selection.shamanId),
    'Feedback setup accepts only Shaman or empty selection, never follower orders')
  assert.equal(await page.evaluate(() => window.testStore.getWorld().units.some(
    unit => unit.team === 'blue' && unit.native?.state === 10 && unit.native.commandStatus === 30
  )), false, 'Feedback setup must not release existing guard orders')
  assert.equal(await page.evaluate(() => window.testStore.getWorld().paused), true)
  const feedback = () =>
    page.evaluate(() => {
      const w = globalThis.testStore.getWorld()
      return { text: w.message, until: w.messageUntil, serial: w.orderAnnouncementSerial }
    })
  const refusal = await feedback()
  assert.ok(refusal.text && !refusal.serial, 'Start with visible feedback from the rejected Hut')
  if (guardKeyFeedback) await checkIgnoredGuardKeys(page, guardKeyFeedback)
  await page.keyboard.press('g')
  const after = await feedback()
  assert.equal(after.text, refusal.text, 'An empty G must leave an active refusal alone')
  assert.equal(after.until, refusal.until)
  assert.equal(after.serial, refusal.serial)
  await page.waitForFunction(() => {
    const world = window.testStore.getWorld()
    return (
      world.paused &&
      world.messageUntil > world.time &&
      [...document.querySelectorAll('.world-message')].some(node =>
        node.textContent.includes(world.message)
      )
    )
  })
  assert.deepEqual(await observe(), beforeFeedback, 'Public feedback setup preserves world orders and the paused scene')
  if (guardKeyFeedback) guardKeyFeedback.afterFreshPress = after
  for (const [index, panel] of panels.entries()) {
    await panel.locator('summary').click()
    assert.notEqual(await panel.getAttribute('open'), null)
    assert.equal(await panel.locator('div > p').textContent(), texts[index])
  }
  assert.equal(await page.locator('.campaign-messages details[open]').count(), panels.length)
}

// Check the exact Shift/held key sequence against the paused authored M2.
// The real-recipient guard replay separately distinguishes a fresh press.
export async function checkIgnoredGuardKeys(page, report, level = 2) {
  const feedback = 'Your followers stop guarding your shaman.'
  const observer = await page.evaluateHandle(() => {
    const events = []
    const read = () => {
      const w = window.testStore.getWorld(), scene = window.testSceneRef.current
      return {
        current: scene?.world === w, paused: w.paused, level: w.outcome.level,
        message: w.message,
        messageUntil: w.messageUntil,
        serial: w.orderAnnouncementSerial,
        selected: [...w.selected],
        guardOrders: w.units.filter(unit => unit.team === 'blue').map(unit => {
          const p = unit.native
          return [unit.id, p?.immediateCommand ?? 0, [...(p?.commands ?? [])], p?.commandStatus ?? 0]
        }),
      }
    }
    const observe = e => {
      if (e.code === 'KeyG') events.push({
        type: e.type, code: e.code, key: e.key, trusted: e.isTrusted, shift: e.shiftKey, repeat: e.repeat,
      })
    }
    window.addEventListener('keydown', observe, true)
    window.addEventListener('keyup', observe, true)
    return { read, events, close() {
      window.removeEventListener('keydown', observe, true)
      window.removeEventListener('keyup', observe, true)
    } }
  })
  const read = () => observer.evaluate(({ read }) => read())
  try {
    const before = await read()
    assert.equal(before.current && before.paused && before.level === level, true)
    assert.notEqual(before.message, feedback, 'Fresh authored feedback must not be pre-existing')
    await page.keyboard.down('Shift')
    try {
      try { await page.keyboard.down('g') }
      finally { await page.keyboard.up('Shift') }
      const afterShift = await read()
      // G is still down: second down is browser autorepeat, not a second press.
      await page.keyboard.down('g')
      const afterRepeat = await read()
      Object.assign(report, { before, afterShift, afterRepeat })
    } finally {
      await page.keyboard.up('g')
    }
    report.events = await observer.evaluate(({ events }) => events)
    assert.deepEqual(report.events.map(e => [e.type, e.code, e.key.toLowerCase(), e.trusted, e.shift, e.repeat]), [
      ['keydown', 'KeyG', 'g', true, true, false],
      ['keydown', 'KeyG', 'g', true, false, true],
      ['keyup', 'KeyG', 'g', true, false, false],
    ])
    assert.deepEqual(report.afterShift, before, 'Shift+G must not dispatch guard or feedback')
    assert.deepEqual(report.afterRepeat, before, 'Held unmodified G must not dispatch guard or feedback')
  } finally {
    try { await observer.evaluate(({ close }) => close()) }
    finally { await observer.dispose() }
  }
}

// Shared read-only DOM witness for pointer and compact-preference episodes.
export function m2DiagnosticLayout(el) {
  const r = el.getBoundingClientRect()
  const badge = document.querySelector('[data-original-pause-status]')
  const b = badge?.getBoundingClientRect()
  const resume = document.querySelector('button[aria-label="Resume game"]')
  const resumeBounds = resume?.getBoundingClientRect()
  const exportButton = el.querySelector('.fps-export')
  const exportStatus = el.querySelector('[data-metric="export-status"]')
  const fits = node => {
    const bounds = node?.getBoundingClientRect()
    return (
      !!bounds &&
      bounds.left >= r.left &&
      bounds.right <= r.right &&
      bounds.top >= r.top &&
      bounds.bottom <= r.bottom &&
      node.scrollWidth <= node.clientWidth &&
      node.scrollHeight <= node.clientHeight
    )
  }
  const e = exportButton?.getBoundingClientRect()
  return {
    exportFits: fits(exportButton) && fits(exportStatus),
    exportActionable:
      !!e &&
      !exportButton.disabled &&
      document.elementFromPoint((e.left + e.right) / 2, (e.top + e.bottom) / 2) === exportButton,
    pause: b && { left: b.left, top: b.top, right: b.right, bottom: b.bottom },
    pauseActionable:
      !!resume && !resume.disabled && !!resumeBounds &&
      document.elementFromPoint(
        (resumeBounds.left + resumeBounds.right) / 2,
        (resumeBounds.top + resumeBounds.bottom) / 2
      )?.closest('button') === resume,
    pauseText: badge?.getAttribute('aria-label'),
    pausePointerEvents: badge && getComputedStyle(badge).pointerEvents,
    pointerTail: el.querySelector('[data-metric="pointer-tail"]')?.textContent,
    campaignPanels: [...document.querySelectorAll('.campaign-messages details[open]>div')]
      .filter(
        node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden'
      )
      .map(node => {
        const r = node.getBoundingClientRect()
        const close = node.querySelector('button[aria-label="Dismiss campaign message"]')
        const c = close?.getBoundingClientRect()
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          text: node.querySelector('p')?.textContent,
          contentFits:
            node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight,
          closeActionable:
            !!close &&
            !close.disabled &&
            !!c &&
            document.elementFromPoint((c.left + c.right) / 2, (c.top + c.bottom) / 2) === close,
        }
      }),
    interactiveUi: [
      ...document.querySelectorAll(
        '.native-hud,.top-actions,.campaign-messages summary,.campaign-messages details[open]>div'
      ),
    ]
      .filter(
        node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden'
      )
      .map(node => {
        const r = node.getBoundingClientRect()
        return {
          name: node.className || node.tagName,
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
        }
      }),
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
    overflow: document.documentElement.scrollWidth > innerWidth,
    events: getComputedStyle(el).pointerEvents,
    rowsFit: [...el.querySelectorAll('dl > div')].every(row => {
      // Optional picking rows remain in the DOM while explicitly collapsed.
      // Do not skip other hidden rows: mandatory diagnostics must still fit.
      if (row.closest('.fps-picking[hidden]')) return true
      const bounds = row.getBoundingClientRect()
      return (
        bounds.left >= r.left &&
        bounds.right <= r.right &&
        bounds.top >= r.top &&
        bounds.bottom <= r.bottom &&
        row.scrollWidth <= row.clientWidth
      )
    }),
  }
}

export function assertM2DiagnosticLayout(layout, width, height) {
  assert.ok(layout.left >= 0 && layout.top >= 0 && layout.right <= width && layout.bottom <= height)
  assert.equal(layout.rowsFit, true, 'Metric rows must fit without horizontal clipping')
  assert.match(
    layout.pointerTail,
    /^\d+\.\d \/ \d+\.\d ms$/,
    'Recent pointer p95 and peak must be visible'
  )
  assert.equal(layout.overflow, false)
  assert.equal(layout.events, 'none')
  assert.equal(layout.exportFits, true, 'Export button and status must fit at every viewport')
  assert.equal(layout.exportActionable, true, 'Export must remain reachable beside campaign text')
  assert.ok(layout.campaignPanels.length > 0, 'Authored open campaign message must be observed')
  for (const panel of layout.campaignPanels) {
    assert.equal(
      m2RectanglesOverlap(layout, panel),
      false,
      'Campaign text must not obscure F8 diagnostics'
    )
    assert.ok(panel.left >= 0 && panel.top >= 0 && panel.right <= width && panel.bottom <= height)
    assert.ok(panel.text?.trim(), 'Campaign text must remain present')
    assert.equal(panel.contentFits, true, 'Campaign text must not be clipped')
    assert.equal(
      panel.closeActionable,
      true,
      'Public campaign message control must remain hit-testable'
    )
  }
  assert.ok(layout.pause, 'Public pause indicator must remain present')
  assert.equal(layout.pauseActionable, true, 'Public resume control must remain hit-testable')
  assert.equal(layout.pauseText, 'Paused')
  assert.ok(Math.abs(layout.pause.right - (width - 2)) <= 0.5, 'Pause stays two pixels from the full viewport right edge')
  assert.ok(Math.abs(layout.pause.bottom - height) <= 0.5, 'Pause stays at the full viewport bottom, including compact feedback layout')
  assert.equal(layout.pausePointerEvents, 'none', 'Native pause status is not a resume button')
  assert.equal(
    m2RectanglesOverlap(layout, layout.pause),
    false,
    'Paused badge must not obscure F8 diagnostics'
  )
  for (const ui of layout.interactiveUi)
    assert.equal(
      m2RectanglesOverlap(layout.pause, ui),
      false,
      `Pause control must not cover interactive UI: ${ui.name}`
    )
}
