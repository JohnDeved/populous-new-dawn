import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createStartedWorld } from './level-start-fixture.mjs'
import { interruptFlyby } from '../app/flyby.ts'
import { dismantleBuilding } from '../app/live-building-entry.ts'
import {
  createBoundary,
  replaceBetweenPaints,
  advanceDismantle,
} from '../scripts/tutorial-browser/building-panel-fixture.mjs'
import {
  assertReplacement,
  assertCompletion,
  buildingDesktopReady,
  buildingPanelIdentityLimitMs,
  captureBuildingDesktop,
  finishBuildingPanelIdentity,
} from '../scripts/tutorial-browser/building-panel-identity.mjs'
import { browserCapMs } from '../scripts/tutorial-browser/scenario-policy.mjs'

// Exercise the actual serialized predicate without rendering or forcing a resize.
function desktopFixture() {
  const world = { paused: true, turn: 53, inputMask: 0 }
  const canvas = { width: 1240, height: 1000, isConnected: true }
  const render = { frame: 17 }
  const scene = {
    world,
    isCurrent: () => true,
    renderer: { domElement: canvas, info: { render } },
  }
  const window = {
    innerWidth: 1440,
    innerHeight: 1000,
    testSceneRef: { current: scene },
    testStore: { getWorld: () => world },
  }
  const shell = { scale: '2' }
  const context = {
    window,
    document: { querySelector: selector => selector === '.game-shell' ? shell : null },
    getComputedStyle: node => ({
      getPropertyValue: name => name === '--hud-scale' ? node.scale : '',
    }),
    paused: { scene, world, turn: world.turn, frame: 16 },
  }
  const ready = () => runInNewContext(`(${buildingDesktopReady.toString()})(paused)`, context)
  return { ready, window, world, scene, canvas, render, shell }
}

test('building startup waits for the full desktop, HUD, canvas and a subsequent frame', () => {
  const { ready, window, canvas, shell, render } = desktopFixture()
  for (const [object, key, value] of [
    [window, 'innerWidth', 960],
    [window, 'innerHeight', 540],
    [shell, 'scale', '1'],
    [canvas, 'width', 860],
    [canvas, 'height', 540],
    [canvas, 'isConnected', false],
    [render, 'frame', 16],
  ]) {
    const saved = object[key]
    object[key] = value
    assert.equal(ready(), false, key)
    object[key] = saved
    assert.equal(ready(), true)
  }
})

test('building startup rejects a replaced or advancing scene even at the correct size', () => {
  for (const change of [
    ({ window, scene }) => { window.testSceneRef.current = { ...scene } },
    ({ window, world }) => { window.testStore.getWorld = () => ({ ...world }) },
    ({ scene, world }) => { scene.world = { ...world } },
    ({ scene }) => { scene.isCurrent = () => false },
    ({ world }) => { world.paused = false },
    ({ world }) => { world.inputMask = 1 },
    ({ world }) => { world.turn++ },
  ]) {
    const fixture = desktopFixture()
    change(fixture)
    assert.throws(fixture.ready, /Paused building scene changed/)
  }
})

// Test framing and transport here. The browser run supplies the actual raster.
function captureFixture() {
  const window = { innerWidth: 1440, innerHeight: 1000, devicePixelRatio: 1 }
  const fonts = Promise.withResolvers()
  const document = { fonts: { ready: fonts.promise } }
  const page = {
    evaluate: async callback =>
      structuredClone(await runInNewContext(`(${callback})()`, { document, window })),
  }
  const bytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000005a0000003e80000000049454e44ae426082', 'hex'
  )
  const calls = []
  const surface = {
    async send(...args) {
      calls.push(args)
      return { data: bytes.toString('base64') }
    },
  }
  const capture = () => captureBuildingDesktop(page, surface)
  return { window, fonts, bytes, calls, surface, capture }
}

test('desktop captures wait for fonts and keep the full lossless viewport', async () => {
  const f = captureFixture()
  const result = f.capture()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(f.calls, [])
  f.fonts.resolve()
  assert.deepEqual(await result, f.bytes)
  assert.deepEqual(f.calls, [['Page.captureScreenshot', {
    format: 'png', fromSurface: true, captureBeyondViewport: false, optimizeForSpeed: true,
  }]])
  for (const key of ['innerWidth', 'innerHeight', 'devicePixelRatio']) {
    f.window[key]++
    await assert.rejects(f.capture(), assert.AssertionError)
    f.window[key]--
  }
  assert.equal(f.calls.length, 1)
  for (const index of [0, 19, 23, f.bytes.length - 1]) {
    f.bytes[index] ^= 1
    await assert.rejects(f.capture(), assert.AssertionError)
    f.bytes[index] ^= 1
  }
})

test('font readiness and screenshot share one deadline with no late capture', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const waitForFonts of [true, false]) {
    const f = captureFixture()
    const transport = Promise.withResolvers()
    f.surface.send = () => {
      f.calls.push('capture')
      return transport.promise
    }
    const failed = assert.rejects(f.capture(), /capture exceeded 10s/)
    t.mock.timers.tick(9999)
    if (!waitForFonts) f.fonts.resolve()
    await new Promise(resolve => setImmediate(resolve))
    t.mock.timers.tick(1)
    await failed
    f.fonts.resolve()
    transport.resolve({ data: f.bytes.toString('base64') })
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(f.calls, waitForFonts ? [] : ['capture'])
  }
})

test('hosted fixture uses actual allocation, admission and phased worker dismantling without disabling world callbacks', () => {
  const world = createStartedWorld()
  // Source fixture's supplied public-Skip boundary; browser uses the visible button.
  interruptFlyby(world.flyby, { x: 0, y: 0, angle: 0, zoom: 0 })
  world.inputMask = 0
  world.paused = true
  const flags = world.manaWorld.gameFlags
  const scene = {
    world,
    isCurrent: () => true,
    focus() {},
    startGroundView() {},
    updateCameraMotion() {},
    onChange() {},
    renderer: { info: { render: { frame: 5 } } },
    previous: 12,
    buildingPanels: new Map(),
  }
  const witness = createBoundary(scene)
  const panel = { hidden: false, isConnected: true, children: [{}, { dataset: { person: '' } }] }
  scene.buildingPanels.set(witness.old.id, panel)
  const replacement = replaceBetweenPaints(witness)
  assertReplacement(replacement)
  assert.equal(world.paused, true)
  assert.equal(world.manaWorld.gameFlags, flags, 'No computer/gameplay suppression flags')
  assert.equal(world.selected.length, 0)
  assert.equal(witness.unit.inside, witness.building.id)
  assert.equal(scene.buildingPanels.get(witness.building.id), panel)
  assert.throws(() => advanceDismantle(witness, false), /Visible button/)
  // Source-only fixture contract: browser episode must obtain this via a real
  // visible locator click. This test is not that rendered acceptance.
  dismantleBuilding(world, witness.building)
  const partial = advanceDismantle(witness, false)
  assert.ok(partial.hp > 0 && partial.progress > 0 && partial.progress < 1)
  assert.equal(partial.removed, false)
  const completed = advanceDismantle(witness, true)
  assertCompletion(completed)
  assert.equal(world.paused, true)
  assert.equal(world.manaWorld.gameFlags, flags)
})

test('browser receipt rejects intervening paint, deletion shortcut and missing real timber', () => {
  const replacement = {
    oldHp: 0,
    samePanel: true,
    frameBefore: 5,
    frameAfter: 5,
    personBefore: '',
    personAfter: '',
    entryTurns: 3,
    id: 1023,
    person: 1100,
  }
  assertReplacement(replacement)
  for (const change of [
    { frameAfter: 6 },
    { samePanel: false },
    { personAfter: '1100' },
    { oldHp: 1 },
    { entryTurns: 0 },
  ])
    assert.throws(() => assertReplacement({ ...replacement, ...change }))
  const completed = {
    hp: 0,
    removed: true,
    dismantled: true,
    personAlive: true,
    inside: null,
    recoveredTimber: 5,
    expectedTimber: 5,
  }
  assertCompletion(completed)
  for (const change of [
    { dismantled: false },
    { removed: false },
    { personAlive: false },
    { inside: 1023 },
    { recoveredTimber: 0 },
  ])
    assert.throws(() => assertCompletion({ ...completed, ...change }))
})

test('hosted building witness is query-gated and preserves finite cases within Tutorial aggregate headroom', () => {
  const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  const fixture = read('scripts/tutorial-browser/fixture/main.tsx'),
    runner = read('scripts/tutorial-browser/run.mjs'),
    scenario = read('scripts/tutorial-browser/building-panel-identity.mjs')
  assert.match(fixture, /get\('building-panel-identity'\) === '1'/)
  assert.match(fixture, /import\('\.\.\/building-panel-fixture\.mjs'\)/)
  assert.equal(buildingPanelIdentityLimitMs, 45000)
  assert.equal(browserCapMs('tutorial'), 240000)
  for (const name of [
    'result',
    'selectorInspection',
    'sceneryPlacement',
    'm2PointerF8',
    'spellProjection',
    'buildingPanelIdentity',
  ])
    assert.match(runner, new RegExp(`receipt\\.${name} = await`))
  assert.match(
    runner,
    /if \(selectedScenario === 'building-panel-edges'\) receipt\.buildingPanelIdentity = await/
  )
  assert.match(runner, /buildingIdentityScenarioSha256: hash\(buildingIdentityScenario\)/)
  assert.match(scenario, /await occupant\.click\(\)/)
  assert.match(scenario, /await panel\.locator\('\.dismantle-control'\)\.click\(\)/)
  assert.doesNotMatch(scenario, /force: true|dispatchEvent|\.evaluate\([^\n]*\.click\(/)
})

test('browser witness cleanup preserves failures instead of passing timeouts or console errors', async t => {
  const output = mkdtempSync(join(tmpdir(), 'pnd-building-identity-'))
  t.after(() => rmSync(output, { recursive: true, force: true }))
  const cleanup = []
  const detachError = Error('detach')
  const original = Error('capture')
  await assert.rejects(finishBuildingPanelIdentity({
    surface: { async detach() { cleanup.push('detach'); throw detachError } },
    context: { async close() { cleanup.push('close') } },
    report: { errors: [] },
    failure: original,
    output,
  }), error => {
    assert.deepEqual(error.errors, [original, detachError])
    return true
  })
  assert.deepEqual(cleanup, ['detach', 'close'])
  for (const boundary of [
    { timedOut: true },
    { errors: ['boom'] },
    { failure: Error('assertion') },
  ]) {
    let closed = false
    const report = { errors: [], ...boundary }
    const message = boundary.timedOut ? /45-second bound/
      : boundary.errors ? /Runtime errors/ : /assertion/
    await assert.rejects(
      finishBuildingPanelIdentity({
        context: {
          async close() {
            closed = true
          },
        },
        report,
        output,
        ...(Object.hasOwn(boundary, 'failure') ? { failure: boundary.failure } : {}),
      }),
      error => {
        assert.ok(error instanceof AggregateError)
        assert.equal(error.errors.length, 1)
        assert.match(String(error.errors[0]), message)
        return true
      }
    )
    assert.equal(closed, true)
    assert.equal(report.status, 'failed')
    assert.equal(report.failures.length, 1)
    assert.match(report.failures[0].message, message)
  }
})
