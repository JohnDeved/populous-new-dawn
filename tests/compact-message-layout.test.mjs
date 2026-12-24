import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import {
  assertCompactMessageWitness,
  compactMessageCases,
  diagnosticMetricIds,
  readCompactFrame,
} from '../scripts/tutorial-browser/compact-message-layout.mjs'
import runM2Functional, {
  m2DiagnosticLayout,
  m2FunctionalLimitMs,
  compactBudgetMs,
  startCompactBudget,
  runCompactDiagnosticEpisodes,
  showHutRefusal,
  prepareCompactFeedback,
} from '../scripts/tutorial-browser/m2-pointer-f8.mjs'
import { browserCapMs } from '../scripts/tutorial-browser/scenario-policy.mjs'
import { hudScale } from '../app/hud-layout.ts'
import { pickingPathMetricIds, pickingPathViewports } from '../scripts/tutorial-browser/picking-path-readout.mjs'

const box = (left, top, right, bottom) => ({ left, top, right, bottom })
const text = (bounds, value) => ({
  ...bounds,
  text: value,
  fragments: [bounds],
  clips: [],
  contentFits: true,
  fontSize: 12,
  lineHeight: '18px',
})
function clearWitness() {
  const panel = {
    ...box(72, 241, 412, 341),
    text: 'Authored campaign text',
    contentFits: true,
    closeActionable: true,
  }
  return {
    layout: {
      ...box(428, 8, 892, 317),
      pause: box(840, 341, 898, 360),
      rowsFit: true,
      pointerTail: '1.0 / 2.0 ms',
      overflow: false,
      events: 'none',
      exportFits: true,
      exportActionable: true,
      pauseActionable: true,
      pauseText: 'Paused',
      pausePointerEvents: 'none',
      campaignPanels: [panel],
      interactiveUi: [
        { ...box(0, 0, 72, 360), name: 'native-hud' },
        { ...panel, name: 'campaign-panel' },
      ],
    },
    witness: {
      viewport: [900, 360],
      overflow: false,
      worldMessages: [text(box(80, 8, 412, 78), 'Authored active objective')],
      campaignText: [text(box(86, 255, 398, 327), 'Authored campaign text')],
      diagnosticRows: Array.from({ length: 15 }, () =>
        text(box(435, 140, 654, 157), 'Diagnostic label/value')
      ),
      diagnosticFields: diagnosticMetricIds.map(metric => ({
        metric,
        ...text(box(435, 140, 654, 157), 'Measured value'),
      })),
      diagnosticTextRuns: [
        { text: 'First leaf', fragments: [box(435, 20, 480, 32)], clips: [] },
        { text: 'Second leaf', fragments: [box(490, 20, 550, 32)], clips: [] },
      ],
    },
  }
}

test('serialized diagnostic layout excludes only explicitly collapsed picking rows', () => {
  const good = clearWitness()
  const node = bounds => ({
    bounds,
    clientWidth: bounds.right - bounds.left,
    clientHeight: bounds.bottom - bounds.top,
    scrollWidth: bounds.right - bounds.left,
    scrollHeight: bounds.bottom - bounds.top,
    getBoundingClientRect() { return this.bounds },
    getClientRects() { return this.bounds.right > this.bounds.left ? [this.bounds] : [] },
  })
  const zero = box(0, 0, 0, 0), rowBounds = box(435, 140, 654, 157)
  const picking = { hidden: true }
  const mandatory = Array.from({ length: 15 }, () => ({ ...node(rowBounds), closest: () => null }))
  const optional = pickingPathMetricIds.slice(1).map(() => ({
    ...node(zero),
    closest(selector) {
      assert.equal(selector, '.fps-picking[hidden]')
      return picking.hidden ? picking : null
    },
  }))
  const pause = { ...node(good.layout.pause), getAttribute: name => name === 'aria-label' ? 'Paused' : null }
  const resume = { ...node(box(10, 330, 30, 350)), disabled: false }
  resume.closest = selector => selector === 'button' ? resume : null
  const exportButton = node(box(435, 270, 550, 290))
  const exportStatus = node(box(435, 294, 550, 310))
  const close = node(box(380, 245, 405, 265))
  const campaign = {
    ...node(good.layout.campaignPanels[0]),
    querySelector: selector => selector === 'p' ? { textContent: 'Authored campaign text' } : close,
  }
  const overlay = {
    ...node(good.layout),
    querySelector: selector => ({
      '.fps-export': exportButton,
      '[data-metric="export-status"]': exportStatus,
      '[data-metric="pointer-tail"]': { textContent: good.layout.pointerTail },
    })[selector],
    querySelectorAll: selector => {
      assert.equal(selector, 'dl > div')
      return [...mandatory, ...optional]
    },
  }
  // Execute the actual page-serialized witness, not a fixture's rowsFit result.
  // DOM geometry is controlled here; rendered CSS remains a separate browser gate.
  const readLayout = runInNewContext(`(${m2DiagnosticLayout.toString()})`, {
    innerWidth: 900,
    getComputedStyle: () => ({ visibility: 'visible', pointerEvents: 'none' }),
    document: {
      documentElement: { scrollWidth: 900 },
      querySelector: selector => ({
        '[data-original-pause-status]': pause,
        'button[aria-label="Resume game"]': resume,
      })[selector] ?? null,
      querySelectorAll: selector => selector === '.campaign-messages details[open]>div' ? [campaign] : [],
      elementFromPoint: (x, y) => [resume, exportButton, close].find(({ bounds: r }) =>
        x >= r.left && x <= r.right && y >= r.top && y <= r.bottom),
    },
  })
  const layout = () => readLayout(overlay)
  assert.equal(layout().pauseText, 'Paused')
  assert.equal(layout().pausePointerEvents, 'none')
  assert.equal(layout().pauseActionable, true)
  resume.disabled = true
  assert.equal(layout().pauseActionable, false, 'Resume actionability belongs to the distinct public button')
  resume.disabled = false
  assert.equal(optional.length, 7)
  assertCompactMessageWitness(layout(), good.witness, 900, 360)
  for (const damaged of [zero, box(427, 140, 654, 157), box(435, 140, 893, 157),
    box(435, 7, 654, 157), box(435, 140, 654, 318)]) {
    mandatory[0].bounds = damaged
    assert.equal(layout().rowsFit, false, 'mandatory hidden or out-of-panel rows cannot be skipped')
  }
  mandatory[0].bounds = rowBounds
  mandatory[0].scrollWidth++
  assert.equal(layout().rowsFit, false, 'mandatory horizontal clipping must still fail')
  mandatory[0].scrollWidth--
  picking.hidden = false
  assert.equal(layout().rowsFit, false, 'unhidden optional rows must have visible in-panel geometry')
  for (const row of optional) Object.assign(row, node(rowBounds))
  assert.equal(layout().rowsFit, true, 'expanded optional rows are measured too')
  optional[0].bounds = box(435, 140, 893, 157)
  assert.equal(layout().rowsFit, false, 'expanded optional rows cannot escape panel bounds')
  optional[0].bounds = rowBounds
  optional[0].scrollWidth++
  assert.equal(layout().rowsFit, false, 'expanded optional horizontal clipping must still fail')
})

test('compact message acceptance rejects status occlusion, clipping, missing content and unreachable controls', () => {
  const good = clearWitness()
  assertCompactMessageWitness(good.layout, good.witness, 900, 360)
  for (const damage of [
    ({ witness }) => {
      witness.viewport = [1440, 1000]
    },
    ({ witness }) => {
      witness.worldMessages = []
    },
    ({ witness }) => {
      witness.campaignText = []
    },
    ({ witness }) => {
      witness.diagnosticRows.pop()
    },
    ({ witness }) => {
      witness.diagnosticFields.pop()
    },
    ({ witness }) => {
      witness.diagnosticFields.find(node => node.metric === 'renderer').contentFits = false
    },
    ({ witness }) => {
      witness.worldMessages[0] = text(box(309, 296, 693, 348), 'Old overlapping objective')
    },
    ({ witness }) => {
      witness.worldMessages[0].contentFits = false
    },
    ({ witness }) => {
      witness.worldMessages[0].fragments[0].right = 430
    },
    ({ witness }) => {
      witness.worldMessages[0].fontSize = 10
    },
    ({ witness }) => {
      witness.worldMessages[0].lineHeight = '14px'
    },
    ({ witness }) => {
      witness.worldMessages[0].fragments = []
    },
    ({ witness }) => {
      witness.overflow = true
    },
    ({ layout }) => {
      layout.exportActionable = false
    },
    ({ layout }) => {
      layout.campaignPanels[0].closeActionable = false
    },
    ({ layout }) => {
      layout.pauseActionable = false
    },
    ({ layout }) => { layout.pause.right -= 8 },
    ({ layout }) => { layout.pause.bottom -= 8 },
    ({ layout }) => { layout.pausePointerEvents = 'auto' },
    ({ layout }) => {
      layout.rowsFit = false
    },
  ]) {
    const bad = structuredClone(good)
    damage(bad)
    assert.throws(() => assertCompactMessageWitness(bad.layout, bad.witness, 900, 360))
  }
})

test('compact text witnesses reject empty-area and inverted fragments without rejecting ancillary zero-area ranges', () => {
  for (const target of ['worldMessages', 'campaignText', 'diagnosticRows', 'diagnosticFields', 'diagnosticTextRuns']) {
    for (const damage of [
      fragment => { fragment.right = fragment.left },
      fragment => { fragment.bottom = fragment.top },
      fragment => { fragment.right = fragment.left - 1 },
      fragment => { fragment.bottom = fragment.top - 1 },
      fragment => { fragment.left = Number.NaN },
    ]) {
      const bad = clearWitness()
      damage(bad.witness[target][0].fragments[0])
      assert.throws(() => assertCompactMessageWitness(bad.layout, bad.witness, 900, 360))
    }
    for (const damage of [
      fragment => { fragment.right = fragment.left - 1 },
      fragment => { fragment.left = Number.NaN },
    ]) {
      const mixed = clearWitness(), node = mixed.witness[target][0]
      const invalid = { ...node.fragments[0] }
      damage(invalid)
      node.fragments.push(invalid)
      assert.throws(() => assertCompactMessageWitness(mixed.layout, mixed.witness, 900, 360))
    }
    const good = clearWitness(), node = good.witness[target][0]
    const fragment = node.fragments[0]
    node.fragments.push({ ...fragment, right: fragment.left, bottom: fragment.top })
    assertCompactMessageWitness(good.layout, good.witness, 900, 360)
  }
})

test('real FPS font overhang is allowed only inside actual clipping and non-overlap boundaries', () => {
  const good = clearWitness()
  // Retained run 39175629111 / artifact 12154202752, Automatic 900x360:
  // 26px font with 28.6px line-height has a 30px text Range, not a clipped glyph.
  const fps = {
    metric: 'fps',
    ...text(box(435, 34.390625, 463.921875, 62.984375), '24'),
    fragments: [box(435, 33.390625, 463.921875, 63.390625)],
    fontSize: 26,
    lineHeight: '28.6px',
  }
  good.witness.diagnosticFields[0] = fps
  good.witness.diagnosticTextRuns[0] = { text: fps.text, fragments: fps.fragments, clips: [] }
  assertCompactMessageWitness(good.layout, good.witness, 900, 360)
  const clipping = {
    ...box(435, 34.390625, 463.921875, 62.984375),
    name: 'actual-parent', clipX: true, clipY: false,
    overflowX: 'clip', overflowY: 'visible', contain: 'none', clipPath: 'none', clip: 'auto',
  }
  const horizontalOnly = structuredClone(good)
  horizontalOnly.witness.diagnosticFields[0].clips = [clipping]
  assertCompactMessageWitness(horizontalOnly.layout, horizontalOnly.witness, 900, 360)
  for (const damage of [
    ({ witness }) => {
      witness.diagnosticFields[0].clips = [{ ...clipping, clipY: true, overflowY: 'hidden' }]
    },
    ({ witness }) => {
      witness.diagnosticTextRuns[0].clips = [{ ...clipping, clipY: true, contain: 'paint' }]
    },
    ({ witness }) => {
      witness.diagnosticFields[0].fragments[0].top = 7
    },
    ({ witness }) => {
      witness.diagnosticTextRuns[1].fragments = witness.diagnosticTextRuns[0].fragments
    },
    ({ witness }) => {
      witness.diagnosticTextRuns[0].clips = [{ ...clipping, clipPath: 'inset(2px)' }]
    },
    ({ witness }) => {
      witness.diagnosticTextRuns = []
    },
  ]) {
    const bad = structuredClone(good)
    damage(bad)
    assert.throws(() => assertCompactMessageWitness(bad.layout, bad.witness, 900, 360))
  }
})

test('compact preferences use public controls with genuine text geometry and F8-off restoration', () => {
  assert.deepEqual(compactMessageCases, [
    {
      preference: 'auto',
      label: 'Automatic',
      sizes: [
        [900, 360],
        [640, 480],
      ],
    },
    {
      preference: '4',
      label: '400%',
      sizes: [
        [900, 360],
        [640, 480],
      ],
    },
  ])
  const source = readFileSync(
    new URL('../scripts/tutorial-browser/compact-message-layout.mjs', import.meta.url),
    'utf8'
  )
  for (const control of [
    'Game settings',
    'Options',
    'Browser compatibility and help',
    'HUD size',
    'Back to Options',
    'Continue Game',
  ])
    assert.ok(source.includes(control))
  assert.match(source, /await setting\.selectOption\(preference\)/)
  assert.match(source, /range\.getClientRects\(\)/)
  assert.match(source, /style\.overflowX/)
  assert.match(source, /style\.overflowY/)
  assert.match(source, /style\.contain/)
  assert.match(source, /parent\.clientLeft \+ parent\.clientWidth/)
  assert.match(source, /parent\.clientTop \+ parent\.clientHeight/)
  assert.ok(source.indexOf('await page.screenshot({ path: resolve(output, screenshot) })') <
    source.indexOf('assertCompactMessageWitness(layout, witness, width, height)', source.indexOf('report.cases.push(sample)')))
  assert.match(
    source,
    /node\.scrollWidth <= node\.clientWidth && node\.scrollHeight <= node\.clientHeight/
  )
  assert.match(source, /assert\.deepEqual\(\s*restored,\s*before/)
  assert.doesNotMatch(
    source,
    /localStorage\.setItem|force:|\.tick\(|\.setWorld\(|\.startMission\(|style\.setProperty|document\.querySelector[^\n]+\.click\(/
  )
  for (const [width, height] of [
    [900, 360],
    [640, 480],
  ]) {
    for (const preference of ['1', '1.5', '2', '2.5', '3', '4'])
      assert.equal(
        hudScale(width, height, preference),
        hudScale(width, height, 'auto'),
        'Source-proven compact scaling equivalence is not a claim every preference was browser tested'
      )
  }
})

test('compact coexistence changes placement and whitespace only within diagnostic conditions', () => {
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8')
  assert.match(css, /\.game-status\{display:contents\}/)
  assert.match(page, /<div className="game-status">/)
  const bounded = css.slice(
    css.indexOf('/* At the bounded 640x480'),
    css.indexOf('.primary-button,.secondary-button')
  )
  assert.match(bounded, /min-width:640px/)
  assert.match(bounded, /min-height:480px/)
  assert.match(
    bounded,
    /\.game-shell:has\(\.fps-graph\):has\(\.campaign-messages details\[open\]\):has\(\.world-message\)/
  )
  assert.match(bounded, /display:grid;gap:8px/)
  assert.doesNotMatch(
    bounded,
    /font-size|line-height|overflow:hidden|display:none|visibility:hidden|scale\(/
  )
})

test('separate compact hosted scenario retains shared bounds and existing groups', () => {
  assert.equal(m2FunctionalLimitMs, 45000)
  assert.equal(browserCapMs('compact-message-layout'), 180000)
  const runner = readFileSync(
    new URL('../scripts/tutorial-browser/run.mjs', import.meta.url),
    'utf8'
  )
  const scenario = readFileSync(
    new URL('../scripts/tutorial-browser/m2-pointer-f8.mjs', import.meta.url),
    'utf8'
  )
  assert.match(runner, /compactMessageScenarioSha256: hash/)
  assert.match(runner, /await[^\n]+\.runCompactDiagnosticEpisodes\(\{ browser, url, output: out, fixture: m2Fixture, report: receipt \}\)/)
  assert.match(
    scenario,
    /if \(compactMessages\) \{\s+const \{ checkCompactMessages \} = await import/
  )
  assert.match(scenario, /pickingPaths \? 'picking-path-readout' : compactMessages \? 'compact-message-layout' : 'm2-pointer-f8'/)
  assert.match(scenario, /fileName: `\$\{scenario\}\.json`/)
  assert.ok(scenario.indexOf('startCompactBudget({ report, stage') < scenario.indexOf('await page.goto'))
  assert.match(scenario, /assert\.equal\(report\.before\.paused, true,[^\n]+\n\s+compactBudget\.enterExercise\(\)/)
  const exercise = scenario.slice(scenario.indexOf('await checkCompactMessages('), scenario.indexOf('compactBudget.finish()') + 'compactBudget.finish()'.length)
  assert.match(exercise, /await checkCompactMessages\([^\n]+\)\s+report\.after = await observe\(\)/)
  assert.match(exercise, /assertM2Input\(report\.before, report\.after\)\s+assert\.equal\(report\.after\.paused, true\)/)
  assert.match(exercise, /stage\('compact-world-preserved'\)\s+compactBudget\.finish\(\)/)
  assert.ok(compactBudgetMs.startup + compactBudgetMs.exercise < browserCapMs('compact-message-layout'))
  assert.ok(scenario.indexOf('await page.goto') < scenario.indexOf('if (compactMessages)'))
})

test('actual compact routing awaits independent bounded episodes and preserves partial failure evidence', async () => {
  const report = {}, calls = [], first = Promise.withResolvers()
  const common = { browser: {}, url: 'http://fixture', output: 'fixture-output', fixture: {} }
  const run = runCompactDiagnosticEpisodes({ ...common, report }, async options => {
    calls.push(options)
    if (options.compactMessages) return first.promise
    assert.deepEqual(report.compactMessageLayout, { status: 'passed', contextClosed: true })
    return { status: 'passed', contextClosed: true, scenario: 'picking-path-readout' }
  })
  assert.deepEqual(calls, [{ ...common, compactMessages: true }], 'expanded work cannot start before compact finishes')
  first.resolve({ status: 'passed', contextClosed: true })
  await run
  assert.deepEqual(calls, [{ ...common, compactMessages: true }, { ...common, pickingPaths: true }])
  assert.equal(report.pickingPathReadout.scenario, 'picking-path-readout')
  for (const failAt of [0, 1]) {
    const partial = {}, attempted = []
    await assert.rejects(runCompactDiagnosticEpisodes({ ...common, report: partial }, async options => {
      attempted.push(options)
      if (attempted.length - 1 === failAt) throw Error('episode failure')
      return { status: 'passed', contextClosed: true }
    }), /episode failure/)
    assert.equal(attempted.length, failAt + 1, 'a failed legacy episode cannot be hidden by expanded success')
    assert.equal(!!partial.compactMessageLayout, failAt === 1, 'retain completed legacy evidence if expanded fails')
    assert.equal(partial.pickingPathReadout, undefined)
  }
})

test('real compact startup and expanded M2 episodes close their fresh contexts at their own deadlines', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const output = mkdtempSync(join(tmpdir(), 'compact-episode-deadline-'))
  t.after(() => rmSync(output, { recursive: true, force: true }))
  let created = 0
  for (const [flag, name] of [['compactMessages', 'compact-message-layout'], ['pickingPaths', 'picking-path-readout']]) {
    const entered = Promise.withResolvers(), navigation = Promise.withResolvers()
    let closed = 0
    const page = {
      setDefaultTimeout() {}, on() {}, async addInitScript() {},
      goto() { entered.resolve(); return navigation.promise },
      async evaluate() { throw Error('context closed') },
      async screenshot() { throw Error('context closed') },
    }
    const browser = { async newContext() {
      created++
      return {
        async newPage() { return page },
        async close() { closed++; navigation.reject(Error('context closed by deadline')) },
      }
    } }
    const completed = assert.rejects(runM2Functional({ browser, url: 'http://fixture', output,
      fixture: { receipt: {} }, [flag]: true }), /M2 functional scenario failed/)
    await entered.promise
    const limit = flag === 'compactMessages' ? compactBudgetMs.startup : m2FunctionalLimitMs
    t.mock.timers.tick(limit - 1)
    assert.equal(closed, 0, 'the episode retains its independent allowance')
    t.mock.timers.tick(1)
    await completed
    const receipt = JSON.parse(readFileSync(join(output, `${name}.json`), 'utf8'))
    assert.equal(receipt.scenario, name)
    assert.equal(receipt.status, 'failed')
    assert.equal(receipt.timedOut, true)
    assert.equal(receipt.contextClosed, true)
    assert.equal(receipt.stages.at(-1).name, 'deadline')
    if (flag === 'compactMessages') {
      assert.equal(receipt.phaseBudget.expired.phase, 'startup')
      assert.equal(receipt.phaseBudget.expired.lastCompletedStage, 'start')
    } else assert.equal(receipt.phaseBudget, undefined)
  }
  assert.equal(created, 2)
  assert.equal(m2FunctionalLimitMs, 45000)
  assert.equal(browserCapMs('compact-message-layout'), 180000)
  await assert.rejects(runM2Functional({ compactMessages: true, pickingPaths: true }), /independent contexts/)
})

test('compact budget opens one bounded exercise only after startup and identifies distinct failure phases', () => {
  const fixture = () => {
    let now = 0, closes = 0, id = 0
    const timers = new Map(), report = { stages: [{ name: 'start' }] }
    const stage = name => report.stages.push({ name })
    const budget = startCompactBudget({ report, stage, started: 0, now: () => now,
      close: async () => { closes++ },
      set: (callback, delay) => (timers.set(++id, { callback, due: now + delay }), id),
      clear: id => timers.delete(id) })
    return { budget, report, stage, closes: () => closes, time: value => { now = value },
      timers, expire() { [...timers.values()][0].callback() } }
  }
  const slow = fixture()
  slow.time(31300)
  slow.stage('paused-baseline')
  slow.budget.enterExercise()
  assert.deepEqual([...slow.timers.values()].map(timer => timer.due), [56300])
  assert.throws(() => slow.budget.enterExercise(), /transitions once/)
  slow.time(48000)
  slow.stage('compact-4-640x480-captured-and-restored')
  slow.budget.finish()
  slow.budget.stop()
  assert.equal(slow.closes(), 0)
  assert.equal(slow.timers.size, 0)

  const startup = fixture()
  startup.stage('authored-message-ready')
  startup.time(40000)
  assert.throws(() => startup.budget.enterExercise(), /startup deadline.*authored-message-ready/)
  assert.equal(startup.closes(), 1)
  assert.equal(startup.report.phaseBudget.phases.length, 1)
  assert.equal(startup.report.phaseBudget.expired.phase, 'startup')

  const exercise = fixture()
  exercise.time(39999)
  exercise.budget.enterExercise()
  exercise.stage('compact-4-640x480-geometry-verified')
  exercise.time(64999)
  exercise.expire()
  assert.throws(() => exercise.budget.finish(), /exercise deadline.*geometry-verified/)
  exercise.budget.recordFailure()
  assert.deepEqual(exercise.report.phaseBudget.failure,
    { phase: 'exercise', lastCompletedStage: 'compact-4-640x480-geometry-verified' })
  assert.equal(exercise.closes(), 1)
})

test('collapsed and optional diagnostic inventories cover every shipped F8 metric without hiding missing fields', () => {
  const graph = readFileSync(new URL('../app/fps-graph.ts', import.meta.url), 'utf8')
  const optional = graph.match(/<section class="fps-picking"[^>]*hidden>[\s\S]*?<\/section>/)?.[0]
  assert.ok(optional, 'optional fields must be explicitly collapsed by default')
  assert.deepEqual(
    [...graph.replace(optional, '').matchAll(/data-metric="([^"]+)"/g)].map(match => match[1]),
    diagnosticMetricIds
  )
  assert.deepEqual([...optional.matchAll(/data-metric="([^"]+)"/g)].map(match => match[1]), pickingPathMetricIds)
  assert.equal(new Set([...diagnosticMetricIds, ...pickingPathMetricIds]).size, diagnosticMetricIds.length + pickingPathMetricIds.length)
})

test('existing compact hosted job invokes shared expanded picking cases against the bundled app and retains artifacts', () => {
  assert.deepEqual(pickingPathViewports, [[640, 480], [1280, 799], [1280, 800], [1280, 801], [1280, 820]])
  const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  const compact = read('scripts/tutorial-browser/compact-message-layout.mjs')
  const originalEpisode = compact.slice(compact.indexOf('export async function checkCompactMessages'), compact.indexOf('export async function checkExpandedPickingPaths'))
  const expandedEpisode = compact.slice(compact.indexOf('export async function checkExpandedPickingPaths'))
  const shared = read('scripts/tutorial-browser/picking-path-readout.mjs')
  const standalone = read('scripts/check-browser-fps.mjs')
  assert.match(compact, /import \{ checkPickingPathReadout, pickingPathMetricIds \} from '\.\/picking-path-readout\.mjs'/)
  assert.match(compact, /report\.pickingPaths = await checkPickingPathReadout\(\{ page, output \}\)/)
  assert.match(standalone, /await checkPickingPathReadout\(\{ page, output \}\)/)
  assert.doesNotMatch(originalEpisode, /checkPickingPathReadout|pickingPaths/)
  assert.match(originalEpisode, /await selectHudPreference\(page, preference\)/)
  assert.match(originalEpisode, /compact-\$\{preference\}-\$\{width\}x\$\{height\}-captured-and-restored/)
  assert.match(expandedEpisode, /report\.pickingPaths = await checkPickingPathReadout/)
  assert.match(expandedEpisode, /await selectHudPreference\(page, '4'\)/)
  assert.match(expandedEpisode, /report\.restoredViewport = await setCampaignViewport\(page, \{ width: 1440, height: 1000 \}\)/)
  assert.match(compact, /await toggle\.focus\(\)\s+await page\.keyboard\.press\('F8'\)/)
  assert.match(compact, /await toggle\.click\(\)\s+await graph\.focus\(\)\s+await page\.keyboard\.press\('F8'\)/)
  assert.match(compact, /report\.pickingPaths\.focusedF8Reset = true/)
  assert.match(compact, /cancelAnimationFrame\(scene\.frame\)/)
  assert.match(compact, /scene\.frame = requestAnimationFrame\(scene\.animate\)/)
  assert.match(expandedEpisode, /await detail\.locator\('summary'\)\.click\(\)/)
  assert.match(expandedEpisode, /assert\.notEqual\(await detail\.getAttribute\('open'\), null/)
  assert.match(expandedEpisode, /stage\('expanded-picking-campaign-restored'\)/)
  for (const interaction of ["press('Space')", "press('End')", "press('Home')", 'page.mouse.wheel', 'target.scrollIntoViewIfNeeded'])
    assert.ok(shared.includes(interaction), interaction)
  assert.match(shared, /assert\.deepEqual\(inputEvents, \[\]/)
  assert.match(shared, /performance-picking-layout-fixture-\$\{width\}x\$\{height\}-top\.png/)
  assert.match(shared, /performance-picking-layout-fixture-\$\{width\}x\$\{height\}-bottom\.png/)
  assert.doesNotMatch(shared, /chromium\.launch|newContext|createServer|preview\(|no-sandbox/)
  const workflow = read('.github/workflows/tutorial-browser.yml')
  assert.match(workflow, /scenario: compact-message-layout\n +timeoutMinutes: 15\n +name: Compact message layout browser\n +artifact: compact-message-layout-browser/)
  assert.match(workflow, /outputs\/tutorial-browser\/\*\.png/)
  assert.match(workflow, /outputs\/tutorial-browser\/\*\.json/)
  assert.match(read('scripts/tutorial-browser/fixture/main.tsx'), /import Home from '\.\.\/\.\.\/\.\.\/app\/page'/)
  assert.match(read('scripts/tutorial-browser/build-home.mjs'), /mode: 'production'/)
})

test('compact overlap setup obtains real feedback and restores authored panels before its baseline', () => {
  const source = prepareCompactFeedback.toString()
  assert.match(source, /page\.locator\('\.campaign-messages details\[open\]'\)/)
  assert.match(source, /await panel\.locator\('summary'\)\.click\(\)/)
  assert.match(source, /selection\.selected\.every\(id => id === selection\.shamanId\)/)
  assert.match(source, /unit\.native\?\.state === 10 && unit\.native\.commandStatus === 30/)
  assert.match(source, /await page\.keyboard\.press\('g'\)/)
  assert.match(source, /world\.messageUntil > world\.time/)
  assert.match(source, /document\.querySelectorAll\('\.world-message'\)/)
  assert.match(source, /assert\.deepEqual\(await observe\(\), beforeFeedback/)
  assert.match(source, /assert\.equal\(await panel\.locator\('div > p'\)\.textContent\(\), texts\[index\]\)/)
  assert.doesNotMatch(source, /\.message\s*=(?!=)|\.messageUntil\s*=(?!=)|\.tick\(|\.setWorld\(|\.change\(/)
  const ignored = source.indexOf('await checkIgnoredGuardKeys(page, guardKeyFeedback)')
  const fresh = source.indexOf("await page.keyboard.press('g')")
  assert.ok(ignored >= 0 && fresh > ignored)
  const episode = runM2Functional.toString()
  const refused = episode.indexOf('report.hutRefusal = await showHutRefusal(page)')
  assert.match(showHutRefusal.toString(), /await page\.mouse\.click\(rejected\.x, rejected\.y\)/)
  assert.match(showHutRefusal.toString(), /s\.cursor\.visible && s\.cursor\.userData\.invalid/)
  assert.doesNotMatch(
    showHutRefusal.toString(),
    /\.message\s*=(?!=)|\.messageUntil\s*=(?!=)|\.tick\(|\.setWorld\(|\.change\(/
  )
  const feedback = episode.indexOf('await prepareCompactFeedback(page, observe, report.guardKeyFeedback)')
  assert.ok(refused !== -1 && refused < feedback)
  const baseline = episode.indexOf('report.before = await observe()')
  assert.ok(feedback >= 0 && baseline > feedback)
  const local = readFileSync(new URL('../scripts/local-render/compact-status-pause.mjs', import.meta.url), 'utf8')
  assert.ok(local.indexOf('await prepareCompactFeedback(page,') < local.indexOf('const turn = await page.evaluate'))
  assert.match(local, /assert\.equal\(ordinary\.worldMessages\.length, 1\)/)
})

test('public compact feedback setup accepts Shaman selection and rejects followers before issuing G', async () => {
  for (const selected of [[54], [], [54, 55], [55], [999]]) {
    const world = {
      selected,
      paused: true,
      time: 12,
      message: 'Leave the reincarnation site clear.',
      messageUntil: 18,
      units: [
        { id: 54, team: 'blue', kind: 'shaman', ghost: false, hp: 100 },
        { id: 55, team: 'blue', kind: 'brave', ghost: false, hp: 100 },
      ],
    }
    const keys = []
    const testStore = { getWorld: () => world }
    const context = {
      testStore,
      window: { testStore },
      document: { querySelectorAll: () => [{ textContent: world.message }] },
    }
    const page = {
      locator: () => ({ all: async () => [], count: async () => 0 }),
      evaluate: async fn => runInNewContext(`(${fn})()`, context),
      keyboard: {
        press: async key => {
          keys.push(key)
          // Transport only. Real G must preserve the prior warning.
          assert.equal(world.message, 'Leave the reincarnation site clear.')
          assert.equal(world.messageUntil, 18)
        },
      },
      waitForFunction: async fn => assert.equal(runInNewContext(`(${fn})()`, context), true),
    }
    const prepare = prepareCompactFeedback(page, async () => ({ selected: [...world.selected], paused: world.paused }))
    if (selected.every(id => id === 54)) {
      await prepare
      assert.deepEqual(keys, ['g'])
    } else {
      await assert.rejects(prepare, /only Shaman or empty selection/)
      assert.deepEqual(keys, [], 'Never submit a guard command for follower or unknown selection')
    }
    assert.deepEqual(world.selected, selected)
  }
})

test('compact samples use the second frame for text, diagnostics and the paused world', async () => {
  const world = { turn: 17, paused: true }
  const scene = { world, messageModal: true }
  const graphs = []
  let frame = 0
  const page = {
    evaluate(source) {
      frame = 0
      return runInNewContext(source, {
        requestAnimationFrame(callback) { callback(++frame) },
        window: { testStore: { getWorld: () => world }, testScene: scene, testSceneRef: { current: scene } },
        document: {
          documentElement: { scrollWidth: 640, scrollHeight: 480 },
          querySelectorAll: selector => selector === '.fps-graph' ? graphs : [],
          querySelector: selector => selector === '.fps-graph' ? graphs[0] : null,
          createTreeWalker: () => ({ nextNode: () => null }),
        },
        NodeFilter: { SHOW_TEXT: 4 },
        localStorage: { getItem: () => 'auto' },
        innerWidth: 640, innerHeight: 480,
        getComputedStyle: () => ({ getPropertyValue: () => String(frame) }),
      })
    },
  }
  const ordinary = await readCompactFrame(page, 17)
  assert.equal(ordinary.witness.scale, '2')
  assert.equal(ordinary.layout, null)
  await assert.rejects(readCompactFrame(page, 17, true), /Unexpected F8 graph count: 0/)
  const graph = {
    getBoundingClientRect: () => box(frame, 0, 100, 100),
    querySelector: () => null,
    querySelectorAll: () => [],
  }
  graphs.push(graph)
  const diagnostic = await readCompactFrame(page, 17, true)
  assert.equal(diagnostic.layout.left, 2)
  assert.equal(diagnostic.witness.scale, '2')
  await assert.rejects(readCompactFrame(page, 17), /Unexpected F8 graph count: 1/)
  graphs.push(graph)
  await assert.rejects(readCompactFrame(page, 17, true), /Unexpected F8 graph count: 2/)
  graphs.length = 0
  await assert.rejects(readCompactFrame(page, 18), /preserve the paused world/)
  scene.world = { ...world }
  await assert.rejects(readCompactFrame(page, 17), /paused Mission 2 scene/)
  scene.world = world
  scene.messageModal = false
  await assert.rejects(readCompactFrame(page, 17), /paused Mission 2 scene/)
  scene.messageModal = true
  world.paused = false
  await assert.rejects(readCompactFrame(page, 17), /paused Mission 2 scene/)
})

test('compact public controls close modal ownership and restore authored text before geometry witnesses', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/compact-message-layout.mjs', import.meta.url), 'utf8')
  assert.match(source, /async function selectHudPreference\(page, preference\) \{\s+await closeCampaignForInput\(page\)/)
  assert.match(source, /await closeCampaignForInput\(page\)\s+await page.keyboard.press\('F8'\)\s+await graph.waitFor\(\{ state: 'visible' \}\)\s+await openM2AuthoredMessage\(page, baseline\)/)
  assert.match(source, /await closeCampaignForInput\(page\)\s+await page.keyboard.press\('F8'\)\s+await graph.waitFor\(\{ state: 'hidden' \}\)\s+await openM2AuthoredMessage\(page, baseline\)/)
  assert.match(source, /scene === window.testScene && scene\.world === world && world.paused/)
  assert.match(source, /!scene.messageModal && !document.querySelector\('\.campaign-messages details\[open\]'\)/)
  assert.match(source, /await openM2AuthoredMessage\(page, baseline\)\s+const \{ witness: restored \} = await readCompactFrame\(page, baseline.turn\)/)
})

test('compact modal closure uses public Enter helper without reducing coverage or its deadline', () => {
  const source = readFileSync(new URL('../scripts/tutorial-browser/compact-message-layout.mjs', import.meta.url), 'utf8')
  const close = source.slice(source.indexOf('export async function closeCampaignForInput'), source.indexOf('// Same two paint opportunities'))
  assert.match(close, /await page.keyboard.press\('Enter'\)/)
  assert.equal(close.split('page.waitForFunction(').length, 2, 'One complete close predicate')
  assert.doesNotMatch(source, /await collapseCampaignMessages\(page\)/)
  assert.equal(compactMessageCases.flatMap(item => item.sizes).length, 4)
  assert.equal(m2FunctionalLimitMs, 45000)
})
