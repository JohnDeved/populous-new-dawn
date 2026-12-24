import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { bindGame, settleOpeningMessages } from '../browser-game.mjs'
import { waitForStartupMenu } from '../browser-new-game.mjs'
import { createStageTiming } from './stage-timing.mjs'
import { readCurrentBuildingPanel, assertCurrentBuildingPanel } from './building-panel-precondition.mjs'
import { observeBuildingPanelPointerTarget } from './building-panel-pointer-target.mjs'

// Finite episode liveness headroom, not a gameplay or performance threshold.
// Includes public startup, four held-owner cases and all seven captures; the
// enclosing Tutorial browser still has its unchanged 240-second total cap.
export const buildingPanelIdentityLimitMs = 45000

// Serialized for Playwright. Wait for the ordinary resize observers and renderer
// before supplying the fixture. A different paused world must never qualify.
export function buildingDesktopReady({ scene, world, turn, frame }) {
  if (
    window.testSceneRef.current !== scene ||
    window.testStore.getWorld() !== world ||
    scene.world !== world ||
    !scene.isCurrent() ||
    !world.paused ||
    world.inputMask ||
    world.turn !== turn
  )
    throw Error('Paused building scene changed during desktop restoration')
  const canvas = scene.renderer.domElement
  const shell = document.querySelector('.game-shell')
  return (
    window.innerWidth === 1440 &&
    window.innerHeight === 1000 &&
    Number(getComputedStyle(shell).getPropertyValue('--hud-scale')) === 2 &&
    canvas.isConnected &&
    canvas.width === 1240 &&
    canvas.height === 1000 &&
    scene.renderer.info.render.frame > frame
  )
}

// Serialized for Playwright. Focus the same real button that the locator would
// focus. Resolve and verify it in one task, including on the recycled panel.
export function focusBuildingControl(expiresAt) {
  const { scene, old, panel, building } = window.buildingIdentity
  const current = scene.buildingPanels.get((building ?? old).id)
  const panels = document.querySelectorAll('.tower-panel:not([hidden])')
  if (
    panels.length !== 1 ||
    panels[0] !== current ||
    !current.isConnected ||
    (building && current !== panel)
  )
    throw Error('Expected the current building panel before focus')
  const controls = current.querySelectorAll('.dismantle-control')
  const control = controls[0]
  if (
    controls.length !== 1 ||
    !(control instanceof HTMLButtonElement) ||
    control.disabled ||
    !control.checkVisibility({ visibilityProperty: true }) ||
    !control.getClientRects().length
  )
    throw Error('Expected one visible, enabled dismantle button')
  // The page can have been busy past the caller's deadline. A delayed command
  // must not focus a button after the caller has moved on to diagnostics.
  if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt)
    throw Error('Building control focus exceeded 10s')
  control.focus()
  if (document.activeElement !== control) throw Error('Building control did not receive focus')
}

// Unlike locator actions, evaluate and mouse.move have no default action
// timeout. Share one 10s deadline across observation and dispatch. A late
// observation has no continuation that can send input after the race is lost.
export async function applyBuildingInput(page, action) {
  assert.ok(['initial-focus', 'focus', 'pointer'].includes(action))
  const expiresAt = Date.now() + 10000
  const expired = Error(`Building ${action} input exceeded 10s`)
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(expired), 10000)
  })
  try {
    let target = { x: 10, y: 10 }
    if (action === 'pointer') {
      target = await Promise.race([page.evaluate(observeBuildingPanelPointerTarget), deadline])
      assert.ok(target && Number.isFinite(target.x) && Number.isFinite(target.y),
        'Expected observed pointer coordinates')
    } else {
      await Promise.race([page.evaluate(focusBuildingControl, expiresAt), deadline])
    }
    if (Date.now() >= expiresAt) throw expired
    if (action !== 'initial-focus') {
      await Promise.race([page.mouse.move(target.x, target.y), deadline])
      if (Date.now() >= expiresAt) throw expired
    }
  } finally {
    clearTimeout(timer)
  }
}

// Keep the full Chromium surface and font barrier. Faster lossless PNG encoding
// trades file size for less work between steps. One deadline covers both calls.
export async function captureBuildingDesktop(page, surface) {
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Building desktop capture exceeded 10s')), 10000)
  })
  try {
    const viewport = await Promise.race([
      page.evaluate(async () => {
        await document.fonts.ready
        return [window.innerWidth, window.innerHeight, window.devicePixelRatio]
      }),
      deadline,
    ])
    assert.deepEqual(viewport, [1440, 1000, 1])
    const { data } = await Promise.race([
      surface.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        captureBeyondViewport: false,
        optimizeForSpeed: true,
      }),
      deadline,
    ])
    const bytes = Buffer.from(data, 'base64')
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1440, 1000])
    assert.equal(bytes.subarray(-12).toString('hex'), '0000000049454e44ae426082')
    return bytes
  } finally {
    clearTimeout(timer)
  }
}

export function assertReplacement(report) {
  assert.equal(report.oldHp, 0)
  assert.equal(report.samePanel, true)
  assert.equal(
    report.frameAfter,
    report.frameBefore,
    'Replacement finishes before any rendered frame'
  )
  assert.equal(
    report.personAfter,
    report.personBefore,
    'Old DOM remains untouched until the next paint'
  )
  assert.ok(report.entryTurns > 0 && report.entryTurns <= 300)
  assert.ok(Number.isInteger(report.id) && Number.isInteger(report.person))
}

export function assertCompletion(report) {
  assert.equal(report.hp, 0)
  assert.equal(report.removed, true)
  assert.equal(report.dismantled, true, 'Real worker completion, not deletion')
  assert.equal(report.personAlive, true)
  assert.equal(report.inside, null)
  assert.equal(
    report.recoveredTimber,
    report.expectedTimber,
    'Actual dismantling recovers the building timber'
  )
  assert.ok(report.expectedTimber > 0)
}

export async function finishBuildingPanelIdentity(outcome) {
  const { context, report, output } = outcome
  const failures = Object.hasOwn(outcome, 'failure') ? [outcome.failure] : []
  if (outcome.surface) {
    try {
      await outcome.surface.detach()
    } catch (error) {
      failures.push(error)
    }
  }
  try {
    await context.close()
    report.contextClosed = true
  } catch (error) {
    failures.push(error)
  }
  if (report.timedOut)
    failures.push(Error('Building identity episode exceeded its 45-second bound'))
  if (report.errors.length) failures.push(Error(`Runtime errors: ${JSON.stringify(report.errors)}`))
  report.status = failures.length ? 'failed' : 'passed'
  report.failures = failures.map(error => ({ message: String(error), stack: error?.stack }))
  writeFileSync(
    resolve(output, 'building-panel-identity.json'),
    JSON.stringify(report, null, 2) + '\n'
  )
  if (failures.length)
    throw new AggregateError(failures, 'Building identity episode failed; see receipt')
  return report
}

// Serialized directly by Playwright. This observes eligibility and the next
// ordinary painter submission; it never focuses, paints, or repairs either.
export function readEligibleBuildingHit() {
  const { scene, building } = window.buildingIdentity
  if (building.team !== 'blue' || !scene.visible(building)) return false
  const p = scene.screen(building), rect = scene.renderer.domElement.getBoundingClientRect(),
    cx = rect.left + ((p.x + 1) * rect.width) / 2,
    cy = rect.top + ((1 - p.y) * rect.height) / 2
  for (const dy of [-40, -60, -20, -80, 0, -100, -120, -140, 20, 40, 60])
    for (const dx of [0, -10, 10, -20, 20, -40, 40, -60, 60, -80, 80]) {
      const event = { clientX: cx + dx, clientY: cy + dy }
      if (document.elementFromPoint(event.clientX, event.clientY) === scene.renderer.domElement && scene.picking.pick(event) === building.id)
        return { x: event.clientX, y: event.clientY }
    }
  return false
}

// Two independent transport/input operations, with a full settlement barrier.
// A rejection (including a synchronous throw) stays fatal, and the other owned
// operation must finish before any later pointer/visibility phase can start.
export async function settleBuildingRestorePair(first, second) {
  const results = await Promise.allSettled([
    Promise.resolve().then(first),
    Promise.resolve().then(second),
  ])
  const failures = results.filter(result => result.status === 'rejected').map(result => result.reason)
  if (failures.length) throw new AggregateError(failures, 'Building identity restore command failed')
  return results.map(result => result.value)
}

export default async function buildingPanelIdentity({ browser, url, output }) {
  const pointerObserverSha256 = createHash('sha256')
    .update(readFileSync(new URL('./building-panel-pointer-target.mjs', import.meta.url)))
    .digest('hex')
  const context = await browser.newContext({
    // Startup only. All building interactions and captures use the full desktop.
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
  })
  const timing = createStageTiming()
  const report = {
    timing: timing.report,
    status: 'running',
    errors: [],
    screenshots: {},
    pointerObserverSha256,
    limits: [
      'Actual Home, visible DOM controls and ordinary renderer; supplied allocation-boundary buildings/person and camera setup',
      'Synchronous bounded real damage, retirement, entry and worker-turn batches under public pause; not naturally timed campaign acquisition',
      'Ownership/camera-exclusion and focus/blur boundaries supplied; actual pointer hover, DOM focus, Scene.visible and render frames observed; not natural enemy capture, keyboard navigation or ordinary camera input',
      'Pointer observation assumes exclusive serialized mouse input; exact trusted-event/geometry checks are not command provenance or fractional browser qualification',
      'No production hooks, gameplay deletion shortcut, native raster equivalence or performance claim',
    ],
  }
  const outcome = { context, report, output }
  let page
  const screenshot = async name => {
    const path = resolve(output, `building-identity-${name}.png`)
    timing.mark(`screenshot:${name}:start`)
    if (name === 'failure') await page.screenshot({ path, timeout: 3000 })
    else writeFileSync(path, await captureBuildingDesktop(page, outcome.surface))
    timing.mark(`screenshot:${name}:captured`)
    report.screenshots[name] = {
      file: `building-identity-${name}.png`,
      sha256: createHash('sha256').update(readFileSync(path)).digest('hex'),
    }
  }
  const timer = setTimeout(() => {
    timing.mark('deadline:fired')
    report.timedOut = true
    void context.close().catch(error => report.errors.push(String(error)))
  }, buildingPanelIdentityLimitMs)
  try {
    timing.mark('setup:start')
    page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', error => report.errors.push(String(error)))
    page.on('console', message => {
      if (message.type() === 'error') report.errors.push(message.text())
    })
    page.on('crash', () => report.errors.push('Building identity page crashed'))
    const target = new URL(url)
    target.searchParams.set('building-panel-identity', '1')
    timing.mark('navigation:start')
    await page.goto(target.href, { waitUntil: 'domcontentloaded' })
    timing.mark('navigation:complete')
    const button = name => page.getByRole('button', { name, exact: true })
    await waitForStartupMenu(page)
    await button('New Game').click()
    await page.locator('[data-original-tutorial-recommendation]').waitFor()
    await button('No').click()
    await button('Start Mission 1').click()
    timing.mark('mission-start:clicked')
    await bindGame(page)
    timing.mark('game:bound')
    await settleOpeningMessages(page)
    await page.waitForFunction(() => {
      const world = window.testStore.getWorld()
      return (
        !world.inputMask &&
        window.__pndBuildingPanelFixture &&
        world.levelStart.every(
          site =>
            site.phase === 4 &&
            !site.wave &&
            !site.carriers.length &&
            site.stoneTurns.every(turn => turn === null || world.turn - turn >= 20)
        )
      )
    })
    timing.mark('startup:ready')
    await button('Pause game').click()
    const paused = await page.waitForFunction(() => {
      const world = window.testStore.getWorld()
      if (!world.paused) return false
      const scene = window.testSceneRef.current
      if (
        scene !== window.testScene || scene.world !== world || !scene.isCurrent() ||
        world.inputMask || window.innerWidth !== 960 || window.innerHeight !== 540
      )
        throw Error('Expected the current paused building scene before desktop restoration')
      return { world, scene, turn: world.turn, frame: scene.renderer.info.render.frame }
    })
    timing.mark('desktop:restore')
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.waitForFunction(buildingDesktopReady, paused)
    timing.mark('desktop:restored')
    report.setup = await page.evaluate(({ scene, world, turn, frame }) => {
      if (window.testSceneRef.current !== scene || window.testStore.getWorld() !== world ||
          scene.world !== world || world.turn !== turn)
        throw Error('Building scene changed before allocation')
      window.buildingIdentity = window.__pndBuildingPanelFixture.createBoundary(scene)
      const gl = scene.renderer.getContext(),
        debug = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        id: window.buildingIdentity.old.id,
        desktop: {
          viewport: [window.innerWidth, window.innerHeight],
          canvas: [scene.renderer.domElement.width, scene.renderer.domElement.height],
          turn, frameBefore: frame, frameAfter: scene.renderer.info.render.frame,
        },
        renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      }
    }, paused)
    await paused.dispose()
    await page.waitForFunction(() =>
      window.testSceneRef.current.buildingMeshes.has(window.buildingIdentity.old.id)
    )
    // Projected candidates are observations; only an actual pointer event opens the panel.
    const point = await page.evaluate(() => {
      const { scene, old } = window.buildingIdentity,
        p = scene.screen(old),
        rect = scene.renderer.domElement.getBoundingClientRect(),
        cx = rect.left + ((p.x + 1) * rect.width) / 2,
        cy = rect.top + ((1 - p.y) * rect.height) / 2
      for (const dy of [-40, -60, -20, -80, 0, -100, -120, -140, 20, 40, 60])
        for (const dx of [0, -10, 10, -20, 20, -40, 40, -60, 60, -80, 80]) {
          const event = { clientX: cx + dx, clientY: cy + dy }
          if (
            document.elementFromPoint(event.clientX, event.clientY) === scene.renderer.domElement &&
            scene.picking.pick(event) === old.id
          )
            return { x: event.clientX, y: event.clientY }
        }
      throw Error('No visible original tower hit target')
    })
    await page.mouse.move(point.x, point.y)
    const panel = page.locator('.tower-panel:not([hidden])')
    await panel.waitFor({ state: 'visible' })
    assert.equal(await panel.count(), 1)
    await applyBuildingInput(page, 'initial-focus')
    outcome.surface = await context.newCDPSession(page)
    await screenshot('original')
    timing.mark('replacement:start')
    report.replacement = await page.evaluate(() =>
      window.__pndBuildingPanelFixture.replaceBetweenPaints(window.buildingIdentity)
    )
    assertReplacement(report.replacement)
    await page.waitForFunction(() => {
      const h = window.buildingIdentity,
        p = h.scene.buildingPanels.get(h.building.id)
      return p === h.panel && !p.hidden && p.children[1].dataset.person === String(h.unit.id)
    })
    const occupant = panel.getByRole('button', { name: 'Occupant 1: brave', exact: true })
    await occupant.click()
    report.selection = await page.evaluate(() => {
      const h = window.buildingIdentity
      return {
        selected: [...h.world.selected],
        inside: h.unit.inside,
        samePanel: h.scene.buildingPanels.get(h.building.id) === h.panel,
      }
    })
    assert.deepEqual(report.selection, {
      selected: [report.replacement.person],
      inside: report.replacement.id,
      samePanel: true,
    })
    await screenshot('selected')
    timing.mark('selection:complete')
    // Supplied eligibility boundaries; actual DOM holds, projection eligibility
    // and ordinary render frames must retire the stale UI without forced paint.
    report.heldVisibility = []
    async function revealCurrentPanel(label) {
      // Require restored eligibility and an actual unobscured painter hit in the
      // same ordinary-frame observation; neither condition substitutes for the other.
      timing.mark(`${label}:eligible-hit:start`)
      const targetHandle = await page.waitForFunction(readEligibleBuildingHit)
      timing.mark(`${label}:eligible-hit:complete`)
      // Serialize only the observed coordinates while performing the same real
      // away movement. Neither operation forces eligibility or a rendered frame.
      timing.mark(`${label}:pointer-away-start`)
      const [target] = await settleBuildingRestorePair(
        () => targetHandle.jsonValue(),
        () => page.mouse.move(10, 10),
      )
      // The first pair fully settled, so return can never precede away. Dispose
      // only the transport handle while issuing the unchanged real return input.
      timing.mark(`${label}:pointer-return-start`)
      await settleBuildingRestorePair(
        () => targetHandle.dispose(),
        () => page.mouse.move(target.x, target.y),
      )
      timing.mark(`${label}:visible-start`)
      await panel.waitFor({ state: 'visible' })
      timing.mark(`${label}:complete`)
    }
    for (const hold of ['pointer', 'focus']) {
      for (const boundary of ['ownership', 'visibility']) {
        // Selection or the prior actual restoration already opened this panel.
        // Fail closed immediately instead of repeating an input-driven reopening.
        timing.mark(`${hold}/${boundary}/reuse-precondition:start`)
        assertCurrentBuildingPanel(await page.evaluate(readCurrentBuildingPanel))
        timing.mark(`${hold}/${boundary}/reuse-precondition:complete`)
        timing.mark(`${hold}/${boundary}/hold-input:start`)
        await applyBuildingInput(page, hold)
        timing.mark(`${hold}/${boundary}/hold-input:complete`)
        timing.mark(`${hold}/${boundary}/held-snapshot:start`)
        const before = await page.evaluate(({ hold, boundary }) => {
          // Keep the real blur, but observe its immediate result in the same command.
          // The post-frame transition below revalidates before changing eligibility.
          if (hold === 'pointer' && document.activeElement instanceof HTMLElement)
            document.activeElement.blur()
          const h = window.buildingIdentity, p = h.panel
          let pointerReceipt = null
          if (hold === 'pointer') {
            const expected = h.pointerTargetBefore
            delete h.pointerTargetBefore
            if (expected) expected.stop()
            if (!expected || h !== expected.identity || p !== expected.panel || h.building !== expected.building || h.building.id !== expected.buildingId || h.scene !== expected.scene)
              throw Error('Observed pointer target identity changed before hold')
            if (expected.received !== true)
              throw Error(`Observed pointer target did not receive the expected trusted mouse move: ${expected.eventError ?? 'No matching event was observed'}`)
            const rect = p.getBoundingClientRect()
            if (['left', 'top', 'width', 'height'].some(key => rect[key] !== expected[key]) ||
                window.innerWidth !== expected.viewportWidth || window.innerHeight !== expected.viewportHeight)
              throw Error('Observed pointer target moved or viewport changed before hold')
            const hit = document.elementFromPoint(expected.x, expected.y)
            if (!hit || (hit !== p && !p.contains(hit)))
              throw Error('Observed pointer target became occluded before hold')
            pointerReceipt = JSON.parse(JSON.stringify(expected.receipt))
          }
          const held = hold === 'pointer' ? p.matches(':hover') : p.contains(document.activeElement)
          const otherHold = hold === 'pointer' ? p.contains(document.activeElement) : p.matches(':hover')
          if (!held || otherHold || !p.isConnected || p.hidden || h.scene.buildingPanels.get(h.building.id) !== p || h.building.team !== 'blue' || !h.scene.visible(h.building) || h.scene.navigationButtons() !== 0)
            throw Error('Expected held, owned and visible positive control')
          h.heldVisibilityBefore = { frame: h.scene.renderer.info.render.frame, viewPoint: { ...h.scene.viewPoint },
            panel: p, building: h.building, scene: h.scene }
          return { hold, boundary, held, frame: h.heldVisibilityBefore.frame, pointerReceipt }
        }, { hold, boundary })
        timing.mark(`${hold}/${boundary}/held-snapshot:complete`)
        timing.mark(`${hold}/${boundary}/positive-frames:start`)
        await page.waitForFunction(frame => window.testSceneRef.current.renderer.info.render.frame >= frame + 2, before.frame)
        timing.mark(`${hold}/${boundary}/positive-frames:complete`)
        timing.mark(`${hold}/${boundary}/positive-visible:start`)
        assert.equal(await panel.isVisible(), true, 'Eligible held panel remains visible across real frames')
        timing.mark(`${hold}/${boundary}/positive-visible:complete`)
        timing.mark(`${hold}/${boundary}/transition:start`)
        const transition = await page.evaluate(({ hold, boundary }) => {
          const h = window.buildingIdentity, p = h.panel
          const held = hold === 'pointer' ? p.matches(':hover') : p.contains(document.activeElement)
          if (!held || h.scene.navigationButtons() !== 0) throw Error('Hold lost or camera input active before eligibility boundary')
          const otherHold = hold === 'pointer' ? p.contains(document.activeElement) : p.matches(':hover'),
            expected = h.heldVisibilityBefore
          if (!expected || p !== expected.panel || h.building !== expected.building || h.scene !== expected.scene || otherHold || !p.isConnected || p.hidden || h.scene.buildingPanels.get(h.building.id) !== p || h.building.team !== 'blue' || !h.scene.visible(h.building))
            throw Error('Panel identity or eligibility changed before boundary')
          const frame = h.scene.renderer.info.render.frame
          if (boundary === 'ownership') h.building.team = 'red'
          else h.scene.focus({ x: h.scene.viewPoint.x + 128, z: h.scene.viewPoint.z })
          return { held, frame, afterVisible: h.scene.visible(h.building), team: h.building.team }
        }, { hold, boundary })
        timing.mark(`${hold}/${boundary}/transition:complete`)
        const witness = { ...before, transition, status: 'pending' }
        report.heldVisibility.push(witness)
        if (boundary === 'ownership') assert.equal(transition.team, 'red')
        else assert.equal(transition.afterVisible, false, 'Real Scene visibility rejects camera-excluded building')
        timing.mark(`${hold}/${boundary}/hidden-frame:start`)
        await page.waitForFunction(frame => {
          const h = window.buildingIdentity
          return h.scene.renderer.info.render.frame > frame && h.panel.hidden
        }, transition.frame)
        timing.mark(`${hold}/${boundary}/hidden-frame:complete`)
        timing.mark(`${hold}/${boundary}/hidden-count:start`)
        assert.equal(await panel.count(), 0, 'No visible tower panel after eligibility loss')
        timing.mark(`${hold}/${boundary}/hidden-count:complete`)
        witness.hidden = true
        timing.mark(`${hold}/${boundary}:hidden`)
        if (hold === 'focus') await screenshot(`held-${boundary}-hidden`)
        await page.evaluate(() => {
          const h = window.buildingIdentity
          h.building.team = 'blue'
          h.scene.focus(h.heldVisibilityBefore.viewPoint)
        })
        await revealCurrentPanel(`${hold}/${boundary}/restore`)
        assert.equal(await panel.isVisible(), true, 'Current eligible panel can reopen')
        witness.reopened = true
        witness.status = 'passed'
      }
    }
    assert.deepEqual(await page.evaluate(() => {
      const h = window.buildingIdentity
      return { selected: [...h.world.selected], inside: h.unit.inside,
        samePanel: h.scene.buildingPanels.get(h.building.id) === h.panel }
    }), report.selection, 'Eligibility diagnostics preserve selection and occupant ownership')
    await screenshot('held-restored')
    timing.mark('dismantle:start')
    timing.mark('dismantle/click:start')
    await panel.locator('.dismantle-control').click()
    timing.mark('dismantle/click:complete')
    timing.mark('dismantle/partial:start')
    report.partial = await page.evaluate(() =>
      window.__pndBuildingPanelFixture.advanceDismantle(window.buildingIdentity, false)
    )
    timing.mark('dismantle/partial:complete')
    assert.ok(report.partial.hp > 0 && report.partial.progress > 0 && report.partial.progress < 1)
    assert.equal(report.partial.removed, false)
    timing.mark('dismantle/paint:start')
    await page.waitForFunction(() =>
      window.buildingIdentity.panel.classList.contains('construction-panel')
    )
    timing.mark('dismantle/paint:complete')
    await screenshot('dismantling')
    report.completed = await page.evaluate(() =>
      window.__pndBuildingPanelFixture.advanceDismantle(window.buildingIdentity, true)
    )
    assertCompletion(report.completed)
    await page.waitForFunction(() => {
      const h = window.buildingIdentity
      return !h.panel.isConnected && !h.scene.buildingMeshes.has(h.building.id)
    })
    await screenshot('completed')
    timing.mark('episode:complete')
  } catch (error) {
    timing.mark('episode:failure')
    outcome.failure = error
    if (page)
      try {
        await screenshot('failure')
      } catch (diagnostic) {
        report.diagnosticError = String(diagnostic)
      }
  } finally {
    timing.mark('episode:finally')
    if (page) {
      let receiptTimer
      try {
        // Diagnostic-only budget; keep the original episode timer armed too.
        report.pointerDeliveryReceipts = await Promise.race([
          page.evaluate(() => JSON.parse(JSON.stringify(window.buildingIdentity?.pointerTargetReceipts ?? []))),
          new Promise((_, reject) => { receiptTimer = setTimeout(() => reject(Error('Pointer receipt collection exceeded 200ms')), 200) }),
        ])
      } catch (diagnostic) {
        report.pointerDeliveryReceiptError = String(diagnostic)
        // Never substitute a diagnostic failure for the original episode error.
        if (!Object.hasOwn(outcome, 'failure')) outcome.failure = diagnostic
      } finally { clearTimeout(receiptTimer) }
    }
    clearTimeout(timer)
  }
  return finishBuildingPanelIdentity(outcome)
}
