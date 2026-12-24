import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { setCampaignViewport } from '../scripts/tutorial-browser/m2-pointer-f8.mjs'
import { assertDelayedCampaignCallbacks } from '../scripts/tutorial-browser/campaign-message-ownership.mjs'

const checks = { summaryRejected: true, summaryPreserved: true, dismissPreserved: true, togglePreserved: true, oldSlotPreserved: true, currentSlotPreserved: true }
test('mounted callback receipt requires every ownership boundary, not truthy or absent evidence', () => {
  assertDelayedCampaignCallbacks(checks)
  for (const key of Object.keys(checks)) {
    for (const value of [false, undefined, 1, 'true']) assert.throws(() => assertDelayedCampaignCallbacks({ ...checks, [key]: value }))
    const absent = { ...checks }; delete absent[key]; assert.throws(() => assertDelayedCampaignCallbacks(absent))
  }
  assert.throws(() => assertDelayedCampaignCallbacks({ ...checks, extra: true }))
})
test('unpatched mounted-handler outcome is rejected with concrete retained old-slot mutation', () => {
  assert.throws(() => assertDelayedCampaignCallbacks({ ...checks, summaryRejected: false, dismissPreserved: false, oldSlotPreserved: false }))
})
test('browser episode uses mounted props, public Load and trusted Dismiss without replacing game functions', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/campaign-message-ownership.mjs', import.meta.url), 'utf8')
  assert.match(source, /key\.startsWith\('__reactProps'\)/)
  assert.match(source, /name: 'Load checkpoint', exact: true/)
  assert.match(source, /captured\.onSummary\(/)
  assert.match(source, /captured\.onDismiss\(\)/)
  assert.match(source, /name: 'Dismiss campaign message', exact: true/)
  assert.match(source, /event\.label === label && event\.trusted === true/)
  assert.doesNotMatch(source, /scene\.focus\s*=|store\.(?:change|publish|loadCheckpoint)\(|messages\.slots\[[^\]]+\]\s*=(?!=)/)
  assert.match(source, /not a naturally reproduced stale-click race/)
  assert.match(source, /does not establish stale focus or same-world slot-replacement/)
})

import { runInNewContext } from 'node:vm'
import { captureMountedCampaignCallbacks, replayMountedCampaignCallbacks, replayMountedCampaignToggle, assertCurrentCampaignDismiss } from '../scripts/tutorial-browser/campaign-message-ownership.mjs'
function mounted() {
  const message = { stringId: 641, serial: 0 }, world = { messages: { slots: [message] }, paused: true, turn: 121 }
  const summary = { isConnected: true, __reactPropsTest: { onClick() {} } }, dismiss = { isConnected: true, __reactPropsTest: { onClick() {} } }
  const details = { open: false, isConnected: true, __reactPropsTest: { onToggle() {} },
    cloneNode: () => ({ open: false, isConnected: false }), querySelector: selector => selector === 'summary' ? summary : dismiss }
  const store = { getWorld: () => world }, scene = { world }
  const window = { testStore: store, testSceneRef: { current: scene } }
  const document = { querySelector: () => details, addEventListener() {} }
  return { window, document, details, summary, dismiss, world, message, scene }
}
test('capture refuses absent/non-function mounted handlers and mismatched Scene', () => {
  for (const leaf of ['summary','dismiss']) for (const value of [undefined, 0, 'stub']) {
    const f = mounted(); f[leaf].__reactPropsTest.onClick = value
    assert.throws(() => runInNewContext(`(${captureMountedCampaignCallbacks.toString()})()`, f), /handlers unavailable/)
  }
  const toggle = mounted()
  delete toggle.details.__reactPropsTest.onToggle
  assert.throws(() => runInNewContext(`(${captureMountedCampaignCallbacks.toString()})()`, toggle), /handlers unavailable/)
  const f = mounted(); f.scene.world = {}; assert.throws(() => runInNewContext(`(${captureMountedCampaignCallbacks.toString()})()`, f), /Expected one settled/)
})
test('replay refuses nonreplacement worlds, reused messages and disconnected Scene', () => {
  for (const defect of ['world', 'message', 'scene']) {
    const f = mounted(); runInNewContext(`(${captureMountedCampaignCallbacks.toString()})()`, f)
    const newWorld = { paused: true, messages: { slots: [defect === 'message' ? f.message : { serial: 0, stringId: 641 }] } }
    f.window.testStore.getWorld = () => defect === 'world' ? f.world : newWorld
    f.window.testSceneRef.current = { world: newWorld, renderer: { domElement: { isConnected: defect !== 'scene' } } }
    assert.throws(() => runInNewContext(`(${replayMountedCampaignCallbacks.toString()})()`, f), /Public Load must establish/)
  }
})
test('public Dismiss acceptance rejects synthetic inputs, absent input or absent slot removal', () => {
  const passed = { sameWorld: true, removedExactSlot: true, inputs: [{ label: 'Dismiss campaign message', trusted: true }, { label: 'Read campaign message', trusted: true }] }
  assertCurrentCampaignDismiss(passed)
  for (const field of ['sameWorld','removedExactSlot']) assert.throws(() => assertCurrentCampaignDismiss({ ...passed, [field]: false }))
  for (let index = 0; index < 2; index++) {
    const bad = structuredClone(passed); bad.inputs[index].trusted = false; assert.throws(() => assertCurrentCampaignDismiss(bad))
    const missing = structuredClone(passed); missing.inputs.splice(index, 1); assert.throws(() => assertCurrentCampaignDismiss(missing))
  }
})

test('new browser episode follows every existing compact episode and uses a fresh bounded context', () => {
  const runner = readFileSync(new URL('../scripts/tutorial-browser/run.mjs', import.meta.url), 'utf8')
  const branch = runner.slice(runner.indexOf("} else if (selectedScenario === 'compact-message-layout')"), runner.indexOf("} else if (selectedScenario === 'm2-pointer-f8')"))
  assert.ok(branch.indexOf('runCompactDiagnosticEpisodes') < branch.indexOf('receipt.hypnotise'))
  assert.ok(branch.indexOf('receipt.hypnotise') < branch.indexOf('receipt.campaignMessageOwnership'))
  assert.equal((branch.match(/campaignCallbacks: true/g) ?? []).length, 1)
  assert.match(branch, /default\(\{ browser, url, output: out, fixture: m2Fixture, campaignCallbacks: true \}\)/)
  const m2 = readFileSync(new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url), 'utf8')
  assert.match(m2, /m2FunctionalLimitMs = 45000/)
  assert.match(m2, /\[compactMessages, pickingPaths, campaignCallbacks\]\.filter\(Boolean\)\.length <= 1/)
  assert.match(m2, /const context = await browser\.newContext/)
  assert.match(m2, /campaignCallbacks \? 'campaign-message-ownership'/)
  assert.match(m2, /report\.campaignMessageOwnership = \{\}/)
  assert.match(m2, /await checkCampaignMessageOwnership\(/)
  assert.match(runner, /campaignMessageOwnershipSha256: hash/)
})

test('public reload witnesses modal text then establishes explicit pause before stale callback capture', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/campaign-message-ownership.mjs', import.meta.url), 'utf8')
  const reload = source.slice(source.indexOf("name: 'Load checkpoint'"), source.indexOf('await settleOpeningMessages(page)'))
  assert.match(reload, /campaignCallbackWitness\.world\)\s+await bindGame\(page\)/)
  assert.ok(reload.indexOf('await page.waitForFunction(m2StartupReady)') > reload.indexOf('await bindGame(page)'))
  const load = source.slice(source.indexOf('await settleOpeningMessages(page)'), source.indexOf('// Publicly close the fresh message;'))
  assert.match(load, /report.afterLoadMessage = await openM2AuthoredMessage\(page\)/)
  assert.match(load, /await closeM2AuthoredMessage\(page\)/)
  assert.match(load, /!window.testSceneRef.current.messageModal/)
  assert.match(load, /name: 'Pause game', exact: true/)
  assert.ok(load.indexOf('closeM2AuthoredMessage') < load.indexOf("name: 'Pause game'"))
  assert.ok(load.indexOf("name: 'Pause game'") < load.indexOf('const reopened'))
  assert.match(load, /assert.equal\(reopened.serial, report.afterLoadMessage.serial/)
})

test('callback episode uses public modal close but retains actual summary and dismiss clicks', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/campaign-message-ownership.mjs', import.meta.url), 'utf8')
  assert.equal((source.match(/await closeM2AuthoredMessage\(page\)/g) ?? []).length, 3)
  assert.match(source, /await detail.locator\('summary'\).click\(\)\s+assert.notEqual/)
  assert.match(source, /await detail.getByRole\('button', \{ name: 'Dismiss campaign message', exact: true \}\).click\(\)/)
  assert.match(source, /assertCurrentCampaignDismiss\(report.currentDismiss\)/)
  assert.match(source, /assertDelayedCampaignCallbacks\(report.delayedChecks\)/)
})

test('toggle replay uses the captured handler and witnesses a closed live modal even with node reuse', () => {
  for (const mutate of [false, true]) {
    const f = mounted()
    let invoked = 0
    f.details.__reactPropsTest.onToggle = ({ currentTarget }) => {
      invoked++
      assert.notEqual(currentTarget, f.details)
      assert.equal(currentTarget.isConnected, false)
      assert.equal(currentTarget.open, true)
      if (mutate) f.details.open = false
    }
    runInNewContext(`(${captureMountedCampaignCallbacks.toString()})()`, f)
    f.details.open = true
    const world = { paused: true, turn: 121, messages: { slots: [{ serial: 0, stringId: 641 }] } }
    f.window.testStore.getWorld = () => world
    f.window.testSceneRef.current = { world, messageModal: true, renderer: { domElement: { isConnected: true } } }
    const receipt = runInNewContext(`(${replayMountedCampaignToggle.toString()})()`, f)
    assert.equal(invoked, 1)
    assert.equal(receipt.suppliedDetached, true)
    assert.equal(receipt.mountedNodeReused, true)
    assert.equal(receipt.before.open, true)
    assert.equal(receipt.after.open, !mutate)
    assert.equal(receipt.preserved, !mutate)
    if (mutate) assert.throws(() => assertDelayedCampaignCallbacks({ ...checks, togglePreserved: receipt.preserved }))
  }
})
test('only the two introductions use the smaller callback viewport and actual dimensions are checked', async () => {
  const full = { width: 1440, height: 1000 }
  let viewport
  const page = {
    async setViewportSize(size) { viewport = size },
    async evaluate(read) {
      return { ...runInNewContext(`(${read.toString()})()`, { innerWidth: viewport.width, innerHeight: viewport.height }) }
    },
  }
  assert.deepEqual(await setCampaignViewport(page), { width: 960, height: 540 })
  assert.deepEqual(await setCampaignViewport(page, full), full)
  page.setViewportSize = async () => {}
  await assert.rejects(setCampaignViewport(page), assert.AssertionError)

  const first = readFileSync(new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url), 'utf8')
  const second = readFileSync(new URL('../scripts/tutorial-browser/campaign-message-ownership.mjs', import.meta.url), 'utf8')
  const ordered = (source, steps) => {
    let index = -1
    for (const step of steps) {
      index = source.indexOf(step, index + 1)
      assert.notEqual(index, -1, step)
    }
  }
  ordered(first, ['await load.click()', 'if (compactMessages || pickingPaths || campaignCallbacks)',
    'report.introViewport = await setCampaignViewport(page)',
    'await settleOpeningMessages(page)', 'await page.setViewportSize(admissionViewport)', 'await openM2AuthoredMessage(page)',
    'assert.deepEqual(report.before.viewport, [admissionViewport.width, admissionViewport.height])', 'await checkCampaignMessageOwnership('])
  ordered(second, ['report.captured =', "name: 'Load checkpoint'", 'await bindGame(page)', 'await setCampaignViewport(page)',
    'await settleOpeningMessages(page)', 'await setCampaignViewport(page, admissionViewport)', 'await openM2AuthoredMessage(page)',
    'await detail.locator(\'summary\').click()', "name: 'Dismiss campaign message'", 'await page.screenshot('])
})
