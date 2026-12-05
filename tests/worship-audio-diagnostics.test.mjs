import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
import { snapshotWorshipAudio } from '../scripts/tutorial-browser/worship-acquisition-audio.mjs'
const snapshot = window => JSON.parse(JSON.stringify(vm.runInNewContext(`(${snapshotWorshipAudio.toString()})()`, { window })))
test('missing probe is explicit', () => {
  assert.deepEqual(snapshot({}), { present: false })
})
test('snapshot preserves owner state and discloses incomplete decode/play', () => {
  const sound = { enabled: false, context: { state: 'running' }, buffers: new Map([['sound-169', {}]]), active: new Set(), music: { element: { readyState: 2, paused: true, error: { code: 3 } } }, disposed: false }
  const result = { trusted: true, error: 'x'.repeat(900) }
  const before = structuredClone({ sound, result })
  const row = snapshot({ __pndWorshipAudioProbe: { sound, result } })
  assert.equal(row.done, false); assert.equal(row.enabled, false)
  assert.equal(row.decodedSamples, 1); assert.equal(row.acquisitionDecoded, true)
  assert.equal(row.musicReadyState, 2); assert.equal(row.musicPaused, true)
  assert.equal(row.musicErrorCode, 3); assert.equal(row.error.length, 512)
  assert.deepEqual({ sound, result }, before)
})
test('disposed owner snapshot supports absent music and closed context', () => {
  const row = snapshot({ __pndWorshipAudioProbe: { sound: { buffers: new Map(), active: new Set(), music: null, context: { state: 'closed' }, disposed: true }, result: { done: true } } })
  assert.equal(row.done, true); assert.equal(row.contextState, 'closed')
  assert.equal(row.musicReadyState, null); assert.equal(row.acquisitionDecoded, false)
})
test('diagnostics retain cap, terminal assertions and no retry', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/worship-panel-lifecycle.mjs', import.meta.url), 'utf8')
  assert.match(source, /worshipPanelLifecycleLimitMs = 35000/)
  assert.match(source, /audioDiagnosticPending \|\| audioDiagnosticAttempts >= 140/)
  assert.match(source, /clearInterval\(audioDiagnosticTimer\)/)
  assert.match(source, /assertWorshipAudio\(report.acquisitionAudio\)/)
  assert.match(source, /assert.equal\(report.status, 'passed'/)
})

test('audio capture begins once before panel work but validation remains after every stale assertion', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/worship-panel-lifecycle.mjs', import.meta.url), 'utf8')
  const ordered = [
    "await button('Pause game').click()",
    'await page.evaluate(installWorshipAudioProbe)',
    "await page.locator('[data-worship-audio-probe]').click()",
    'const acquisition = page.evaluate',
    'report.setup = await page.evaluate',
    'assert.equal(report.stale.length, 5)',
    'assert.ok(report.stale.every(x => x.unchanged))',
    'const captured = await Promise.race([acquisition',
    'if (captured.error) throw captured.error',
    'report.acquisitionAudio = captured.result',
    'assertWorshipAudio(report.acquisitionAudio)',
  ].map(text => source.indexOf(text))
  assert.ok(ordered.every((offset, index) => offset >= 0 && (index === 0 || ordered[index - 1] < offset)))
  assert.equal(source.match(/page.evaluate\(installWorshipAudioProbe\)/g).length, 1)
  assert.equal(source.match(/data-worship-audio-probe.*click\(\)/g).length, 1)
  assert.equal(source.match(/const acquisition = page.evaluate/g).length, 1)
  assert.match(source, /Worship audio did not finish and close within 10 seconds after panel checks'\)\), 10000/)
  assert.match(source, /clearTimeout\(waitTimer\)/)
})

test('the actual capture waits for both terminal result and closed AudioContext, and returns unmodified evidence', async () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/worship-panel-lifecycle.mjs', import.meta.url), 'utf8')
  const body = source.match(/const acquisition = page\.evaluate\((async \(\) => \{[\s\S]*?\n    \})\)\.then/)
  assert.ok(body, 'exact browser capture must resolve by value in a single evaluation')
  const waiting = []
  const probe = {
    result: { trusted: true, enabled: true, matchingSources: 1, done: false },
    sound: { context: { state: 'running' } },
  }
  const evaluate = window => vm.runInNewContext(`(${body[1]})()`, {
    window,
    setTimeout: resolve => waiting.push(resolve),
  })
  let captured
  const result = evaluate({ __pndWorshipAudioProbe: probe }).then(value => { captured = value })
  assert.equal(waiting.length, 1)
  probe.result.done = true
  waiting.shift()()
  await Promise.resolve()
  assert.equal(waiting.length, 1, 'a terminal probe with a live context is not ready')
  assert.equal(captured, undefined)
  probe.sound.context.state = 'closed'
  waiting.shift()()
  await result
  assert.deepEqual({ ...captured }, { ...probe.result, contextClosed: true })
  assert.equal(probe.result.contextClosed, undefined)
  await assert.rejects(evaluate({}), /Trusted audio click did not create its probe/)
})
