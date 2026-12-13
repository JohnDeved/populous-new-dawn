import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bindGame, showAllMissions, settleOpeningMessages, waitForShamanReadiness } from '../browser-game.mjs'
import { m2StartupReady } from './m2-pointer-f8.mjs'
import { dismissConversionOpening } from './spell-conversion.mjs'
import { minimapInput } from '../../qa/erosion-ordinary/minimap-input.mjs'
import { minimapPick } from '../../app/minimap.ts'
import { spriteDirection } from '../../app/projection.ts'
import { meleeRunningProtocol, validateMeleeRunningObservation } from './melee-attack-running-evidence.mjs'
import { recoilRunningProtocol, validateRecoilObservation } from './melee-recoil-evidence.mjs'
import { installRecoilCameraFollow } from './melee-recoil-camera.mjs'
import { installCaptureProbe } from './capture-probe.mjs'

export const meleeAttackLimitMs = 75000
// A fixed functional artwork workload, separate from performance frame recording.
// Keep normal game time and the source-bounded entry; reduce only raster area.
const meleeArtworkViewport = { width: 960, height: 720 }
export function meleeScenario(key = 'm2') {
  assert.ok(['m2', 'm3'].includes(key), 'Unknown authored melee scenario')
  return key === 'm3'
    ? { key, level: 3, actorId: 46, targetId: 48, targetKind: 'brave', targetTeam: 'yellow' }
    : { key, level: 2, actorId: 54, targetId: 20, targetKind: 'shaman', targetTeam: 'green' }
}

// M3's authored recurring script starts its opening flyby after initial input-free
// frames. Observe its one-shot latch before accepting public Skip or completion.
export function m3StartupReady() {
  const world = window.testStore.getWorld()
  if (world.outcome.level !== 3 || world.ai.variables[24] !== 1) return false
  const button = document.querySelector('button.skip-introduction')
  const skipVisible = !!button && button.getClientRects().length > 0 &&
    getComputedStyle(button).visibility !== 'hidden' && !button.disabled
  if (world.inputMask && !skipVisible) return false
  return { action: world.inputMask ? 'skip' : 'ready', inputMask: world.inputMask,
    flybyFlags: world.flyby.flags, level: world.outcome.level, skipVisible,
    openingFlybyRequested: world.ai.variables[24] }
}

const root = resolve(import.meta.dirname, '../..')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

export function meleeCameraInput(minimap, recoil = false) {
  assert.equal(typeof recoil, 'boolean')
  const { width, height, rect, center, heading } = minimap
  assert.ok(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)
  assert.ok([rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) && rect.width > 0 && rect.height > 0)
  const nearest = minimapInput(minimap, minimapPick, () => true)
  assert.ok(nearest, 'Authored target must be reachable through public minimap camera input')
  // One fixed setup offset frames the target above the paused badge and the
  // retained approach corridor inside the view. Recoil's opposite heading uses
  // the nearest target center (zero offset), avoiding that corridor's top-edge
  // clipping after the declared half-turn. This is not live camera pursuit.
  const offsetBacking = { x: 0, y: recoil ? 0 : 12 }, backing = {
    x: (nearest.x - rect.x) / rect.width * width + offsetBacking.x,
    y: (nearest.y - rect.y) / rect.height * height + offsetBacking.y,
  }
  assert.ok(backing.x >= 2 && backing.x < width - 2 && backing.y >= 2 && backing.y < height - 2,
    'Declared melee camera offset must remain inside the minimap')
  return { nearest, offsetBacking, backing,
    x: rect.x + backing.x / width * rect.width, y: rect.y + backing.y / height * rect.height,
    native: minimapPick(width, height, center, heading, backing) }
}

// Only the declared corridor overflow admits one preparatory public pan. The
// strict final helper above remains the authority; other invalid geometry fails.
export function meleeCameraPreparation(minimap, recoil = false, ownsPoint = () => true) {
  try { return { final: meleeCameraInput(minimap, recoil), intermediate: null } }
  catch (error) {
    if (recoil || error.message !== 'Declared melee camera offset must remain inside the minimap') throw error
    // An intermediate is not final framing. Search only publicly exposed pixels
    // within 32 world cells; final framing still uses the original 2048 bound.
    const intermediate = minimapInput({ ...minimap, maxDistance: 8192 }, minimapPick, ownsPoint)
    assert.ok(intermediate && intermediate.distance <= 8192, 'Exposed bounded intermediate point required')
    const wrap = value => ((value + 32768) % 65536 + 65536) % 65536 - 32768
    const beforeDistance = Math.hypot(wrap(minimap.center.x - minimap.target.x), wrap(minimap.center.y - minimap.target.y))
    assert.ok(beforeDistance - intermediate.distance > 512, 'Preparatory pan must measurably approach the target')
    return { final: null, intermediate, beforeDistance }
  }
}

// The rendered paused loop still visits worship presentation (game-clock.ts).
// Compare all serialized state except camera lighting and these three scheduler
// counters; validate their stable-rate progression rather than freezing wall time.
export function assertPausedCameraWorld(beforeJson, afterJson) {
  const before = JSON.parse(beforeJson), after = JSON.parse(afterJson)
  assert.equal(before.paused, true); assert.equal(after.paused, true)
  const a = before.worshipAcquisition.clock, b = after.worshipAcquisition.clock
  assert.equal(b.limiter, a.limiter); assert.equal(b.normalRate, a.normalRate)
  const helperRate = a.limiter & 2 ? 14 : a.limiter & 4 ? 20 : a.limiter & 1 ? 24 : 60
  const period = Math.trunc(1000 / (a.limiter ? helperRate : Math.max(12, Math.min(60, Math.trunc(a.normalRate)))))
  assert.ok(Number.isFinite(period) && period > 0)
  for (const clock of [a, b]) {
    for (const key of ['elapsed', 'nextVisit', 'lastVisit']) assert.ok(Number.isFinite(clock[key]) && clock[key] >= 0)
    assert.equal(clock.nextVisit - clock.lastVisit, period, 'Presentation deadline follows the source-derived period')
    assert.ok(clock.elapsed + 1e-7 >= clock.lastVisit && clock.elapsed < clock.nextVisit + 1e-7)
  }
  assert.ok(b.elapsed >= a.elapsed && b.lastVisit >= a.lastVisit && b.nextVisit >= a.nextVisit)
  assert.equal((b.nextVisit - a.nextVisit) % period, 0, 'Presentation visits remain on the same scheduler lattice')
  const clocks = { before: { ...a }, after: { ...b }, period }
  before.lightView = null; after.lightView = null
  for (const key of ['elapsed', 'nextVisit', 'lastVisit']) b[key] = a[key]
  assert.deepEqual(after, before, 'Paused camera input preserves every other serialized World field')
  return clocks
}

// Read the eligibility published by updateUnitsFrame, not a private hit query.
export function readMeleeRouteState(scenario = { actorId: 54, targetId: 20 }) {
  const scene = window.testSceneRef?.current, world = window.testStore?.getWorld()
  if (!scene || !world) return { sceneAvailable: false }
  const person = id => {
    const unit = world.units.find(unit => unit.id === id), group = scene.unitMeshes.get(id)
    return unit ? { id, kind: unit.kind, team: unit.team, hp: unit.hp, x: unit.x, z: unit.z,
      inside: unit.inside, visible: group?.visible ?? false, pickable: group?.userData.pickable === true,
      frame: group?.userData.frame ?? null, target: unit.target,
      fight: unit.fight && { group: unit.fight.group, action: unit.fight.action, opponent: unit.fight.opponent } } : null
  }
  return { sceneAvailable: true, sceneStoreMatch: scene.world === world, turn: world.turn,
    selected: [...world.selected], paused: world.paused, speed: world.speed, drawMode: world.drawMode,
    inputMask: world.inputMask, actor: person(scenario.actorId), target: person(scenario.targetId), hiddenPriorTarget: person(13),
    camera: { position: { ...scene.cameraPosition }, target: { ...scene.cameraMotion.target },
      active: scene.cameraMotion.active, preset: scene.viewPreset, overview: scene.overviewActive,
      transitioning: !!scene.viewTransition, resultActive: scene.resultCamera.active },
    rendererStamp: scene.renderer.info.render.frame, canvasConnected: scene.renderer.domElement.isConnected }
}

export function assertMeleeRouteReady(state, paused = true, scenario = meleeScenario()) {
  assert.deepEqual(scenario, meleeScenario(scenario.key))
  assert.equal(state.sceneAvailable, true); assert.equal(state.sceneStoreMatch, true)
  assert.deepEqual(state.selected, [scenario.actorId]); assert.equal(state.paused, paused); assert.equal(state.speed, 1)
  assert.equal(state.target?.id, scenario.targetId); assert.equal(state.target?.kind, scenario.targetKind)
  assert.equal(state.target?.team, scenario.targetTeam); assert.ok(state.target.hp > 0)
  assert.equal(state.target.inside, null, 'Public melee target must be outside a building')
  assert.equal(state.target.visible, true, 'Public melee target must be visible')
  assert.equal(state.target.pickable, true, 'Public melee target must be eligible for ordinary picking')
  assert.equal(state.camera.preset, 2, 'One public zoom-out must reach ordinary bird’s-eye')
  assert.equal(state.camera.overview, false); assert.equal(state.drawMode, 0)
  assert.equal(state.camera.transitioning, false); assert.equal(state.camera.active, 0)
  assert.equal(state.camera.resultActive, 0); assert.equal(state.inputMask, 0)
}

// Declared recoil-only view from the opposite side of the foreground hut.
// Two ordinary 512px right drags equal 1024 native angle units (half a turn).
export async function rotateRecoilCamera(page) {
  for (let drag = 0; drag < 2; drag++) {
    await page.mouse.move(200, 200)
    await page.mouse.down({ button: 'right' })
    try { await page.mouse.move(712, 200) }
    finally { await page.mouse.up({ button: 'right' }) }
  }
}

export async function shiftClickMeleeTarget(page, point) {
  try {
    await page.keyboard.down('Shift')
    await page.mouse.click(point.x, point.y)
  } finally {
    await page.keyboard.up('Shift')
  }
}

// DOM ownership is not a game hit query. A paused HUD button can cover an
// otherwise eligible body, so do not wait for a canvas event at a blocked point.
export function readMeleePointerState(point) {
  const scene = window.testSceneRef.current, owner = document.elementFromPoint(point.x, point.y)
  const rect = owner?.getBoundingClientRect()
  return { id: scene.hoveredObject, canvasOwnsPoint: owner === scene.renderer.domElement,
    pointerScreen: scene.pointerScreen && { ...scene.pointerScreen },
    stamp: scene.renderer.info.render.frame,
    owner: owner && { tag: owner.tagName, className: owner.className,
      label: owner.getAttribute('aria-label'),
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height } } }
}

export async function meleeTargetPoint(page, bounds, attempts, save, targetId = 20,
  waitForPointer = (predicate, input) => page.waitForFunction(predicate, input)) {
  // Preserve this fixed body-interior set and order. Only real pointer events
  // and the ordinary rendered hover winner may establish the attack target.
  for (const [fx, fy] of [[.5, .5], [.5, .65], [.35, .5], [.65, .5], [.5, .35]]) {
    const point = { x: Math.floor(bounds.x + bounds.width * fx), y: Math.floor(bounds.y + bounds.height * fy) }
    const before = await page.evaluate(readMeleePointerState, point)
    const attempt = { point, before, status: before.canvasOwnsPoint ? 'moving' : 'blocked' }
    attempts.push(attempt); save()
    if (!before.canvasOwnsPoint) continue
    await page.mouse.move(point.x, point.y)
    await waitForPointer(({ point, before }) => {
      const s = window.testSceneRef.current
      return s.renderer.info.render.frame > before && s.pointerScreen?.clientX === point.x && s.pointerScreen?.clientY === point.y
    }, { point, before: before.stamp })
    attempt.after = await page.evaluate(readMeleePointerState, point)
    attempt.status = 'observed'; save()
    if (attempt.after.id === targetId && attempt.after.canvasOwnsPoint) return point
  }
  assert.fail('Public pointer route must identify the declared eligible target')
}

// Expected artwork comes from retained tables, never from the observed pose.
export function meleeAttackMapping(recoil = false) {
  const rules = JSON.parse(readFileSync(resolve(root, 'app/original-rules.json')))
  const units = JSON.parse(readFileSync(resolve(root, 'app/original-units.json')))
  return Object.fromEntries(Object.entries(recoil ? { recoil: 9 } : { attack: 10, strike: 8, special: 16 }).map(([action, row]) => {
    const [object, draw] = rules.animationObjects[rules.personAnimationObjects[row * 9 + 7]]
    return [`shaman:${action}`, { object, draw, step: rules.animationDescriptors[draw].step,
      frameCount: units.frameCounts[object],
      duration: recoil ? 7 : (rules.animationDescriptors[draw].step + 1) * units.frameCounts[object],
      ...(recoil ? { knockbackDuration: 4 } : {}),
      directions: units.shamanSources[object] }]
  }))
}

// A separate RAF reads after the Scene's already-scheduled ordinary render.
// It does not mutate World, advance time, render, replace a game method or issue
// a hit-selection query. Reading crop bounds may touch renderer/picker metadata.
export function installMeleeFrameObserver(input) {
  if (input?.mode !== undefined && !['recoil', 'same-frame-ab-v1'].includes(input.mode)) throw Error('Unknown observer mode')
  const captureDiagnostic = input?.mode === 'same-frame-ab-v1'
  const recoil = input?.mode === 'recoil', originalMapping = input?.mapping ?? input
  const scenarioKey = input?.scenarioKey ?? 'm2'
  if (!['m2', 'm3'].includes(scenarioKey)) throw Error('Unknown authored melee scenario')
  if ((recoil || captureDiagnostic) && scenarioKey !== 'm2') throw Error('Legacy diagnostic/recoil scenario required')
  const actorId = scenarioKey === 'm3' ? 46 : 54
  const captureOwner = captureDiagnostic ? globalThis.__pndMeleeCaptureDiagnostic : null
  if (captureDiagnostic && !captureOwner) throw Error('Explicit diagnostic requires owned probe')
  const admitted = action => recoil ? action === 'recoil' : ['attack', 'strike', 'special'].includes(action)
  const scene = window.testSceneRef.current, world = window.testStore.getWorld()
  if (scenarioKey === 'm3' && world.outcome.level !== 3) throw Error('Mission 3 observer requires authored Mission 3 World')
  const canvas = scene.renderer.domElement, visitLimit = 75 * 240
  // These independent original tables arrive from Node, not the observed pose,
  // countdown or a game getter. Keep a private copy for the entire episode.
  const mapping = structuredClone(originalMapping)
  const result = { protocol: recoil ? 'running-native-recoil-entry-v1' : 'running-original-entry-v2', samples: [], crops: [], visits: [], visitLimit,
    error: null, done: false, firstAttackTurn: null, entry: null, endpoint: null, terminal: null, retention: null }
  let raf, stopped = false, firstPerson = null, firstEntry = null
  const cropKeys = new Set(), copies = []
  // Copy failures are GL errors, not exceptions. getError() is a synchronous
  // GPU round-trip, so it is deferred until the first post-terminal readback;
  // any error pending then fails every crop closed and is reported.
  let snapshotErrors = null
  function glErrors(gl) {
    const errors = []
    for (let error; errors.length < 8 && (error = gl.getError());) errors.push(`0x${error.toString(16)}`)
    return errors
  }
  // Snapshot the exact current crop of the original drawing buffer into a
  // private immutable texture inside this callback. No readPixels and no
  // pixels reach JS until retain(). Only the active unit's TEXTURE_2D binding
  // changes here, and it is restored before returning.
  function queueCrop(gl, x, y, width, height) {
    const sourceY = gl.drawingBufferHeight - y - height
    if (gl.isContextLost() || gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) !== null)
      throw Error('Unexpected melee framebuffer state')
    if (![x, y, width, height].every(Number.isInteger) || width <= 0 || height <= 0 ||
        x < 0 || y < 0 || sourceY < 0 || x + width > gl.drawingBufferWidth)
      throw Error('Melee crop lies outside the drawing buffer')
    const texture = gl.createTexture()
    if (!texture) throw Error('Melee snapshot texture allocation failed')
    const priorTexture = gl.getParameter(gl.TEXTURE_BINDING_2D)
    let copied = false
    try {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      // WebGL rejects RGBA8 from an alpha:false drawing buffer; RGB8 reads
      // back with alpha 255, exactly as readPixels on that canvas does.
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.getContextAttributes().alpha ? gl.RGBA8 : gl.RGB8, width, height)
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x, sourceY, width, height)
      copied = true
    } finally {
      gl.bindTexture(gl.TEXTURE_2D, priorTexture)
      if (!copied) gl.deleteTexture(texture)
    }
    const row = width * 4
    return context => {
      const priorRead = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      const priorPack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
      let framebuffer = null
      try {
        if (gl.isContextLost()) throw Error('Lost WebGL context before melee readback')
        snapshotErrors ??= glErrors(gl)
        if (snapshotErrors.length)
          throw Error(`WebGL error pending before melee readback; snapshot copy unverified: ${snapshotErrors}`)
        if (gl.getParameter(gl.PACK_ALIGNMENT) !== 4 || gl.getParameter(gl.PACK_ROW_LENGTH) ||
            gl.getParameter(gl.PACK_SKIP_ROWS) || gl.getParameter(gl.PACK_SKIP_PIXELS))
          throw Error('Unexpected melee pixel pack state')
        framebuffer = gl.createFramebuffer()
        if (!framebuffer) throw Error('Melee readback framebuffer allocation failed')
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw Error('Incomplete melee snapshot framebuffer')
        const bytes = new Uint8Array(row * height)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
        const readErrors = glErrors(gl)
        if (readErrors.length) throw Error(`Melee snapshot readback failed: ${readErrors}`)
        const image = context.createImageData(width, height)
        for (let i = 0; i < height; i++)
          image.data.set(bytes.subarray(i * row, (i + 1) * row), (height - 1 - i) * row)
        context.putImageData(image, 0, 0)
      } finally {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, priorRead)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, priorPack)
        if (framebuffer) gl.deleteFramebuffer(framebuffer)
        gl.deleteTexture(texture)
      }
    }
  }
  const stop = (reason = 'stopped') => {
    if (!stopped) {
      result.terminal = { turn: world.turn, stamp: scene.renderer.info.render.frame, reason }
      stopped = true; cancelAnimationFrame(raf)
    }
    return result
  }
  // Encoding never runs inside the observer RAF, including its terminal visit.
  // Only these private, once-drawn copies survive until explicit retention.
  const retain = () => {
    stop()
    if (result.retention) return result
    const timestampMs = performance.now()
    result.retention = { timestampMs, durationMs: 0, copyCount: copies.length, done: false }
    for (const { copy, context, crop, readCrop } of copies) {
      try {
        let started = performance.now()
        try {
          readCrop?.(context)
          const pixels = context.getImageData(0, 0, copy.width, copy.height).data
          const colors = new Set()
          for (let at = 0; at < pixels.length; at += 4)
            if (pixels[at + 3]) colors.add((pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2])
          crop.opaqueColors = colors.size
        } finally { crop.readbackScanMs = performance.now() - started }
        started = performance.now()
        try { crop.png = copy.toDataURL('image/png') }
        finally { crop.encodingMs = performance.now() - started }
      } catch (error) {
        crop.error = String(error)
        result.error ??= `Melee crop retention failed: ${error}`
      } finally {
        // Release backing stores even when readback/encoding failed. A second
        // retention cannot retry a failed crop or replace it with later pixels.
        copy.width = 0; copy.height = 0
      }
    }
    copies.length = 0
    result.retention.durationMs = performance.now() - timestampMs
    result.retention.done = true
    return result
  }
  window.__pndMeleeObservation = { result, stop, retain, ...(captureDiagnostic ? { diagnosticOwner: captureOwner } : {}) }
  const visit = rafTimestampMs => {
    if (stopped) return
    const timestampMs = performance.now()
    const diagnostic = { timestampMs, rafTimestampMs, turn: world.turn, stamp: scene.renderer.info.render.frame,
      animationFrame: scene.gameClock.animationFrame, paused: world.paused, stage: 'guards',
      actorInspected: false, alive: null, hp: null, action: null, started: null, f2: null, frame: null,
      observerMs: 0, cropCopyMs: 0 }
    result.visits.push(diagnostic)
    try {
      // 75 seconds at 240 callbacks/second bounds diagnostics separately from
      // the unchanged 1,200 attack samples and case cap. Never drop visits silently.
      if (result.visits.length >= visitLimit) throw Error('Melee observation exceeded bounded visit storage')
      if (window.testSceneRef.current !== scene || window.testStore.getWorld() !== world || scene.world !== world)
        throw Error('Melee observation lost its original Scene/world')
      if (!canvas.isConnected || document.visibilityState !== 'visible')
        throw Error('Melee canvas disconnected or document hidden')
      if (result.firstAttackTurn !== null && world.paused) throw Error('Running melee observation unexpectedly paused')
      const unit = world.units.find(unit => unit.id === actorId), fight = unit?.fight
      Object.assign(diagnostic, { stage: 'observed', actorInspected: true,
        alive: !!unit && unit.hp > 0, hp: unit?.hp ?? null,
        action: fight?.action ?? null, started: fight?.started ?? null,
        f2: fight?.motion?.f2 ?? null, frame: scene.unitMeshes.get(actorId)?.userData.frame ?? null })
      if (!unit || unit.kind !== 'shaman' || unit.team !== 'blue' || unit.hp <= 0)
        throw Error(`Authored Shaman${actorId} disappeared or died`)
      // A recoil action can be assigned after this actor's controller visit.
      // Wait only for its first processed entry, never skip a processed episode.
      const pendingRecoil = recoil && fight?.action === 'recoil' && fight.remaining === undefined
      if (!firstEntry && fight && admitted(fight.action) && !pendingRecoil) {
        const original = mapping?.[`${unit.kind}:${fight.action}`]
        if (!original || original.step !== 0 || !Number.isSafeInteger(original.frameCount) ||
          original.frameCount < 2 || original.duration !== (recoil ? 7 : (original.step + 1) * original.frameCount) ||
          !Number.isSafeInteger(fight.started) || fight.started > world.turn)
          throw Error('First melee entry lacks an independent original duration')
        if (recoil && (world.turn !== fight.started || original.knockbackDuration !== 4))
          throw Error('First observed recoil must be its exact entry with original durations; no later replacement')
        const duration = recoil && fight.knockback === true ? original.knockbackDuration : original.duration
        result.firstAttackTurn = world.turn
        firstPerson = fight.motion
        firstEntry = Object.freeze({ id: unit.id, kind: unit.kind, action: fight.action, started: fight.started,
          fightGroup: fight.group, opponent: fight.opponent, duration,
          ...(recoil ? { knockback: fight.knockback === true } : {}),
          endExclusive: fight.started + duration - 1 })
        result.entry = firstEntry
      }
      if (firstEntry) {
        const entry = firstEntry
        if (!fight || !firstPerson || fight.motion !== firstPerson || fight.started !== entry.started ||
          fight.group !== entry.fightGroup || fight.opponent !== entry.opponent)
          throw Error('Melee observation lost its first attack entry')
        if (world.turn > entry.endExclusive) throw Error('Melee observation missed its exact native expiry turn')
        if (world.turn === entry.endExclusive) {
          // Entry initializes remaining=D-1; expiry decrements it to zero,
          // changes to approach and continues without selecting another attack.
          // Actor life and all uninterrupted-running guards still apply here.
          if (fight.action !== (recoil && entry.knockback ? 'push' : 'approach') || fight.remaining !== undefined)
            throw Error('First melee entry did not reach its native expiry transition')
          const person = fight.motion
          result.endpoint = { turn: world.turn, stamp: scene.renderer.info.render.frame,
            animationFrame: scene.gameClock.animationFrame, id: unit.id, kind: unit.kind, team: unit.team,
            hp: unit.hp, alive: true, action: fight.action, started: fight.started,
            fightGroup: fight.group, opponent: fight.opponent, remaining: fight.remaining ?? null,
            animation: fight.animation, nativeAttackAnimation: fight.nativeAttackAnimation === true,
            ...(recoil ? { nativeRecoilAnimation: fight.nativeRecoilAnimation === true, knockback: fight.knockback === true } : {}),
            personId: person.id, personState: person.state, personModel: person.model, personClass: person.class,
            personIdentityMatch: person === firstPerson, workFlags: person.workFlags,
            object: person.object, draw: person.draw, f1: person.f1, f2: person.f2, logicalStamp: person.stamp,
            flight: !!unit.flight, personFlags2: person.flags2, personFlags4: person.flags4,
            paused: world.paused, canvasConnected: canvas.isConnected, sceneStoreMatch: scene.world === world,
            documentVisible: document.visibilityState === 'visible' }
          diagnostic.stage = 'entry-complete'
          result.done = true; stop('entry-complete'); return
        }
        if (fight.action !== entry.action) throw Error('Melee observation changed its first attack before expiry')
      }
      if (fight && admitted(fight.action) && !pendingRecoil) {
        diagnostic.stage = recoil ? 'recoil' : 'attack'
        const person = fight.motion, group = scene.unitMeshes.get(actorId)
        if (!person || !group) throw Error('Attack lacks physical person or rendered group')
        const layers = (group.userData.layers ?? []).filter(layer => layer.visible)
        const submittedLayers = layers.filter(layer => scene.view.painter.source(layer)).length
        const sample = { timestampMs: performance.now(), turn: world.turn,
          animationFrame: scene.gameClock.animationFrame, stamp: scene.renderer.info.render.frame,
          id: actorId, kind: unit.kind, action: fight.action, started: fight.started,
          opponent: fight.opponent, participants: [...(world.fights?.find(group => group.id === fight.group)?.members ?? [])],
          object: person.object, draw: person.draw, f1: person.f1, f2: person.f2,
          logicalStamp: person.stamp, nativeAttackAnimation: fight.nativeAttackAnimation === true,
          ...(recoil ? { nativeRecoilAnimation: fight.nativeRecoilAnimation === true, knockback: fight.knockback === true } : {}),
          frame: group.userData.frame, flip: group.userData.frameFlip,
          heading: unit.heading, cameraBearing: scene.cameraBearing,
          visible: group.visible, submittedLayers, canvasConnected: canvas.isConnected,
          sceneStoreMatch: scene.world === world, paused: world.paused,
          pieces: layers.map(layer => layer.userData.piece) }
        Object.assign(sample, { fightGroup: fight.group, remaining: fight.remaining ?? null,
          animation: fight.animation, personId: person.id, personState: person.state,
          personSpeed: person.speed, motionIsNative: person === unit.native, flight: !!unit.flight,
          personClass: person.class, personModel: person.model, workFlags: person.workFlags,
          personFlags2: person.flags2, personFlags4: person.flags4, personIdentityMatch: person === firstPerson,
          // This records the reviewed pure source-branch contract, not a
          // direct call/observation of the private visual getter's return.
          fightMotionSourceAdmitted: !unit.flight && (
            (recoil ? fight.nativeRecoilAnimation === true && fight.action === 'recoil' :
              fight.nativeAttackAnimation === true && ['attack', 'strike', 'special', 'approach'].includes(fight.action)) ||
            ['walk', 'idle'].includes(fight.animation) || person === unit.native && person.state !== 10),
          renderedDraw: group.userData.draw,
        })
        const cameraHeading = Math.round(sample.cameraBearing * 1024 / Math.PI)
        const objectHeading = Math.round((Math.PI - sample.heading) * 1024 / Math.PI)
        sample.direction = ((((cameraHeading << 16) >> 16) - ((objectHeading << 16) >> 16) - 0x380) & 0x700) >> 8
        sample.phase = 'running'
        // Reserve the first four distinct native poses BEFORE visibility or crop
        // eligibility. A failed slot is evidence failure, never a later replacement.
        const key = JSON.stringify([sample.id, sample.action, sample.started, sample.fightGroup,
          sample.opponent, sample.object, sample.draw, sample.f1, sample.f2, sample.direction])
        sample.cropPlanned = !cropKeys.has(key) && cropKeys.size < 4
        if (sample.cropPlanned && captureDiagnostic) {
          cropKeys.add(key)
          if (globalThis.__pndMeleeCaptureDiagnostic !== captureOwner) throw Error('Diagnostic namespace lost')
          const capture = captureOwner.capture({ ...sample, rafTimestampMs, callbackEntryMs: timestampMs })
          const pair = captureOwner.report().pairs[capture.slot]
          if (!capture.reserved || !pair || pair.key !== key) throw Error('Reserved diagnostic slot mismatch')
          sample.captureSlot = pair.slot
          if (pair.status === 'copied') {
            Object.assign(sample, pair.visibility)
            sample.cropFile = pair.arms.A.filename
            sample.captureClip = structuredClone(pair.clip)
            sample.captureSourceDimensions = { width: pair.sourceWidth, height: pair.sourceHeight }
            diagnostic.cropCopyMs = pair.cropCopyMs
            diagnostic.candidateCopyMs = pair.candidateCopyMs
            diagnostic.pairMs = pair.pairMs
          }
        } else if (sample.cropPlanned) {
          cropKeys.add(key)
          const rect = canvas.getBoundingClientRect(), bounds = scene.picking.personBounds(actorId, rect)
          if (bounds && bounds.width > 1 && bounds.height > 1) {
            const scaleX = canvas.width / rect.width, scaleY = canvas.height / rect.height
            const x = Math.max(0, Math.floor((bounds.x - 12) * scaleX))
            const y = Math.max(0, Math.floor((bounds.y - 12) * scaleY))
            const width = Math.min(256, canvas.width - x, Math.ceil((bounds.width + 24) * scaleX))
            const height = Math.min(256, canvas.height - y, Math.ceil((bounds.height + 24) * scaleY))
            if (width > 1 && height > 1) {
              // Canvas readback excludes HTML. Retain real body-center DOM
              // ownership and reject overlap with the shipped HUD overlays.
              const clip = { x: rect.left + x / scaleX, y: rect.top + y / scaleY,
                width: width / scaleX, height: height / scaleY }
              const owner = document.elementFromPoint(rect.left + bounds.x + bounds.width / 2,
                rect.top + bounds.y + bounds.height / 2)
              const overlays = [...document.querySelectorAll('.native-hud,[data-original-pause-status],.campaign-messages summary,.campaign-messages details[open]>div,.fps-graph,.hud-description,.world-message,.target-prompt,dialog[open],.loading-world')]
                .filter(element => { const style = getComputedStyle(element)
                  return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0 })
                .map(element => { const r = element.getBoundingClientRect()
                  return { tag: element.tagName, className: element.className,
                    x: r.x, y: r.y, width: r.width, height: r.height } })
                .filter(r => r.width > 0 && r.height > 0 && r.x < clip.x + clip.width && r.x + r.width > clip.x &&
                  r.y < clip.y + clip.height && r.y + r.height > clip.y)
              sample.bodyCanvasOwned = owner === canvas
              sample.bodyInCanvas = bounds.x >= 0 && bounds.y >= 0 &&
                bounds.x + bounds.width <= rect.width && bounds.y + bounds.height <= rect.height
              sample.cropOverlayClear = overlays.length === 0
              sample.cropVisibility = { bodyBounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
                canvasRect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height }, bodyOwner: { tag: owner?.tagName, className: owner?.className }, clip, overlays }
              // Snapshot the current canvas in this callback, never from a
              // later render. Color scanning and PNG encoding wait until retain().
              const started = performance.now(), copy = document.createElement('canvas')
              let context, readCrop
              try {
                copy.width = width; copy.height = height
                context = copy.getContext('2d')
                if (!context) throw Error('Melee crop lacks its 2D copy context')
                const gl = scenarioKey === 'm3' && scene.renderer.getContext?.()
                if (gl) readCrop = queueCrop(gl, x, y, width, height)
                else context.drawImage(canvas, x, y, width, height, 0, 0, width, height)
              } catch (error) {
                copy.width = 0; copy.height = 0
                throw error
              } finally { diagnostic.cropCopyMs = performance.now() - started }
              sample.cropFile = `${recoil ? 'melee-recoil' : 'melee-attack'}-frame-${result.crops.length}.png`
              const crop = { filename: sample.cropFile, turn: world.turn, stamp: sample.stamp,
                frame: sample.frame, object: sample.object, f2: sample.f2,
                phase: sample.phase, clip: { x, y, width, height },
                copyMs: diagnostic.cropCopyMs, readbackScanMs: null, encodingMs: null }
              result.crops.push(crop); copies.push({ copy, context, crop, readCrop })
            }
          }
        }
        result.samples.push(sample)
        if (result.samples.length > 1200) throw Error('Melee observation exceeded bounded sample storage')
      }
    } catch (error) {
      diagnostic.stage = 'error'
      result.error = String(error); result.done = true; stop('error'); return
    } finally {
      if (!stopped) raf = requestAnimationFrame(visit)
      diagnostic.observerMs = performance.now() - timestampMs
    }
  }
  raf = requestAnimationFrame(visit)
}

export default async function meleeAttack({ browser, url, output, expectedRevision, recoil = false, captureDiagnostic = null }) {
  assert.equal(typeof recoil, 'boolean')
  assert.ok(captureDiagnostic === null || typeof captureDiagnostic === 'object' && captureDiagnostic.mode === 'same-frame-ab-v1', 'Unknown capture diagnostic mode')
  if (captureDiagnostic) {
    assert.equal(captureDiagnostic.mode, 'same-frame-ab-v1')
    assert.equal(recoil, false, 'Capture diagnostic cannot run recoil')
    captureDiagnostic.budget.check()
  }
  const scenario = meleeScenario(recoil || captureDiagnostic ? 'm2' : 'm3')
  const followActor = !captureDiagnostic
  const label = recoil ? 'melee-recoil' : 'melee-attack'
  const context = captureDiagnostic ? captureDiagnostic.context : await browser.newContext({ viewport: meleeArtworkViewport, deviceScaleFactor: 1 })
  const page = captureDiagnostic ? captureDiagnostic.page : await context.newPage()
  page.setDefaultTimeout(10000)
  const report = { schema: recoil ? 'populous-new-dawn/ordinary-recoil-artwork' : 'populous-new-dawn/ordinary-melee-artwork', schemaVersion: recoil ? 1 : 2,
    scenario, status: 'running', expectedRevision, capMs: meleeAttackLimitMs, actions: [], errors: [],
    protocol: recoil ? recoilRunningProtocol : meleeRunningProtocol,
    method: 'Public authored M2 startup, Shaman54 selection, one public bird’s-eye zoom-out, nearest-target minimap input plus one fixed (0,+12) backing-pixel corridor offset, public Resume and real Shift+left attack on eligible Green Shaman20; uninterrupted normal RAF through the first observed attack entry and its independently mapped exact native expiry, with same-frame canvas observation.',
    limits: ['Direct mission access, not earned campaign unlock.', 'No original-game FPS calibration, hardware smoothness or Firewarrior browser claim.',
      'Fixed 960x720/DPR1 functional artwork capture; performance recording keeps its separate viewport. No improvement in frame cadence is assumed.',
      'Running samples prove mapped artwork and cropped same-direction same-sequence logical advancement. No browser pause/hold/resume or running same-turn hold is claimed; deterministic CPU contracts remain separate.',
      'Marker is recorded, not represented as direct observation of a private getter return. Native object and actual directional frame are independently compared.',
      'Same-frame canvas copies and visit diagnostics perturb rendering; pixel scanning and PNG encoding are deferred until retention after stop. Timings are diagnostic, not a cause attribution or performance proof.',
      'Crops still require visual review and do not establish pixel-perfect composition or hardware performance.',
      'Crop bounds read renderer/picker metadata; observation does not mutate World or issue a hit-selection query.',
      'Actual Scene CPU tests prove unpaused same-turn hold/advance and pause-to-expiry rendering. Separate 30/60/120/144Hz and irregular schedules compare simulation World states, not browser or per-schedule Scene renders.'],
    source: Object.fromEntries(['app/original-rules.json', 'app/original-units.json', 'app/melee.ts', 'app/combat-runtime.ts', 'app/projection.ts',
      'app/unit-animation-source.ts', 'app/scene-entities.ts', 'scripts/tutorial-browser/melee-attack.mjs',
      'scripts/tutorial-browser/melee-attack-running-evidence.mjs',
      'qa/erosion-ordinary/minimap-input.mjs']
      .map(path => [path, sha256(readFileSync(resolve(root, path)))])) }
  if (followActor && !recoil) {
    report.method += ' After the public attack order, supported camera focus follows declared actor54 after each observer sample, without rotation, forced render or World advance; camera-relative terrain lighting and tooltip reset are disclosed. The first observed entry and all original crop validity assertions remain mandatory.'
    report.source['scripts/tutorial-browser/melee-recoil-camera.mjs'] = sha256(readFileSync(resolve(root, 'scripts/tutorial-browser/melee-recoil-camera.mjs')))
    report.limits.push('Actor-follow framing is a camera-only artwork fixture, not an unassisted fixed-view or performance result. Capture-diagnostic mode retains its historical fixed camera.')
  }
  if (captureDiagnostic) for (const path of ['scripts/tutorial-browser/capture-probe.mjs',
    'scripts/tutorial-browser/melee-capture-diagnostic.mjs', 'scripts/tutorial-browser/capture-diagnostic-budget.mjs',
    'scripts/tutorial-browser/capture-diagnostic-png.mjs']) report.source[path] = sha256(readFileSync(resolve(root, path)))
  if (recoil) {
    report.method = report.method.replace('first observed attack entry', 'first observed recoil entry').replace('plus one fixed (0,+12) backing-pixel corridor offset', 'with zero offset at the nearest target center') + ' Recoil-only setup rotates the camera by a fixed half-turn through two public right drags while paused before minimap framing and the attack; no world objects or actor state are edited. After the actual order, the supported camera focus follows only authored actor54 after each observer sample to keep intercepted combat in view; tooltip state is reset and camera-relative terrain lightView follows actor54 through that API; combat orders, RNG and actor state are unchanged.'
    report.limits.push('The first observed recoil is accepted only from its exact entry, using original four-turn knockback or seven-turn Shaman duration; no later favorable episode or native-executable comparison is substituted.')
    for (const path of ['scripts/tutorial-browser/melee-recoil-evidence.mjs', 'scripts/tutorial-browser/melee-recoil.mjs', 'app/live-people.ts', 'app/world-types.ts', 'scripts/tutorial-browser/melee-recoil-camera.mjs'])
      report.source[path] = sha256(readFileSync(resolve(root, path)))
  }
  if (scenario.key === 'm3') {
    report.method = report.method.replace('M2', 'M3').replaceAll('Shaman54', 'Shaman46').replaceAll('Green Shaman20', 'Yellow Brave48').replaceAll('actor54', 'actor46')
    for (const path of ['scripts/browser-game.mjs', 'scripts/campaign-start-readiness.mjs',
      'scripts/tutorial-browser/spell-conversion.mjs'])
      report.source[path] = sha256(readFileSync(resolve(root, path)))
    report.limits.push('Read-only semantic Shaman readiness precedes Pause: playing, unpaused, inputMask0, canOrder and not reserved. No fixed turn, retry selection or World mutation.')
    report.limits.push('Fixed Mission 3 replacement episode, not Mission 2 combat acceptance. Public input targets authored outside Brave48; the first natural opponent may differ. No timing retries, health/RNG changes or favorable-entry selection.')
  }
  const save = () => captureDiagnostic ? captureDiagnostic.saveJson(`${label}.json`, report) :
    writeFileSync(resolve(output, `${label}.json`), JSON.stringify(report, null, 2) + '\n')
  const action = async (name, perform) => {
    captureDiagnostic?.budget.check()
    report.actions.push({ name, startedAt: new Date().toISOString() }); save()
    await perform()
    captureDiagnostic?.budget.check()
    report.actions.at(-1).finishedAt = new Date().toISOString(); save()
  }
  const button = name => action(name, () => page.getByRole('button', { name, exact: true }).click())
  const runtimeError = error => { if (report.errors.length < 20) report.errors.push(String(error).slice(0, 2000)) }
  page.on('pageerror', runtimeError)
  page.on('console', message => { if (message.type() === 'error') runtimeError(message.text()) })
  page.on('crash', () => runtimeError('Page crashed'))
  const timer = captureDiagnostic ? null : setTimeout(() => { report.timedOut = true; void context.close().catch(() => {}) }, meleeAttackLimitMs)
  let failure
  let diagnosticRetained = false
  const retainObservation = async () => {
    if (report.observation || page.isClosed()) return
    if (captureDiagnostic) {
      if (diagnosticRetained) return
      diagnosticRetained = true // Failure cannot initiate a second retention/readback.
      captureDiagnostic.budget.check()
      const retained = await page.evaluate(async () => {
        const observer = window.__pndMeleeObservation, probe = observer?.diagnosticOwner
        if (!observer || !probe) throw Error('Missing owned diagnostic observer/probe')
        observer.stop('diagnostic-retention')
        probe.stop({ reason: 'observer-terminal' })
        const diagnostic = await probe.retain()
        const observation = observer.retain()
        try {
          for (const pair of diagnostic.pairs) {
            const arm = pair.arms.A
            if (!arm?.png) continue
            const sample = observation.samples.find(sample => sample.captureSlot === pair.slot)
            if (!sample || sample.cropFile !== arm.filename || arm.filename !== `melee-attack-frame-${pair.slot}.png`)
              throw Error('Canonical diagnostic slot/filename mismatch')
            if (JSON.stringify(pair.clip) !== JSON.stringify(sample.captureClip) ||
              pair.sourceWidth !== sample.captureSourceDimensions?.width || pair.sourceHeight !== sample.captureSourceDimensions?.height ||
              JSON.stringify(pair.visibility.cropVisibility) !== JSON.stringify(sample.cropVisibility))
              throw Error('Canonical crop/source geometry mismatch')
            if (pair.identity.source !== 'source:1' || pair.identity.scene !== 'scene:1' ||
              pair.identity.world !== 'world:1' || pair.identity.physicalPerson !== 'person:1')
              throw Error('Canonical physical source labels mismatch')
            for (const field of ['turn', 'stamp', 'animationFrame'])
              if (pair[field] !== sample[field]) throw Error(`Canonical ${field} mismatch`)
            for (const field of ['id', 'action', 'started', 'fightGroup', 'opponent', 'object', 'draw', 'f1', 'f2', 'direction', 'frame', 'phase'])
              if (pair.pose[field] !== sample[field]) throw Error(`Canonical pose ${field} mismatch`)
            if (pair.identity.actorId !== sample.id || pair.identity.started !== sample.started ||
              pair.identity.opponent !== sample.opponent || pair.identity.fightGroup !== sample.fightGroup)
              throw Error('Canonical physical identity mismatch')
            observation.crops.push({ filename: arm.filename, turn: pair.turn, stamp: pair.stamp,
              frame: sample.frame, object: sample.object, f2: sample.f2, phase: sample.phase,
              clip: pair.clip, copyMs: arm.copyMs, readbackScanMs: arm.readbackScanMs,
              encodingMs: arm.encodingMs, opaqueColors: arm.opaqueColors, png: arm.png,
              pngSha256: arm.pngSha256, rawPixelSha256: arm.rawPixelSha256, readbackColorSpace: arm.readbackColorSpace })
            arm.png = null // Exactly one returned copy of each encoded image.
          }
          return { observation, diagnostic }
        } finally { probe.dispose() }
      })
      captureDiagnostic.budget.check()
      const pendingImages = []
      for (const pair of retained.diagnostic.pairs) for (const arm of Object.values(pair.arms)) {
        if (arm.png) pendingImages.push({ name: arm.filename, png: arm.png, expected: { ...pair.clip, ...arm }, record: arm })
        arm.png = null
      }
      for (const crop of retained.observation.crops) {
        if (crop.png) pendingImages.push({ name: crop.filename, png: crop.png, expected: { ...crop.clip, ...crop }, record: crop })
        delete crop.png
      }
      // Strip every image before any fallible write or report save.
      for (const image of pendingImages) delete image.expected.png
      report.captureDiagnostic = retained.diagnostic
      report.observation = retained.observation
      // Retain each immutable A/B image once, including partial failure evidence.
      try {
        for (const image of pendingImages) {
          image.record.file = captureDiagnostic.writePng(image.name, image.png, image.expected)
          image.record.sha256 = image.record.file.sha256
        }
      } finally {
        captureDiagnostic.saveJson('melee-capture-diagnostic.json', retained.diagnostic)
        save()
      }
      captureDiagnostic.saveJson('melee-capture-diagnostic.json', retained.diagnostic)
    }
    const observation = captureDiagnostic ? report.observation : await page.evaluate(() => window.__pndMeleeObservation?.retain() ?? null)
    if (!observation) return
    report.observation = observation
    for (const sample of observation.samples)
      assert.equal(sample.direction, spriteDirection(Math.round(sample.cameraBearing * 1024 / Math.PI), Math.round((Math.PI - sample.heading) * 1024 / Math.PI)),
        'Observer crop direction must match the retained projection function')
    for (const crop of observation.crops) {
      if (crop.error) continue // Keep other immutable crops and the failed timeline.
      assert.match(crop.filename, recoil ? /^melee-recoil-frame-[0-3]\.png$/ : /^melee-attack-frame-[0-3]\.png$/)
      if (!captureDiagnostic) assert.match(crop.png, /^data:image\/png;base64,/)
      const sample = observation.samples.find(sample => sample.cropFile === crop.filename)
      assert.ok(sample, 'Every canvas crop must belong to an actual sampled native frame')
      for (const field of ['turn', 'stamp', 'frame', 'object', 'f2', 'phase'])
        assert.equal(crop[field], sample[field], `Canvas crop ${field} must match its synchronous observation`)
      if (captureDiagnostic) {
        assert.ok(crop.file?.decoded?.decoded, 'Canonical PNG must be independently decoded')
        assert.equal(crop.sha256, crop.pngSha256)
      } else {
        const bytes = Buffer.from(crop.png.split(',')[1], 'base64')
        writeFileSync(resolve(output, crop.filename), bytes, { flag: 'wx' })
        crop.sha256 = sha256(bytes); delete crop.png
      }
    }
    save()
  }
  save()
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await action('New Game / No / Browser controls / All missions', () => showAllMissions(page))
    await button(`Mission ${scenario.level}`)
    await bindGame(page)
    if (scenario.key === 'm3') {
      // The authored campaign popup owns the pause before the old flyby latch.
      // Only its real Dismiss control can release the World to turn 16.
      const opening = {}
      report.authoredOpening = opening
      await action('Dismiss the authored Mission 3 opening before the flyby', () =>
        dismissConversionOpening(page, opening, output))
    }
    const startup = await page.waitForFunction(scenario.key === 'm3' ? m3StartupReady : m2StartupReady)
    report.startup = await startup.jsonValue(); await startup.dispose()
    assert.equal(report.startup.level, scenario.level)
    await action('Settle opening messages and introduction', () => settleOpeningMessages(page))
    await page.waitForFunction(() => {
      const w = window.testStore.getWorld()
      return !w.inputMask && !w.paused && w.turn > w.lastOrderTurn
    })
    if (scenario.key === 'm3') {
      report.readiness = await waitForShamanReadiness(page)
      assert.equal(report.readiness.after.shaman.id, scenario.actorId)
      save()
    }
    await button('Pause game')
    await action('Focus shaman (right-click)', () => page.getByRole('button', { name: 'Select shaman', exact: true }).click({ button: 'right' }))
    const settle = () => page.waitForFunction(() => {
      const scene = window.testSceneRef.current
      return !scene.cameraMotion.active && !scene.resultCamera.active && !scene.viewTransition
    })
    await settle()
    assert.equal(await page.evaluate(() => window.testSceneRef.current.viewPreset), 0)
    await action('One public - zoom-out to ordinary bird’s-eye', () => page.keyboard.press('-'))
    await settle()
    if (recoil) {
      const before = await page.evaluate(readMeleeRouteState, scenario)
      assertMeleeRouteReady(before, true, scenario)
      await action('Two public 512px right drags: fixed half-turn before framing and attack', () => rotateRecoilCamera(page))
      await settle()
      const after = await page.evaluate(readMeleeRouteState, scenario)
      assertMeleeRouteReady(after, true, scenario)
      assert.equal(after.camera.position.angle, (before.camera.position.angle + 1024) & 2047)
      assert.equal(after.camera.position.x, before.camera.position.x)
      assert.equal(after.camera.position.y, before.camera.position.y)
      const gameplay = state => ({ turn: state.turn, selected: state.selected, paused: state.paused,
        speed: state.speed, inputMask: state.inputMask,
        actor: { id: state.actor.id, hp: state.actor.hp, target: state.actor.target, fight: state.actor.fight },
        target: { id: state.target.id, hp: state.target.hp, target: state.target.target, fight: state.target.fight } })
      assert.deepEqual(gameplay(after), gameplay(before), 'Paused camera setup must preserve route gameplay state')
      report.recoilCamera = { method: 'two public right-button drags (200,200) to (712,200)',
        nativeAngleDelta: 1024, before, after, gameplayUnchanged: true }
      save()
    }
    report.eligibility = await page.evaluate(readMeleeRouteState, scenario); save()
    assertMeleeRouteReady(report.eligibility, true, scenario)
    const readSetup = () => page.evaluate(scenario => {
      const scene = window.testSceneRef.current, w = scene.world, target = w.units.find(unit => unit.id === scenario.targetId)
      if (!target || target.kind !== scenario.targetKind || target.team !== scenario.targetTeam || target.hp <= 0) throw Error('Declared authored melee target unavailable')
      const rect = scene.mini.getBoundingClientRect()
      const gl = scene.renderer.getContext()
      return { turn: w.turn, selected: [...w.selected], paused: w.paused, speed: w.speed,
        environment: { viewport: { width: innerWidth, height: innerHeight }, dpr: devicePixelRatio,
          canvas: { width: scene.renderer.domElement.width, height: scene.renderer.domElement.height },
          drawingBuffer: { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight },
          renderer: gl.getParameter(gl.RENDERER),
          vendor: gl.getParameter(gl.VENDOR),
          version: gl.getParameter(gl.VERSION) },
        target: { id: target.id, kind: target.kind, team: target.team, x: target.x, z: target.z, hp: target.hp },
        minimap: { width: scene.mini.width, height: scene.mini.height,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          center: { x: Math.round((scene.viewPoint.x + 8) * 256), y: Math.round((-scene.viewPoint.z - 8) * 256) },
          heading: Math.round(scene.cameraBearing * 1024 / Math.PI),
          target: { x: Math.round((target.x + 8) * 256), y: Math.round((-target.z - 8) * 256) } } }
    }, scenario)
    let setup = await readSetup()
    report.setup = setup; save()
    assert.deepEqual(setup.selected, [scenario.actorId]); assert.equal(setup.paused, true); assert.equal(setup.speed, 1)
    assert.deepEqual(setup.environment.viewport, meleeArtworkViewport)
    assert.equal(setup.environment.dpr, 1)
    const needsPreparation = meleeCameraPreparation(setup.minimap, recoil).intermediate !== null
    const exposure = needsPreparation ? await page.evaluate(() => {
      const mini = window.testSceneRef.current.mini, rect = mini.getBoundingClientRect(), points = []
      for (let y = 2; y < mini.height - 2; y++) for (let x = 2; x < mini.width - 2; x++)
        if (document.elementFromPoint(rect.x + x / mini.width * rect.width, rect.y + y / mini.height * rect.height) === mini) points.push(y * mini.width + x)
      return points
    }) : []
    const exposed = new Set(exposure), m = setup.minimap
    const preparation = meleeCameraPreparation(m, recoil, point => exposed.has(
      Math.round((point.y - m.rect.y) / m.rect.height * m.height) * m.width +
      Math.round((point.x - m.rect.x) / m.rect.width * m.width)))
    if (preparation.intermediate) {
      const point = preparation.intermediate
      const pausedWorld = () => page.evaluate(() => {
        const world = window.testStore.getWorld()
        // Camera input updates only the documented lighting viewpoint.
        return JSON.stringify({ ...world, lightView: null })
      })
      const beforeWorld = await pausedWorld()
      report.cameraPreparation = { ...preparation, before: setup }; save()
      assert.equal(await page.evaluate(point => document.elementFromPoint(point.x, point.y) === window.testSceneRef.current.mini, point), true)
      await action('One bounded public minimap pan to admit the unchanged corridor offset', () => page.mouse.click(point.x, point.y))
      await page.mouse.move(400, 300)
      await page.waitForFunction(native => {
        const scene = window.testSceneRef.current, world = window.testStore.getWorld()
        const wrap = value => ((value + 32768) % 65536 + 65536) % 65536 - 32768
        return world.paused && !scene.cameraMotion.active &&
          Math.hypot(wrap(scene.cameraPosition.x - native.x), wrap(scene.cameraPosition.y - native.y)) < 512
      }, point.native, { timeout: 10000 })
      await settle()
      report.cameraPreparation.presentationClock = assertPausedCameraWorld(beforeWorld, await pausedWorld())
      const state = await page.evaluate(readMeleeRouteState, scenario)
      assertMeleeRouteReady(state, true, scenario)
      setup = await readSetup()
      const wrap = value => ((value + 32768) % 65536 + 65536) % 65536 - 32768
      const afterDistance = Math.hypot(wrap(setup.minimap.center.x - setup.minimap.target.x), wrap(setup.minimap.center.y - setup.minimap.target.y))
      assert.ok(preparation.beforeDistance - afterDistance > 512, 'Actual preparatory camera arrival must measurably approach target')
      Object.assign(report.cameraPreparation, { after: setup, afterDistance, serializedWorldInvariantPassed: true }); save()
    }
    const camera = report.cameraInput = meleeCameraInput(setup.minimap, recoil)
    save()
    assert.equal(await page.evaluate(point => document.elementFromPoint(point.x, point.y) === window.testSceneRef.current.mini, camera), true)
    await action(recoil ? 'Minimap camera at nearest declared target center, zero offset' : 'Minimap camera toward declared target plus fixed (0,+12) backing-pixel corridor offset', () => page.mouse.click(camera.x, camera.y))
    await settle()
    report.afterFocus = await page.evaluate(readMeleeRouteState, scenario); save()
    assertMeleeRouteReady(report.afterFocus, true, scenario)
    report.mapping = meleeAttackMapping(recoil); save()
    if (captureDiagnostic) {
      const origins = await captureDiagnostic.budget.pageOrigins(page)
      captureDiagnostic.budget.check()
      await page.evaluate(installCaptureProbe, { ...origins, episodeId: 'authored-m2-first-entry',
        canonicalPngByteLimit: 8388608, requestDigests: true, sourceProfile: 'melee-capture-diagnostic-960x720-dpr1' })
      captureDiagnostic.budget.check()
    }
    await page.evaluate(installMeleeFrameObserver, captureDiagnostic ? { mode: 'same-frame-ab-v1', mapping: report.mapping } :
      recoil ? { mode: 'recoil', mapping: report.mapping } : { mapping: report.mapping, scenarioKey: scenario.key })
    await button('Resume game')
    await page.waitForFunction(() => !window.testStore.getWorld().paused)
    report.afterResume = await page.evaluate(readMeleeRouteState, scenario); save()
    assertMeleeRouteReady(report.afterResume, false, scenario)
    const targetBounds = report.targetBounds = await page.evaluate(scenario => {
      const s = window.testSceneRef.current, canvas = s.renderer.domElement, rect = canvas.getBoundingClientRect()
      const g = s.unitMeshes.get(scenario.targetId), bounds = s.picking.personBounds(scenario.targetId, rect)
      if (!g?.visible || !bounds) return null
      return { x: rect.left + bounds.x, y: rect.top + bounds.y, width: bounds.width, height: bounds.height }
    }, scenario)
    save()
    assert.ok(targetBounds, 'Declared authored target must have rendered canvas bounds')
    report.targetHoverAttempts = []
    const targetPoint = await meleeTargetPoint(page, targetBounds, report.targetHoverAttempts, save, scenario.targetId)
    report.targetInput = targetPoint
    report.beforeAttack = await page.evaluate(readMeleeRouteState, scenario); save()
    assertMeleeRouteReady(report.beforeAttack, false, scenario)
    assert.equal(report.beforeAttack.actor.target, null)
    assert.equal(report.beforeAttack.actor.fight, null, 'Authored attacker must not already be fighting before the public order')
    await action('Public Shift+left attack click on declared target while running', () => shiftClickMeleeTarget(page, targetPoint))
    report.order = await page.evaluate(scenario => {
      const s = window.testSceneRef.current, w = window.testStore.getWorld(), u = w.units.find(unit => unit.id === scenario.actorId)
      return { turn: w.turn, lastOrderTurn: w.lastOrderTurn, stamp: s.renderer.info.render.frame,
        selected: [...w.selected], target: u.target, path: structuredClone(u.path),
        nativeCommands: u.native && { commands: [...u.native.commands], commandCursor: u.native.commandCursor,
          commandStatus: u.native.commandStatus, workTarget: u.native.workTarget }, paused: w.paused }
    }, scenario)
    save()
    assert.deepEqual(report.order.selected, [scenario.actorId]); assert.equal(report.order.target, scenario.targetId)
    assert.equal(report.order.paused, false)
    assert.ok(report.order.lastOrderTurn >= report.beforeAttack.turn && report.order.lastOrderTurn <= report.order.turn,
      'Public attack must record an issued command on the live logical timeline')
    if (followActor) await page.evaluate(installRecoilCameraFollow, { order: report.order, protocol: report.protocol, scenarioKey: scenario.key })
    await page.waitForFunction(() => window.__pndMeleeObservation.result.done || window.__pndRecoilCameraFollow?.result.error, null, { timeout: meleeAttackLimitMs })
    if (followActor) {
      report.cameraFollow = await page.evaluate(() => window.__pndRecoilCameraFollow.stop('observer-terminal'))
      assert.equal(report.cameraFollow.error, null)
      assert.ok(report.cameraFollow.visits.length > 0, 'Declared actor camera follow must execute')
    }
    await retainObservation()
    assert.ok(report.observation.samples.every(sample => sample.turn >= report.order.lastOrderTurn && sample.stamp > report.order.stamp),
      'Every melee sample must follow the actual public attack command')
    assert.equal(report.observation.error, null)
    for (const crop of report.observation.crops)
      assert.ok(crop.opaqueColors > 1, 'Same-frame canvas crop must not be blank')
    assert.equal(report.observation.done, true)
    report.acceptance = (recoil ? validateRecoilObservation : validateMeleeRunningObservation)(report.observation, report.mapping, scenario.key)
    if (captureDiagnostic) report.canonicalStatus = 'passed'
    await button('Pause game')
    if (captureDiagnostic) {
      assert.equal(report.captureDiagnostic.retention.status, 'complete-comparison-only')
      assert.equal(report.captureDiagnostic.cleanup.confirmed, true)
      await captureDiagnostic.screenshot(page, 'context')
    } else await page.screenshot({ path: resolve(output, `${label}-context.png`) })
  } catch (error) {
    failure = error; report.failure = { message: String(error), stack: error.stack }; save()
    if (!page.isClosed()) {
      try { report.failureState = await page.evaluate(readMeleeRouteState, scenario); save() }
      catch (diagnostic) { report.failureStateError = String(diagnostic) }
      try {
        const filename = `${label}-failure.png`
        if (captureDiagnostic) report.failureScreenshot = await captureDiagnostic.screenshot(page, 'failure')
        else {
          await page.screenshot({ path: resolve(output, filename), timeout: 2000 })
          report.failureScreenshot = { filename, sha256: sha256(readFileSync(resolve(output, filename))) }
        }
      } catch (diagnostic) { report.failureScreenshotError = String(diagnostic) }
    }
  }
  finally {
    clearTimeout(timer)
    if (followActor && !page.isClosed()) {
      try { report.cameraFollow = await page.evaluate(() => window.__pndRecoilCameraFollow?.stop('cleanup') ?? null) }
      catch (error) { report.errors.push(`Camera follow cleanup: ${error}`) }
    }
    try { await retainObservation() }
    catch (error) { report.errors.push(`Observer cleanup: ${error}`) }
    try {
      if (captureDiagnostic) {
        captureDiagnostic.budget.check()
        if (!page.isClosed()) await page.evaluate(() => {
          window.__pndMeleeObservation?.stop('diagnostic-cleanup')
          window.__pndMeleeObservation?.diagnosticOwner?.dispose()
        })
      } else { await context.close(); report.contextClosed = true }
    }
    catch (error) { report.errors.push(`Context cleanup: ${error}`) }
    report.status = failure || report.errors.length || report.timedOut ? 'failed' : 'passed'; save()
  }
  assert.equal(report.status, 'passed', `Ordinary ${label} browser case failed; see ${label}.json`)
  return report
}
