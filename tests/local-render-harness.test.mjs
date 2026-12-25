import { soundOffStorage } from '../scripts/browser-sound-off.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { launchOptions, parseOptions } from '../scripts/local-render/harness.mjs'
import { waitForStartupMenu } from '../scripts/browser-new-game.mjs'
test('local launch preserves sandbox and removes all unsafe Playwright defaults', () => {
  const options = launchOptions('/tmp/official-headless-shell')
  assert.equal(options.chromiumSandbox, true)
  assert.equal(options.ignoreDefaultArgs, true)
  assert.deepEqual(options.args, ['--remote-debugging-pipe'])
  assert.ok(!JSON.stringify(options).includes('--no-sandbox'))
  assert.ok(!JSON.stringify(options).includes('--enable-unsafe-swiftshader'))
  assert.throws(() => launchOptions(''), /installed official/)
})
test('CLI accepts separate game root, owned output, browser and bounded settings', () => {
  const options = parseOptions([
    '--game-root',
    '/tmp/game',
    '--port',
    '4199',
    '--output',
    '/tmp/proof',
    '--browser',
    '/tmp/shell',
    '--mission',
    '3',
    '--timeout',
    '90000',
  ])
  assert.equal(options.gameRoot, '/tmp/game')
  assert.equal(options.port, 4199)
  assert.equal(options.output, '/tmp/proof')
  assert.equal(options.browserPath, '/tmp/shell')
  assert.equal(options.mission, 3)
  assert.equal(options.timeout, 90000)
})
test('CLI rejects unknown flags, missing values and unbounded inputs', () => {
  for (const args of [
    ['--no-sandbox', 'true'],
    ['--port'],
    ['--port', '80'],
    ['--port', 'NaN'],
    ['--mission', '0'],
    ['--timeout', '-1'],
  ])
    assert.throws(() => parseOptions(args))
})

test('phase timing is explicitly opt-in and accepts only boolean CLI values', () => {
  assert.equal(Object.hasOwn(parseOptions([]), 'phaseTimings'), false)
  assert.equal(parseOptions(['--phase-timings', 'true']).phaseTimings, true)
  assert.equal(parseOptions(['--phase-timings', 'false']).phaseTimings, false)
  for (const value of ['1', 'yes', 'TRUE', ''])
    assert.throws(() => parseOptions(['--phase-timings', value]))
})

import { EventEmitter } from 'node:events'
import vm from 'node:vm'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { sourceReceipt } from '../scripts/local-render/harness.mjs'
import { sourceReceipt as profileSourceReceipt } from '../scripts/local-render/owned-profile.mjs'

// The real shared helper drives these supplied controls. A menu-only no-op
// locator would hide a pre-scenario stall behind a blocked/failed opening logo.
function startupControls({ initial = 'menu', skip = 'complete' } = {}) {
  let visible = initial
  const events = []
  const pending = new Set()
  const menuVisible = () => visible === 'menu' || visible === 'selector'
  const logoVisible = () => visible.startsWith('logo-')
  const menu = {
    async waitFor(options) {
      assert.deepEqual(options, { state: 'visible' })
      events.push('menu-visible')
      assert.ok(menuVisible(), 'Destination must actually be visible')
    },
    async isVisible() { return menuVisible() },
    or(other) {
      assert.equal(other, logo)
      return {
        filter(options) {
          assert.deepEqual(options, { visible: true })
          return {
            first() {
              return { async waitFor(options) {
                assert.deepEqual(options, { state: 'visible' })
                events.push('startup-visible')
                assert.ok(menuVisible() || logoVisible())
              } }
            },
          }
        },
      }
    },
  }
  const logo = {
    async isVisible() { return logoVisible() },
    getByRole(role, options) {
      assert.equal(role, 'button')
      assert.deepEqual(options, { name: 'Skip logo', exact: true })
      return { async click(options) {
        assert.deepEqual(options, { timeout: 2500, noWaitAfter: true })
        events.push('public-skip')
        if (skip === 'pending') return new Promise((_, reject) => pending.add(reject))
        if (skip === 'complete') { visible = 'menu'; return }
        if (skip === 'ended-before-click' || skip === 'other-error') visible = 'menu'
        if (skip === 'missing-destination') visible = 'none'
        throw Object.assign(new Error('Supplied Skip failure'), {
          name: skip === 'other-error' ? 'Error' : 'TimeoutError',
        })
      } }
    },
  }
  return {
    events,
    get pendingCount() { return pending.size },
    close() {
      for (const reject of pending) reject(new Error('Supplied browser closed during pending Skip'))
      pending.clear()
    },
    getByRole(role, options) {
      assert.equal(role, 'dialog')
      if (options.name === 'Opening logo') {
        assert.deepEqual(options, { name: 'Opening logo', exact: true })
        return logo
      }
      assert.equal(String(options.name), '/^(Main menu|Start game)$/')
      assert.equal(options.exact, true)
      return menu
    },
  }
}

test('harness preserves the exact side-effect-free source fingerprint export', () => {
  assert.equal(sourceReceipt, profileSourceReceipt)
})

test('source fingerprint catches dirty tracked and untracked byte drift with unchanged porcelain', () => {
  const root = mkdtempSync(join(tmpdir(), 'local-render-source-'))
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'pipe' })
  try {
    git('init')
    git('config', 'user.name', 'Test Fixture')
    git('config', 'user.email', 'fixture@example.invalid')
    writeFileSync(join(root, 'tracked.txt'), 'original')
    git('add', '.')
    git('commit', '-m', 'fixture')
    writeFileSync(join(root, 'tracked.txt'), 'first dirty bytes')
    const first = sourceReceipt(root)
    writeFileSync(join(root, 'tracked.txt'), 'second dirty bytes')
    const second = sourceReceipt(root)
    assert.equal(first.status, second.status)
    assert.notEqual(first.fingerprint, second.fingerprint)
    writeFileSync(join(root, 'untracked.txt'), 'first untracked bytes')
    const third = sourceReceipt(root)
    writeFileSync(join(root, 'untracked.txt'), 'second untracked bytes')
    const fourth = sourceReceipt(root)
    assert.equal(third.status, fourth.status)
    assert.notEqual(third.fingerprint, fourth.fingerprint)
    assert.equal(sourceReceipt(root).fingerprint, fourth.fingerprint)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// Exercise the exact production function with runtime-only fakes. No browser,
// network, process, or screenshot is real in these cancellation regression tests.
async function lateScenarioResult(trigger, phaseTimings = false, deferredNavigation = false) {
  let persisted,
    scenarioStarted = false,
    scenarioCompleted = false,
    screenshotCalls = 0,
    browserClosed = false,
    navigationCompleted = false
  const timers = new Set()
  const killed = []
  let releaseNavigation
  const navigationCompletion = new Promise(resolve => {
    releaseNavigation = resolve
  })
  let beginScreenshot
  const screenshotStarted = new Promise(resolve => {
    beginScreenshot = resolve
  })
  let releaseScreenshot
  const lateCompletion = new Promise(resolve => {
    releaseScreenshot = resolve
  })
  const fakeProcess = new EventEmitter()
  fakeProcess.hrtime = { bigint: () => 0n }
  fakeProcess.env = {}
  fakeProcess.argv = []
  fakeProcess.cwd = () => '/fixture'
  fakeProcess.kill = (pid, signal) => {
    killed.push([pid, signal])
    server.exitCode = 0
    server.emit('exit', 0)
  }
  const stream = new EventEmitter()
  stream.pipe = () => {}
  const server = new EventEmitter()
  server.pid = 100
  server.exitCode = null
  server.stdout = stream
  server.stderr = new EventEmitter()
  server.stderr.pipe = () => {}
  const page = {
    on() {},
    setDefaultTimeout() {},
    async goto() {
      if (deferredNavigation) {
        abortRun()
        await navigationCompletion
      }
      navigationCompleted = true
    },
    getByRole: startupControls().getByRole,
    async screenshot() {
      screenshotCalls++
      beginScreenshot()
      await lateCompletion
    },
  }
  const context = {
    on() {},
    async newPage() {
      return page
    },
    pages: () => [page],
  }
  const browser = {
    version: () => 'test-only',
    isConnected: () => !browserClosed,
    async newContext() {
      return context
    },
    contexts: () => [context],
    async close() {
      browserClosed = true
    },
  }
  let source = readFileSync(new URL('../scripts/local-render/harness.mjs', import.meta.url), 'utf8')
  source = source
    .slice(0, source.indexOf('\nif (process.argv[1]'))
    .replace(/^import[\s\S]*?from '[^']+'\n/gm, '')
    .replace(/^export \{ sourceReceipt \}$/gm, '')
    .replaceAll('export ', '')
    .replaceAll(
      'import.meta.url',
      JSON.stringify('file:///fixture/scripts/local-render/harness.mjs')
    )
    .replace(
      "const { bindGame, showAllMissions, settleOpeningMessages } = await import(pathToFileURL(resolve(root, 'scripts/browser-game.mjs')).href)",
      'const bindGame = async () => {}, showAllMissions = async () => {}, settleOpeningMessages = async () => { throw Error("Unexpected message handling") }'
    )
  const sandbox = {
    waitForStartupMenu,
    soundOffStorage,
    // This VM supplies fixture filesystem bytes; dependency metadata is an explicit boundary stub.
    dependencyReceipt: () => ({ installedLockSha256: createHash('sha256').update('fixture bytes').digest('hex') }),
    sourceReceipt: () => ({ fingerprint: 'fixed-clean-identity' }),
    console,
    resolve,
    dirname,
    fileURLToPath,
    pathToFileURL,
    createHash,
    AbortController,
    AbortSignal,
    structuredClone,
    performance: { now: () => 0 },
    process: fakeProcess,
    setTimeout(fn, ms) {
      const timer = { fn, ms }
      timers.add(timer)
      // Readiness polling advances without racing the fixture's deadline.
      if (ms === 250)
        queueMicrotask(() => {
          if (timers.delete(timer)) fn()
        })
      return timer
    },
    clearTimeout: timer => timers.delete(timer),
    mkdirSync() {},
    existsSync: () => true,
    writeFileSync: (_, text) => {
      persisted = JSON.parse(text)
    },
    createWriteStream: () => ({ end() {} }),
    execFileSync: (_, args) => (args.includes('rev-parse') ? 'fixed-clean-identity\n' : ''),
    createRequire: () => () => ({
      chromium: {
        async launch() {
          return browser
        },
      },
    }),
    spawn: () => {
      queueMicrotask(() => stream.emit('data', 'Local: http://127.0.0.1:4188'))
      return server
    },
    fetch: async () => ({ ok: true }),
  }
  vm.runInNewContext(source + '\nglobalThis.run = runLocalBrowser', sandbox)
  const abortRun = () => {
    if (trigger === 'interrupt') fakeProcess.emit('SIGINT')
    else {
      // Readiness has finished and cleared its timer; only the run deadline remains.
      const deadlines = [...timers].filter(timer => timer.ms === 100)
      assert.equal(deadlines.length, 1)
      timers.delete(deadlines[0])
      deadlines[0].fn()
    }
  }
  const scenario = async ({ signal }) => {
    scenarioStarted = true
    if (deferredNavigation) {
      assert.equal(signal.aborted, true)
      scenarioCompleted = true
      return { completedAfterAbort: true }
    }
    const aborted = new Promise(resolve =>
      signal.addEventListener('abort', resolve, { once: true })
    )
    abortRun()
    await aborted
    await screenshotStarted
    scenarioCompleted = true
    return { completedAfterAbort: true }
  }
  const run = sandbox.run(
    {
      gameRoot: '/fixture',
      output: '/proof',
      browserPath: '/official-shell',
      port: 4188,
      timeout: 100,
      phaseTimings,
    },
    scenario
  )
  const rejected = assert.rejects(
    run,
    trigger === 'timeout' ? /exceeded 100ms/ : /Interrupted/
  )
  await Promise.race([
    screenshotStarted,
    run.then(
      () => assert.fail('Harness passed before failure diagnostics'),
      () => assert.fail('Harness rejected before failure diagnostics')
    ),
  ])
  if (deferredNavigation) {
    // Failure diagnostics start only after work-failed closed the work-phase
    // stream. Resolve the earlier goto now, while that screenshot is still held.
    assert.equal(navigationCompleted, false)
    assert.equal(scenarioStarted, false)
    releaseNavigation()
  }
  // Drain the scenario's promise chain while the diagnostic screenshot is pending.
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(scenarioCompleted, true)
  assert.equal(navigationCompleted, true)
  assert.equal(persisted, undefined)
  assert.equal(browserClosed, false)
  releaseScreenshot()
  await rejected
  assert.equal(scenarioStarted, true)
  assert.equal(screenshotCalls, 1)
  assert.equal(browserClosed, true)
  assert.equal(persisted.status, 'failed')
  assert.equal(Object.hasOwn(persisted, 'result'), false)
  assert.match(persisted.failure, trigger === 'timeout' ? /exceeded 100ms/ : /Interrupted/)
  assert.equal(timers.size, 0)
  assert.deepEqual(killed, [[-100, 'SIGTERM'], [-100, 'SIGKILL']])
  assert.equal(server.exitCode, 0)
  assert.equal(fakeProcess.listenerCount('SIGINT') + fakeProcess.listenerCount('SIGTERM'), 0)
  return persisted
}
test('active scenario completing during timeout diagnostics cannot turn failure into pass', () =>
  lateScenarioResult('timeout'))
test('active scenario completing during interrupt diagnostics cannot turn failure into pass', () =>
  lateScenarioResult('interrupt'))

const blockedFetchPorts = [
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
  6679, 6697, 10080,
]
test('CLI rejects every Fetch-blocked nonprivileged port and preserves allowed defaults', () => {
  for (const port of blockedFetchPorts)
    assert.throws(() => parseOptions(['--port', String(port)]), /blocked by Fetch/)
  assert.equal(parseOptions([]).port, 4188)
  for (const port of [1024, 4188, 4189, 4191, 65535])
    assert.equal(parseOptions(['--port', String(port)]).port, port)
})

class FixtureTimeout extends Error {}

async function startupFixture({
  port = 4188,
  timeout = 120000,
  responses = [],
  listening = true,
  pending = false,
  pendingFetches = 0,
  interrupt = false,
  exit = false,
  signal,
  signalDuringFetch,
  profile = false,
  beforeTimer = () => {},
  startup = {},
  phaseTimings,
  phaseDurations = {},
  phaseFailure,
  runScenario,
} = {}) {
  const calls = {
      mkdir: 0,
      profile: 0,
      spawn: 0,
      fetch: 0,
      launch: 0,
      close: 0,
      finish: 0,
      killed: [],
      scenario: 0,
      clockReads: 0,
    },
    timers = [],
    scheduled = new Set()
  let persisted,
    now = 0
  const step = phase => {
    now += phaseDurations[phase] ?? 0
    if (phaseFailure === phase) throw Error(`Supplied ${phase} failure`)
  }
  const schedule = (fn, ms) => {
    timers.push(ms)
    const timer = { fn, ms, due: now + ms }
    scheduled.add(timer)
    return timer
  }
  const process = new EventEmitter()
  process.hrtime = { bigint: () => BigInt(now) * 1_000_000n }
  process.env = {}
  process.argv = []
  process.cwd = () => '/fixture'
  const server = new EventEmitter(),
    stdout = new EventEmitter(),
    stderr = new EventEmitter()
  stderr.pipe = () => {}
  stdout.pipe = stderr.pipe
  Object.assign(server, { pid: 100, exitCode: null, stdout, stderr })
  process.kill = (pid, signal) => {
    calls.killed.push([pid, signal])
    server.exitCode = 0
    server.emit('exit', 0)
  }
  const controls = startupControls(startup)
  const page = {
    on() {},
    setDefaultTimeout() {},
    async goto() { step('navigation') },
    getByRole: controls.getByRole,
    isClosed: () => false,
    async screenshot() {},
  }
  const context = {
    on() {},
    pages: () => [page],
    route: async () => {},
    routeWebSocket: async () => {},
    browser: () => browser,
    async close() {
      calls.close++
      controls.close()
      step('close')
    },
  }
  const browser = {
    version: () => 'supplied fixture',
    isConnected: () => !calls.close,
    newContext: async () => { step('context'); return context },
    contexts: () => [context],
    async close() {
      calls.close++
      controls.close()
      step('close')
    },
  }
  const launch = async () => {
    calls.launch++
    step('launch')
    return browser
  }
  const scenario = async context => {
    calls.scenario++
    controls.events.push('scenario')
    step('scenario')
    if (runScenario) return runScenario(context, step)
    return { reached: true }
  }
  let source = readFileSync(new URL('../scripts/local-render/harness.mjs', import.meta.url), 'utf8')
  source = source
    .slice(0, source.indexOf('\nif (process.argv[1]'))
    .replace(/^import[\s\S]*?from '[^']+'\n/gm, '')
    .replace(/^export \{ sourceReceipt \}$/gm, '')
    .replaceAll('export ', '')
    .replaceAll(
      'import.meta.url',
      JSON.stringify('file:///fixture/scripts/local-render/harness.mjs')
    )
    .replace(
      "const { bindGame, showAllMissions, settleOpeningMessages } = await import(pathToFileURL(resolve(root, 'scripts/browser-game.mjs')).href)",
      'const bindGame = async () => {}, showAllMissions = async () => {}, settleOpeningMessages = async () => { throw Error("Unexpected message handling") }'
    )
    .replace(
      'await import(pathToFileURL(resolve(options.scenario)).href)',
      '({ default: suppliedScenario })'
    )
  const require = name =>
    name === '@playwright/test'
      ? {
          errors: { TimeoutError: FixtureTimeout },
          chromium: {
            launch,
            launchPersistentContext: async () => {
              calls.launch++
              return context
            },
          },
        }
      : { version: 'supplied fixture' }
  require.resolve = () => '/fixture/package.json'
  const sandbox = {
    waitForStartupMenu,
    soundOffStorage,
    // This VM supplies fixture filesystem bytes; dependency metadata is an explicit boundary stub.
    dependencyReceipt: () => ({ installedLockSha256: createHash('sha256').update('fixture bytes').digest('hex') }),
    resolve,
    dirname,
    fileURLToPath,
    pathToFileURL,
    AbortController,
    AbortSignal: {
      any: signals => AbortSignal.any(signals),
      timeout(ms) {
        const controller = new AbortController()
        schedule(() => controller.abort(new DOMException('Fetch timed out', 'TimeoutError')), ms)
        return controller.signal
      },
    },
    structuredClone,
    performance: { now: () => { calls.clockReads++; return now } },
    console,
    process,
    Date: class extends Date {
      static now() {
        return now
      }
    },
    setTimeout: schedule,
    clearTimeout: timer => scheduled.delete(timer),
    sourceReceipt: () => ({ fingerprint: 'fixed' }),
    mkdirSync() {
      calls.mkdir++
    },
    existsSync: path => !path.endsWith('receipt.json') && !path.endsWith('server.log'),
    createWriteStream: () => ({ end() {} }),
    writeFileSync: (_, text) => {
      persisted = JSON.parse(text)
    },
    readFileSync: () => 'fixture bytes',
    sha256: () => 'fixed',
    validateProfilePaths() {},
    profileInputReceipt: () => ({}),
    persistentLaunchOptions: options => options,
    acquireProfile() {
      calls.profile++
      return {
        dataDir: '/fixture/profile/browser',
        profile: { mode: 'created' },
        finish(receipt) {
          calls.finish++
          assert.equal(receipt.profile.cleanupVerified, true)
        },
      }
    },
    readCommittedCheckpoint: async () => null,
    createRequire: () => require,
    suppliedScenario: scenario,
    spawn(command, args, options) {
      calls.spawn++
      step('spawn')
      calls.spawned = {
        command, cwd: options.cwd, detached: options.detached, pid: server.pid,
      }
      queueMicrotask(() => {
        if (listening) stdout.emit('data', `http://127.0.0.1:${port}`)
        if (exit) server.exitCode = 2
        if (signal) server.signalCode = signal
        if (interrupt) process.emit('SIGTERM')
      })
      return server
    },
    async fetch(_, { signal }) {
      calls.fetch++
      if (signalDuringFetch) server.signalCode = signalDuringFetch
      if (pending || calls.fetch <= pendingFetches)
        return new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        )
      const next = responses.shift() ?? { ok: true, status: 204 }
      if (next instanceof Error) throw next
      return next
    },
  }
  vm.runInNewContext(source + '\nglobalThis.run = runLocalBrowser', sandbox)
  let failure,
    settled = false
  const run = sandbox
    .run(
      {
        gameRoot: '/fixture',
        output: '/proof',
        browserPath: '/official-shell',
        port,
        timeout,
        phaseTimings,
        ...(profile ? { profile: '/fixture/profile', scenario: '/fixture/scenario.mjs' } : {}),
      },
      scenario
    )
    .catch(error => {
      failure = error
    })
    .finally(() => {
      settled = true
    })
  // Drain promise continuations between virtual timers, as the host event loop
  // does. Host scheduling delays must not consume the simulated readiness budget.
  // Advancing the earliest deadline also covers per-fetch and overall timeouts.
  for (let turns = 0; !settled; turns++) {
    await new Promise(resolve => setImmediate(resolve))
    if (settled) break
    assert.ok(turns < 10000, 'Startup fixture exceeded its bounded virtual timer budget')
    const next = [...scheduled].sort((a, b) => a.due - b.due)[0]
    assert.ok(next, 'Startup fixture stalled without a scheduled timer')
    await beforeTimer(next.ms)
    scheduled.delete(next)
    now = next.due
    next.fn()
  }
  await run
  return {
    calls, timers, persisted, failure, process, startupEvents: controls.events,
    elapsedMs: now, pendingStartupOperations: controls.pendingCount,
    serverExitCode: server.exitCode, browserConnected: browser.isConnected(),
  }
}

function assertOwnedStartupCleanup(result) {
  assert.equal(result.calls.spawn, 1)
  assert.equal(result.calls.launch, 1)
  assert.deepEqual(result.calls.spawned, {
    command: '/fixture/node_modules/.bin/vite', cwd: '/fixture', detached: true, pid: 100,
  })
  assert.deepEqual(result.calls.killed, [[-100, 'SIGTERM'], [-100, 'SIGKILL']])
  assert.equal(result.serverExitCode, 0)
  assert.equal(result.calls.close, 1)
  assert.equal(result.browserConnected, false)
  assert.equal(result.pendingStartupOperations, 0)
  assert.equal(result.process.listenerCount('SIGINT') + result.process.listenerCount('SIGTERM'), 0)
}

test('only a terminal Skip timeout keeps its observation and reduced budget', async () => {
  for (const mode of ['timeout', 'other', 'observation', 'cleanup']) {
    const failure = Object.freeze(new FixtureTimeout('Skip timed out'))
    let attempts = 0
    let disposed = 0
    const result = await startupFixture({
      phaseDurations: { opening: 44000 },
      phaseFailure: mode === 'cleanup' ? 'close' : undefined,
      async runScenario({ page, openMission }, step) {
        page.keyboard = { press: key => assert.equal(key, 'Enter') }
        page.getByRole = (role, { name }) => {
          if (role === 'dialog') return { isVisible: () => false }
          if (name === 'Mission 1') return { isVisible: () => true, focus() {} }
          assert.match('Skip introduction', name)
          return {
            click({ timeout }) {
              attempts++
              assert.equal(timeout, 1000)
              throw failure
            },
          }
        }
        page.waitForFunction = () => ({ jsonValue: () => 'skip', dispose() {} })
        page.evaluateHandle = () => {
          step('opening')
          return {
            evaluate() {
              if (mode === 'observation') throw Error('Readout failed')
              return { count: 1, delivery: { elapsedMs: 1000 } }
            },
            dispose() {
              disposed++
            },
          }
        }
        try {
          await openMission(1)
        } catch (error) {
          if (mode === 'other') throw new FixtureTimeout('Different timeout')
          throw error
        }
      },
    })
    assert.equal(attempts, 1)
    assert.equal(disposed, 1)
    assert.equal(result.persisted.status, 'failed')
    assert.equal(Object.hasOwn(result.persisted, 'result'), false)
    if (mode === 'timeout') {
      assert.equal(result.persisted.failure, failure.stack)
      assert.deepEqual(result.persisted.skipFailure, {
        mission: 1,
        observedTargetClicks: 1,
        timeoutMs: 1000,
        confirmedElapsedMs: 1000,
      })
    } else {
      assert.equal(Object.hasOwn(result.persisted, 'skipFailure'), false)
      if (mode === 'other') assert.match(result.persisted.failure, /Different timeout/)
      if (mode === 'observation') assert.match(result.persisted.failure, /Readout failed/)
      if (mode === 'cleanup') assert.match(result.persisted.failure, /Supplied close failure/)
    }
    assertOwnedStartupCleanup(result)
  }
})

test('phase diagnostics are absent and never read the clock unless opted in', async () => {
  for (const phaseTimings of [undefined, false]) {
    const result = await startupFixture({ phaseTimings })
    assert.equal(result.failure, undefined)
    assert.equal(Object.hasOwn(result.persisted, 'phaseTimings'), false)
    assert.equal(Object.hasOwn(result.persisted, 'skipFailure'), false)
    assert.equal(result.calls.clockReads, 0)
    assertOwnedStartupCleanup(result)
  }
})

test('direct API rejects nonboolean phase timing before any resource acquisition', async () => {
  for (const phaseTimings of ['true', 1, null]) {
    const result = await startupFixture({ phaseTimings })
    assert.match(String(result.failure), /Phase timings must be boolean/)
    assert.equal(result.calls.mkdir + result.calls.spawn + result.calls.launch, 0)
    assert.equal(result.persisted, undefined)
    assert.equal(result.calls.clockReads, 0)
  }
})

test('a synchronous return must beat the work deadline even before timers can run', async () => {
  for (const phaseTimings of [false, true]) {
    // The fixture uses 250 ms reaching HTTP readiness. Step the monotonic
    // clock during the callback, then drain its promise before any timer.
    for (const scenario of [749, 750, 751]) {
      const result = await startupFixture({
        timeout: 1000,
        phaseTimings,
        phaseDurations: { scenario, close: 10 },
      })
      assert.equal(result.calls.scenario, 1)
      assertOwnedStartupCleanup(result)
      if (scenario < 750) {
        assert.equal(result.failure, undefined)
        assert.equal(result.persisted.status, 'passed')
        assert.equal(result.persisted.result.reached, true)
      } else {
        assert.match(String(result.failure), /Run exceeded 1000ms/)
        assert.equal(result.persisted.status, 'failed')
        assert.equal(Object.hasOwn(result.persisted, 'result'), false)
      }
      if (phaseTimings) {
        const end = result.persisted.phaseTimings.events.find(
          e => e.phase === 'work-passed' || e.phase === 'work-failed'
        )
        assert.equal(end.phase, scenario < 750 ? 'work-passed' : 'work-failed')
        assert.equal(end.elapsedMs, 250 + scenario)
      } else assert.equal(result.calls.clockReads, 0)
    }
  }
})

test('work before the first await consumes the same deadline', async () => {
  const result = await startupFixture({ timeout: 1000, phaseDurations: { spawn: 1100 } })
  assert.match(String(result.failure), /Run exceeded 1000ms/)
  assert.equal(result.calls.scenario, 0)
  assert.equal(result.calls.launch, 0)
  assert.equal(result.serverExitCode, 0)
})

test('a scenario exception survives a blocked event loop and late cleanup', async () => {
  const result = await startupFixture({
    timeout: 1000,
    phaseDurations: { scenario: 751, close: 10 },
    phaseFailure: 'scenario',
  })
  assert.match(String(result.failure), /Supplied scenario failure/)
  assert.match(result.persisted.failure, /Supplied scenario failure/)
  assertOwnedStartupCleanup(result)
})

test('opt-in host phases distinguish startup work with one unchanged deadline', async () => {
  const result = await startupFixture({
    phaseTimings: true,
    phaseDurations: { launch: 7, context: 11, navigation: 13, scenario: 17, close: 19 },
  })
  assert.equal(result.failure, undefined)
  assert.equal(result.persisted.status, 'passed')
  const timing = result.persisted.phaseTimings
  assert.equal(timing.protocol, 'local-render-phases-v1')
  assert.equal(timing.origin, 'work-entry')
  assert.deepEqual(timing.events.map(event => event.phase), [
    'work-start', 'profile-ready', 'server-spawned', 'server-ready',
    'browser-launch-start', 'browser-launch-end', 'context-ready', 'page-ready',
    'navigation-end', 'startup-menu-ready', 'checkpoint-ready', 'scenario-start',
    'work-passed', 'cleanup-start', 'browser-cleanup-settled',
    'server-cleanup-settled', 'receipt-finalizing',
  ])
  const times = Object.fromEntries(timing.events.map(event => [event.phase, event.elapsedMs]))
  assert.equal(times['work-start'], 0)
  assert.equal(times['server-ready'], 250)
  assert.equal(times['browser-launch-end'] - times['browser-launch-start'], 7)
  assert.equal(times['context-ready'] - times['browser-launch-end'], 11)
  assert.equal(times['navigation-end'] - times['page-ready'], 13)
  assert.equal(times['work-passed'] - times['scenario-start'], 17)
  assert.equal(times['browser-cleanup-settled'] - times['cleanup-start'], 19)
  assert.ok(timing.events.every((event, i, events) =>
    Number.isFinite(event.elapsedMs) && event.elapsedMs >= (events[i - 1]?.elapsedMs ?? 0)))
  assert.equal(result.calls.clockReads, 17)
  assert.equal(result.timers.filter(ms => ms === 120000).length, 1)
  assert.equal(result.timers.filter(ms => ms === 60000).length, 1)
  assertOwnedStartupCleanup(result)
})

test('phase recording preserves navigation/scenario failures without invented completion', async () => {
  for (const phaseFailure of ['navigation', 'scenario']) {
    const result = await startupFixture({ phaseTimings: true, phaseFailure })
    assert.match(String(result.failure), new RegExp(`Supplied ${phaseFailure} failure`))
    assert.equal(result.persisted.status, 'failed')
    assert.equal(Object.hasOwn(result.persisted, 'result'), false)
    const phases = result.persisted.phaseTimings.events.map(event => event.phase)
    assert.equal(phases.includes('work-passed'), false)
    assert.equal(phases.filter(phase => phase === 'work-failed').length, 1)
    assert.equal(phases.includes('navigation-end'), phaseFailure !== 'navigation')
    assert.equal(phases.includes('scenario-start'), phaseFailure === 'scenario')
    assert.equal(phases.at(-1), 'receipt-finalizing')
    assertOwnedStartupCleanup(result)
  }
})

test('pending startup phase retains the original global abort and owned cleanup', async () => {
  const result = await startupFixture({
    timeout: 1000, phaseTimings: true,
    startup: { initial: 'logo-blocked', skip: 'pending' },
  })
  assert.match(String(result.failure), /Run exceeded 1000ms/)
  assert.equal(result.elapsedMs, 1000)
  assert.equal(result.calls.scenario, 0)
  assert.equal(result.timers.filter(ms => ms === 1000).length, 2)
  const phases = result.persisted.phaseTimings.events
  assert.equal(phases.find(event => event.phase === 'work-failed').elapsedMs, 1000)
  for (const name of ['startup-menu-ready', 'scenario-start', 'work-passed'])
    assert.equal(phases.some(event => event.phase === name), false)
  assert.equal(phases.at(-1).phase, 'receipt-finalizing')
  assertOwnedStartupCleanup(result)
})

test('phase diagnostics cannot relabel a late scenario success during abort screenshots', async () => {
  for (const trigger of ['timeout', 'interrupt']) {
    const receipt = await lateScenarioResult(trigger, true)
    const phases = receipt.phaseTimings.events.map(event => event.phase)
    assert.equal(phases.includes('work-passed'), false)
    assert.equal(phases.filter(phase => phase === 'work-failed').length, 1)
    assert.equal(phases.at(-1), 'receipt-finalizing')
  }
})

test('late pre-scenario completion cannot append work phases after outer failure', async () => {
  for (const trigger of ['timeout', 'interrupt']) {
    const receipt = await lateScenarioResult(trigger, true, true)
    const phases = receipt.phaseTimings.events.map(event => event.phase)
    assert.deepEqual(phases, [
      'work-start', 'profile-ready', 'server-spawned', 'server-ready',
      'browser-launch-start', 'browser-launch-end', 'context-ready', 'page-ready',
      'work-failed', 'cleanup-start', 'browser-cleanup-settled',
      'server-cleanup-settled', 'receipt-finalizing',
    ])
    // The deferred real harness work continued through the public startup helper
    // and scenario dispatch. Without workPhasesClosed these four marks leak in.
    for (const phase of ['navigation-end', 'startup-menu-ready', 'checkpoint-ready', 'scenario-start'])
      assert.equal(phases.includes(phase), false)
    assert.equal(receipt.status, 'failed')
    assert.equal(Object.hasOwn(receipt, 'result'), false)
  }
})

test('phase completion is not an acceptance claim when owned browser cleanup fails', async () => {
  const result = await startupFixture({ phaseTimings: true, phaseFailure: 'close' })
  assert.match(String(result.failure), /Supplied close failure/)
  assert.equal(result.persisted.status, 'failed')
  assert.equal(Object.hasOwn(result.persisted, 'result'), false)
  const phases = result.persisted.phaseTimings.events.map(event => event.phase)
  assert.equal(phases.includes('work-passed'), true, 'work settled before failed cleanup')
  assert.equal(phases.at(-1), 'receipt-finalizing')
  assertOwnedStartupCleanup(result)
})

test('harness reaches the scenario through public Skip for playing, blocked or failed logos', async () => {
  for (const initial of ['logo-playing', 'logo-blocked', 'logo-failed']) {
    const result = await startupFixture({ startup: { initial } })
    assert.equal(result.failure, undefined)
    assert.equal(result.persisted.status, 'passed')
    assert.equal(result.calls.scenario, 1)
    assert.deepEqual(result.startupEvents, [
      'startup-visible', 'public-skip', 'menu-visible', 'scenario',
    ])
    assert.equal(result.calls.close, 1)
  }
})

test('harness keeps already-visible menu and selector paths without a Skip click', async () => {
  for (const initial of ['menu', 'selector']) {
    const result = await startupFixture({ startup: { initial } })
    assert.equal(result.failure, undefined)
    assert.equal(result.calls.scenario, 1)
    assert.deepEqual(result.startupEvents, ['startup-visible', 'menu-visible', 'scenario'])
  }
})

test('harness accepts only a destination-observed natural logo completion race', async () => {
  const result = await startupFixture({
    startup: { initial: 'logo-playing', skip: 'ended-before-click' },
  })
  assert.equal(result.failure, undefined)
  assert.equal(result.calls.scenario, 1)
  assert.deepEqual(result.startupEvents, [
    'startup-visible', 'public-skip', 'menu-visible', 'scenario',
  ])
})

test('harness propagates incomplete or unrelated Skip failure without running the scenario', async () => {
  for (const skip of ['still-logo', 'missing-destination', 'other-error']) {
    const result = await startupFixture({ startup: { initial: 'logo-blocked', skip } })
    assert.match(String(result.failure), /Supplied Skip failure/)
    assert.equal(result.calls.scenario, 0)
    assert.equal(result.persisted.status, 'failed')
    assert.equal(Object.hasOwn(result.persisted, 'result'), false)
    assert.deepEqual(result.startupEvents, ['startup-visible', 'public-skip'])
    assertOwnedStartupCleanup(result)
  }
})

test('pending logo Skip consumes the unchanged global deadline and still cleans owned resources', async () => {
  const result = await startupFixture({
    timeout: 1000, startup: { initial: 'logo-blocked', skip: 'pending' },
  })
  assert.match(String(result.failure), /Run exceeded 1000ms/)
  assert.match(result.persisted.failure, /Run exceeded 1000ms/)
  assert.equal(result.persisted.status, 'failed')
  assert.equal(Object.hasOwn(result.persisted, 'result'), false)
  assert.equal(result.calls.scenario, 0)
  assert.deepEqual(result.startupEvents, ['startup-visible', 'public-skip'])
  assert.equal(result.persisted.readiness.ready, true)
  assert.equal(result.persisted.readiness.elapsedMs, 250)
  assert.equal(result.elapsedMs, 1000)
  // Readiness and overall timers are created once; readiness is cleared after
  // HTTP success. No new budget starts at the menu/Skip/scenario boundary.
  assert.equal(result.timers.filter(ms => ms === 1000).length, 2)
  assertOwnedStartupCleanup(result)
})
test('direct API rejects blocked ports before output/profile/server or fetch acquisition', async () => {
  const result = await startupFixture({ port: 4190, profile: true })
  assert.match(String(result.failure), /blocked by Fetch/)
  assert.equal(
    result.calls.mkdir +
      result.calls.profile +
      result.calls.spawn +
      result.calls.fetch +
      result.calls.launch,
    0
  )
  assert.equal(result.persisted, undefined)
})
test('readiness keeps first/last retry facts and accepts a real successful response only', async () => {
  const result = await startupFixture({
    responses: [
      new TypeError('fetch failed', { cause: new Error('connection refused') }),
      { ok: false, status: 503 },
      { ok: true, status: 204 },
    ],
  })
  assert.equal(result.failure, undefined)
  assert.equal(result.calls.launch, 1)
  const evidence = result.persisted.readiness
  assert.equal(evidence.attempts, 3)
  assert.equal(evidence.first.error.cause, 'connection refused')
  assert.equal(evidence.last.status, 204)
  assert.equal(evidence.ready, true)
})
test('deterministic nested bad-port failure stops after one fetch and closes only owned server/profile', async () => {
  const result = await startupFixture({
    profile: true,
    responses: [new TypeError('fetch failed', { cause: new Error('bad port') })],
  })
  assert.match(String(result.failure), /bad port/)
  assert.equal(result.calls.fetch, 1)
  assert.equal(result.calls.launch, 0)
  assert.equal(result.calls.finish, 1)
  assert.equal(result.persisted.readiness.first.error.cause, 'bad port')
  assert.equal(result.persisted.readiness.attempts, 1)
  assert.ok(result.calls.killed.every(([pid]) => pid === -100))
  assert.equal(result.process.listenerCount('SIGINT') + result.process.listenerCount('SIGTERM'), 0)
})
test('server readiness ceiling bounds pending fetch and retains elapsed failure facts', async () => {
  const result = await startupFixture({ pending: true })
  assert.match(String(result.failure), /readiness exceeded 60000ms/)
  // First fetch at 250ms; subsequent attempts every 1500ms timeout + 250ms retry.
  assert.equal(result.calls.fetch, 35)
  assert.equal(result.calls.launch, 0)
  assert.equal(result.persisted.readiness.first.error.name, 'TimeoutError')
  assert.equal(result.persisted.readiness.timeoutMs, 60000)
  assert.equal(result.persisted.readiness.elapsedMs, 60000)
  assert.equal(result.persisted.readiness.ready, false)
  assert.match(result.persisted.readiness.abortReason, /readiness exceeded 60000ms/)
  assert.ok(result.persisted.readiness.last.pending || result.persisted.readiness.last.error)
})
test('startup ceiling never exceeds overall timeout and also bounds a server that never announces listening', async () => {
  const result = await startupFixture({ timeout: 1000, listening: false })
  assert.match(String(result.failure), /readiness exceeded 1000ms|Run exceeded 1000ms/)
  assert.equal(result.persisted.readiness.timeoutMs, 1000)
  assert.equal(result.persisted.readiness.attempts, 0)
  assert.equal(result.calls.fetch + result.calls.launch, 0)
})
test('startup child exit and interruption use existing terminal cleanup without browser launch', async () => {
  for (const options of [{ exit: true }, { interrupt: true, pending: true }]) {
    const result = await startupFixture(options)
    assert.match(String(result.failure), options.exit ? /Local server exited 2/ : /Interrupted/)
    assert.equal(result.calls.launch, 0)
    assert.equal(result.persisted.status, 'failed')
    assert.ok(result.calls.killed.every(([pid]) => pid === -100))
    assert.equal(
      result.process.listenerCount('SIGINT') + result.process.listenerCount('SIGTERM'),
      0
    )
  }
})

test('readiness diagnostics keep bounded first/last facts without an unbounded retry history', async () => {
  const failure = new Error('x'.repeat(2048), { cause: new Error('y'.repeat(2048)) })
  const result = await startupFixture({
    responses: [
      failure,
      { ok: false, status: 503 },
      { ok: false, status: 502 },
      { ok: true, status: 204 },
    ],
  })
  assert.equal(result.failure, undefined)
  const evidence = result.persisted.readiness
  assert.equal(evidence.attempts, 4)
  assert.equal(evidence.first.error.message.length, 512)
  assert.equal(evidence.first.error.cause.length, 512)
  assert.equal(evidence.last.status, 204)
  assert.ok(!Object.values(evidence).some(Array.isArray))
})

test('readiness retry ordering is independent of host event-loop delay', async () => {
  let delayed = false
  const result = await startupFixture({
    responses: [
      new TypeError('fetch failed'),
      { ok: false, status: 503 },
      { ok: false, status: 502 },
      { ok: true, status: 204 },
    ],
    async beforeTimer(ms) {
      if (ms === 250 && !delayed) {
        delayed = true
        // Exceeds the old fixture's 20ms wall-clock deadline, without spending
        // virtual server time or launching an actual browser/server.
        await new Promise(resolve => setTimeout(resolve, 30))
      }
    },
  })
  assert.equal(delayed, true)
  assert.equal(result.failure, undefined)
  assert.equal(result.calls.fetch, 4)
  assert.equal(result.calls.launch, 1)
  assert.equal(result.persisted.readiness.elapsedMs, 1000)
  assert.equal(result.persisted.readiness.ready, true)
})

test('readiness retries an expired fetch and accepts success within the unchanged ceiling', async () => {
  const result = await startupFixture({ pendingFetches: 1 })
  assert.equal(result.failure, undefined)
  assert.equal(result.calls.fetch, 2)
  assert.equal(result.calls.launch, 1)
  assert.equal(result.persisted.readiness.first.error.name, 'TimeoutError')
  assert.equal(result.persisted.readiness.first.elapsedMs, 1750)
  assert.equal(result.persisted.readiness.last.status, 204)
  assert.equal(result.persisted.readiness.elapsedMs, 2000)
  assert.equal(result.persisted.readiness.timeoutMs, 60000)
  assert.equal(result.persisted.readiness.ready, true)
})

test('startup child signal exits before or during readiness never launch the browser', async () => {
  for (const options of [
    { signal: 'SIGKILL', listening: false },
    { signal: 'SIGKILL', listening: true },
    { signalDuringFetch: 'SIGKILL' },
  ]) {
    const result = await startupFixture(options)
    assert.match(String(result.failure), /Local server exited SIGKILL/)
    assert.equal(result.calls.launch, 0)
    assert.equal(result.calls.fetch, options.signalDuringFetch ? 1 : 0)
    assert.equal(result.persisted.status, 'failed')
    assert.equal(result.persisted.readiness.ready, false)
    if (options.signalDuringFetch) assert.equal(result.persisted.readiness.last.status, 204)
    assert.ok(result.calls.killed.every(([pid]) => pid === -100))
  }
})
