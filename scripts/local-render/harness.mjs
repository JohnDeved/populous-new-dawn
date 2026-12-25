import { soundOffStorage } from '../browser-sound-off.mjs'
import { dependencyReceipt } from '../orchestration/dependency-profile.mjs'
import { openCampaignFromMainMenu, waitForStartupMenu } from '../browser-new-game.mjs'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, createWriteStream, existsSync, readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'
import {
  acquireProfile,
  persistentLaunchOptions,
  profileInputReceipt,
  sha256,
  validateProfilePaths,
  sourceReceipt,
} from './owned-profile.mjs'
import { readCommittedCheckpoint } from './checkpoint-observer.mjs'
export { sourceReceipt }
const here = dirname(fileURLToPath(import.meta.url))
export function launchOptions(browserPath) {
  if (!browserPath)
    throw Error('Set --browser or POPULOUS_BROWSER to an installed official Chrome Headless Shell')
  return {
    executablePath: resolve(browserPath),
    headless: true,
    chromiumSandbox: true,
    ignoreDefaultArgs: true,
    args: ['--remote-debugging-pipe'],
    timeout: 30000,
  }
}
// Fetch Standard bad-port table, restricted to this harness's nonprivileged range.
// https://fetch.spec.whatwg.org/#port-blocking (2026-10-09)
function validatePort(port) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error('Port must be an integer from 1024 to 65535')
  if (
    [
      1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668,
      6669, 6679, 6697, 10080,
    ].includes(port)
  )
    throw new Error(`Port ${port} is blocked by Fetch; choose an allowed local port`)
}
export function parseOptions(args) {
  const options = {
    gameRoot: process.cwd(),
    port: 4188,
    output: 'work/orchestration/local-render',
    mission: 1,
    timeout: 120000,
    browserPath: process.env.POPULOUS_BROWSER,
  }
  const keys = {
    '--game-root': 'gameRoot',
    '--port': 'port',
    '--output': 'output',
    '--browser': 'browserPath',
    '--mission': 'mission',
    '--timeout': 'timeout',
    '--scenario': 'scenario',
    '--profile': 'profile',
    '--profile-correspondence': 'profileCorrespondence',
    '--phase-timings': 'phaseTimings',
  }
  for (let i = 0; i < args.length; i += 2) {
    const key = keys[args[i]],
      value = args[i + 1]
    if (!key || !value || value.startsWith('--'))
      throw Error(`Unknown or missing option: ${args[i]}`)
    if (key === 'phaseTimings') {
      if (!['true', 'false'].includes(value)) throw Error('Phase timings must be true or false')
      options[key] = value === 'true'
    } else options[key] = ['port', 'mission', 'timeout'].includes(key) ? Number(value) : value
  }
  validatePort(options.port)
  if (!Number.isInteger(options.mission) || options.mission < 1 || options.mission > 25)
    throw Error('Mission must be 1–25')
  if (!Number.isFinite(options.timeout) || options.timeout < 1000)
    throw Error('Timeout must be at least 1000ms')
  if (options.profileCorrespondence && !options.profile)
    throw Error('Profile correspondence requires --profile')
  return options
}
function profileRuntimeReceipt(root, browserPath, require) {
  return {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    browserPath,
    browserSha256: sha256(readFileSync(browserPath)),
    playwright: require('@playwright/test/package.json').version,
    playwrightCoreSha256: sha256(
      readFileSync(
        resolve(dirname(require.resolve('playwright-core/package.json')), 'lib/coreBundle.js')
      )
    ),
    ...dependencyReceipt(root),
    harness: Object.fromEntries(
      ['harness.mjs', 'owned-profile.mjs', 'checkpoint-observer.mjs', 'vite.config.mjs'].map(
        name => [name, sha256(readFileSync(resolve(here, name)))]
      )
    ),
  }
}
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
async function stopServer(server) {
  if (!server?.pid) return
  // Only this invocation's detached process group. Never kill by port or name.
  try {
    process.kill(-server.pid, 'SIGTERM')
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
  if (server.exitCode === null && !server.signalCode)
    await new Promise(resolve => {
      const done = () => {
        clearTimeout(timeout)
        server.off('exit', done)
        resolve()
      }
      const timeout = setTimeout(done, 3000)
      server.once('exit', done)
    })
  try {
    process.kill(-server.pid, 'SIGKILL')
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}

// These openings start with input unlocked. Their first notice can pause the
// clock before the script starts its flyby (e.g. Mission 3 on turn 16).
const delayedIntroductions = new Set([3, 4, 7, 12, 13])

// Serialized into the page by Playwright. Only the bound scene may complete
// startup. A visible Skip can outlive the flyby or be inert under a notice.
function introductionAction({ mission, delayed, clicked }) {
  const scene = window.testScene,
    world = window.testStore.getWorld()
  if (
    scene !== window.testSceneRef.current ||
    scene.world !== world ||
    world.outcome.level !== mission ||
    !scene.renderer.domElement.isConnected
  )
    throw Error('Mission changed during introduction')

  const { flyby } = world
  const skip = document.querySelector('button.skip-introduction')
  if (!world.inputMask && !(flyby.flags & 1) && (!delayed || flyby.events.length)) {
    // Leave post-introduction notices for the caller. Wait for the UI to catch
    // up before the optional settleOpeningMessages can encounter a stale Skip.
    return !skip && 'ready'
  }
  if (scene.messageModal) {
    const box = document.querySelector('.campaign-messages details[open]')
    return box && { notice: box.dataset.messageSerial }
  }
  // A requested notice owns input even before React opens the box. A pending
  // one can settle during the pointer click, so wait for it too.
  if (world.messages.slots.some(message => message && message.flags & 0x20002)) return false
  // Active and skippable, with no final camera blend already in progress.
  if (
    !clicked &&
    (flyby.flags & 0x51) === 0x11 &&
    skip?.getClientRects().length &&
    getComputedStyle(skip).visibility !== 'hidden' &&
    !skip.disabled
  )
    return 'skip'
  return false
}

// A busy renderer can delay Playwright's reply after the game handled Skip.
// Observe one trusted event on either side of React's handler. A disappearing
// button or a naturally finished flyby alone cannot prove delivery.
function observeSkip(mission) {
  const scene = window.testScene,
    world = scene.world,
    button = document.querySelector('button.skip-introduction'),
    start = performance.now()
  const bound = () =>
    window.testScene === scene &&
    window.testSceneRef.current === scene &&
    window.testStore.getWorld() === world &&
    scene.world === world &&
    world.outcome.level === mission &&
    scene.renderer.domElement.isConnected
  let click, before, warmup, confirmed
  let count = 0
  function capture(event) {
    if (!button || event.target.closest?.('button.skip-introduction') !== button) return
    count++
    if (
      count === 1 &&
      event.isTrusted &&
      event.pointerType === 'mouse' &&
      event.button === 0 &&
      bound() &&
      !scene.messageModal &&
      !world.messages.slots.some(message => message && message.flags & 0x20002) &&
      (world.flyby.flags & 0x51) === 0x11
    ) {
      click = event
      before = world.flyby.flags
      warmup = world.flyby.warmup
    }
  }
  function bubble(event) {
    if (click !== event || event.defaultPrevented || !bound()) return
    const after = world.flyby.flags
    // interruptFlyby immediately ends warmup or starts the final blend.
    if (after === (warmup ? before & ~1 : before | 0x48))
      confirmed = { turn: world.turn, elapsedMs: performance.now() - start, before, after }
  }
  document.addEventListener('click', capture, true)
  document.addEventListener('click', bubble)
  return () => {
    document.removeEventListener('click', capture, true)
    document.removeEventListener('click', bubble)
    return { count, delivery: count === 1 && bound() && confirmed }
  }
}

export async function finishMissionIntroduction(
  page,
  mission,
  signal,
  TimeoutError,
  rejectedSkips
) {
  const deadline = performance.now() + 45000
  const remaining = () => {
    signal?.throwIfAborted()
    const ms = deadline - performance.now()
    if (ms <= 0) throw Error(`Mission ${mission} introduction timed out`)
    return ms
  }
  const state = { mission, delayed: delayedIntroductions.has(mission), clicked: false }
  const notices = new Set()
  let skipTimeout
  for (;;) {
    const handle = await page.waitForFunction(introductionAction, state, { timeout: remaining() })
    let action
    try {
      action = await handle.jsonValue()
    } finally {
      await handle.dispose()
    }
    remaining()
    if (action === 'ready')
      return {
        skipClicked: state.clicked,
        notices: [...notices],
        ...(skipTimeout && { skipTimeout }),
      }
    if (action === 'skip') {
      const observer = await page.evaluateHandle(observeSkip, mission)
      let timeout, failure, observation
      try {
        timeout = Math.min(2500, remaining())
        await page.getByRole('button', { name: /^Skip introduction/ }).click({
          timeout,
          noWaitAfter: true,
        })
      } catch (error) {
        if (!TimeoutError || !(error instanceof TimeoutError)) throw error
        failure = error
      } finally {
        try {
          observation = await observer.evaluate(stop => stop())
        } finally {
          await observer.dispose()
        }
      }
      remaining()
      if (failure) {
        if (!observation) throw failure
        const { count, delivery } = observation
        if (!delivery || !(delivery.elapsedMs < timeout)) {
          rejectedSkips?.set(failure, {
            mission,
            observedTargetClicks: count,
            timeoutMs: timeout,
            confirmedElapsedMs: delivery?.elapsedMs ?? null,
          })
          throw failure
        }
        skipTimeout = delivery
      }
      // A click can start a camera blend. Wait for actual unlock, even if a
      // notice arrives during that blend. Never issue a second Skip.
      state.clicked = true
    } else {
      const { notice } = action
      if (!notice || notices.has(notice) || notices.size >= 8)
        throw Error(`Mission ${mission} introduction stuck on notice ${notice}`)
      notices.add(notice)
      // A fresh Enter closes the public modal and retains the message tab.
      await page.keyboard.press('Enter')
    }
  }
}

export async function runLocalBrowser(options, scenario, report) {
  validatePort(options.port)
  if (options.phaseTimings !== undefined && typeof options.phaseTimings !== 'boolean')
    throw Error('Phase timings must be boolean')
  const root = resolve(options.gameRoot),
    output = resolve(options.output)
  if (options.profile) {
    validateProfilePaths(root, options.profile, output)
    if (existsSync(resolve(output, 'receipt.json')) || existsSync(resolve(output, 'server.log')))
      throw Error('Persistent runs require a fresh evidence output directory')
  }
  mkdirSync(output, { recursive: true })
  const receipt = {
    startedAt: new Date().toISOString(),
    source: sourceReceipt(root),
    launch: launchOptions(options.browserPath),
    softwarePerformanceOnly: true,
    errors: [],
    warnings: [],
    status: 'running',
  }
  if (!existsSync(receipt.launch.executablePath))
    throw Error(`Browser binary does not exist: ${receipt.launch.executablePath}`)
  const require = createRequire(resolve(root, 'package.json'))
  const { chromium, errors } = require('@playwright/test')
  // Keep the original error untouched. A scenario can catch it or fail for another reason.
  const rejectedSkips = new WeakMap()
  let browser,
    context,
    page,
    server,
    timer,
    startupTimer,
    readinessStarted,
    launchPromise,
    outcome,
    finalReceipt,
    lease
  let launchAttempted = false,
    cleanupVerified = false,
    checkpointIdentityVerified = false
  const log = createWriteStream(resolve(output, 'server.log'))
  const abort = new AbortController()
  // Fixed phase boundaries only: no extra I/O, timers, awaited work or browser
  // observations. These host wall intervals include scheduling, not CPU/GPU cost.
  // Keep the private marks away from scenario-owned receipt references until finalization.
  const phaseTimings = options.phaseTimings
    ? { protocol: 'local-render-phases-v1', origin: 'work-entry', events: [] }
    : null
  let phaseOrigin, workPhasesClosed = false
  const markPhase = phase => {
    if (!phaseTimings) return
    const now = performance.now()
    phaseOrigin ??= now
    phaseTimings.events.push({ phase, elapsedMs: now - phaseOrigin })
  }
  const markWorkPhase = phase => {
    if (!workPhasesClosed) markPhase(phase)
  }
  const onSignal = () => abort.abort(Error('Interrupted'))
  process.once('SIGINT', onSignal)
  process.once('SIGTERM', onSignal)
  const url = `http://127.0.0.1:${options.port}`
  const observeCheckpoint = async label => {
    if (!lease) throw Error('Checkpoint provenance requires an owned profile')
    abort.signal.throwIfAborted()
    if (typeof label !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9 -]{0,79}$/.test(label))
      throw Error('Checkpoint label must be short plain text')
    const checkpoint = await readCommittedCheckpoint(page)
    abort.signal.throwIfAborted()
    if (receipt.profile.checkpoints.length >= 256) throw Error('Checkpoint receipt limit reached')
    const observed = {
      label,
      observedAt: new Date().toISOString(),
      profileId: lease.profile.id,
      runId: lease.profile.runId,
      sourceFingerprint: receipt.source.fingerprint,
      checkpoint,
    }
    receipt.profile.checkpoints.push(observed)
    return structuredClone(observed)
  }
  const work = async () => {
    markWorkPhase('work-start')
    if (options.profile) {
      if (!options.scenario)
        throw Error('Persistent runs must name their scenario source with --scenario')
      const inputs = profileInputReceipt(root, options.scenario)
      if ((await import(pathToFileURL(resolve(options.scenario)).href)).default !== scenario)
        throw Error('Persistent scenario must be the named module’s default export')
      receipt.runtime = profileRuntimeReceipt(root, receipt.launch.executablePath, require)
      receipt.scenario = {
        path: resolve(options.scenario),
        sha256: sha256(readFileSync(resolve(options.scenario))),
      }
      lease = acquireProfile({
        path: options.profile,
        root,
        origin: url,
        source: receipt.source,
        inputs,
        runtime: receipt.runtime,
        output,
        correspondence: options.profileCorrespondence,
      })
      receipt.profile = lease.profile
      receipt.launch = persistentLaunchOptions(receipt.launch, lease.dataDir)
    }
    markWorkPhase('profile-ready')
    readinessStarted = Date.now()
    receipt.readiness = {
      timeoutMs: Math.min(60000, options.timeout),
      attempts: 0,
      first: null,
      last: null,
      elapsedMs: 0,
      listening: false,
      ready: false,
    }
    const readiness = receipt.readiness
    startupTimer = setTimeout(
      () =>
        abort.abort(
          new Error(
            `Local server readiness exceeded ${readiness.timeoutMs}ms; see readiness facts and server.log`
          )
        ),
      readiness.timeoutMs
    )
    server = spawn(
      resolve(root, 'node_modules/.bin/vite'),
      [
        '--config',
        resolve(here, 'vite.config.mjs'),
        '--host',
        '127.0.0.1',
        '--port',
        String(options.port),
        '--strictPort',
      ],
      {
        cwd: root,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          POPULOUS_GAME_ROOT: root,
          CLOUDFLARE_CF_FETCH_ENABLED: 'false',
          WRANGLER_SEND_METRICS: 'false',
          WRANGLER_WRITE_LOGS: 'false',
          WRANGLER_LOG_PATH: resolve(output, 'wrangler.log'),
          MINIFLARE_REGISTRY_PATH: resolve(output, 'registry'),
        },
      }
    )
    markWorkPhase('server-spawned')
    server.stdout.pipe(log)
    server.stderr.pipe(log)
    let listening = false
    server.stdout.on('data', chunk => {
      if (chunk.toString().includes(`127.0.0.1:${options.port}`)) {
        listening = true
        readiness.listening = true
      }
    })
    let spawnError
    server.once('error', error => {
      spawnError = error
    })
    try {
      for (;;) {
        abort.signal.throwIfAborted()
        if (spawnError) throw spawnError
        if (server.exitCode !== null || typeof server.signalCode === 'string')
          throw new Error(`Local server exited ${server.exitCode ?? server.signalCode}; see server.log`)
        if (listening) {
          readiness.attempts++
          const fact = { elapsedMs: Date.now() - readinessStarted, pending: true }
          readiness.first ??= fact
          readiness.last = fact
          try {
            const response = await fetch(url, {
              signal: AbortSignal.any([abort.signal, AbortSignal.timeout(1500)]),
            })
            fact.status = response.status
            fact.ok = response.ok
            fact.pending = false
          } catch (error) {
            fact.pending = false
            fact.error = {
              name: String(error?.name ?? '').slice(0, 80),
              message: String(error?.message ?? error).slice(0, 512),
              cause: String(error?.cause?.message ?? error?.cause ?? '').slice(0, 512),
            }
            // Undici wraps deterministic port rejection in TypeError('fetch failed').
            for (let cause = error, depth = 0; cause && depth < 4; cause = cause.cause, depth++)
              if (/\bbad port\b/i.test(String(cause.message)) || cause.code === 'ERR_UNSAFE_PORT')
                throw new Error(
                  `Local server readiness rejected a bad port: ${fact.error.message}; ${fact.error.cause}`,
                  { cause: error }
                )
          } finally {
            fact.elapsedMs = Date.now() - readinessStarted
          }
          abort.signal.throwIfAborted()
          if (spawnError) throw spawnError
          if (server.exitCode !== null || typeof server.signalCode === 'string')
            throw new Error(`Local server exited ${server.exitCode ?? server.signalCode}; see server.log`)
          if (fact.ok) {
            readiness.ready = true
            break
          }
        }
        await delay(250)
      }
    } finally {
      clearTimeout(startupTimer)
      readiness.elapsedMs = Date.now() - readinessStarted
    }
    abort.signal.throwIfAborted()
    markWorkPhase('server-ready')
    launchAttempted = true
    markWorkPhase('browser-launch-start')
    launchPromise = lease
      ? chromium.launchPersistentContext(lease.dataDir, receipt.launch)
      : chromium.launch(receipt.launch)
    const launched = await launchPromise
    markWorkPhase('browser-launch-end')
    if (lease) {
      context = launched
      browser = context.browser()
    } else {
      browser = launched
      context = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
        storageState: soundOffStorage(url),
      })
    }
    abort.signal.throwIfAborted()
    markWorkPhase('context-ready')
    receipt.browserVersion = browser.version()
    if (lease) {
      // Persistent state belongs solely to this game's loopback origin.
      await context.route('**/*', route =>
        new URL(route.request().url()).origin === url
          ? route.continue()
          : route.abort('blockedbyclient')
      )
      await context.routeWebSocket('**/*', route => {
        if (new URL(route.url()).origin === url.replace('http:', 'ws:')) route.connectToServer()
        else route.close()
      })
    }
    const watchPage = page => {
      page.on('pageerror', error => receipt.errors.push(String(error)))
      page.on('console', message => {
        if (message.type() === 'error') receipt.errors.push(message.text())
        if (message.type() === 'warning') receipt.warnings.push(message.text())
      })
    }
    context.on('page', watchPage)
    for (const existing of context.pages()) watchPage(existing)
    page = context.pages()[0] ?? (await context.newPage())
    page.setDefaultTimeout(45000)
    markWorkPhase('page-ready')
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    markWorkPhase('navigation-end')
    await waitForStartupMenu(page, { allowSelector: true })
    markWorkPhase('startup-menu-ready')
    if (lease) {
      receipt.profile.checkpointAtStart = await readCommittedCheckpoint(page)
      const previous = receipt.profile.previousRun
      if (
        previous &&
        JSON.stringify(receipt.profile.checkpointAtStart) !==
          JSON.stringify(previous.checkpointAtEnd)
      )
        throw Error(
          'Stored checkpoint differs from the previous terminal receipt; continuation is unverified'
        )
      if (!previous && receipt.profile.checkpointAtStart !== null)
        throw Error('New task profile unexpectedly contains a checkpoint')
      checkpointIdentityVerified = true
    }
    markWorkPhase('checkpoint-ready')
    const { bindGame, showAllMissions, settleOpeningMessages } = await import(pathToFileURL(resolve(root, 'scripts/browser-game.mjs')).href)
    const openMission = async (mission, { settleMessages = false } = {}) => {
      const mainMenu = page.getByRole('dialog', { name: 'Main menu', exact: true })
      if (await mainMenu.isVisible()) await openCampaignFromMainMenu(page)
      const button = page.getByRole('button', { name: `Mission ${mission}`, exact: true })
      if (!(await button.isVisible())) await showAllMissions(page)
      await button.focus()
      await page.keyboard.press('Enter')
      await bindGame(page)
      const introduction = await finishMissionIntroduction(
        page,
        mission,
        abort.signal,
        errors?.TimeoutError,
        rejectedSkips
      )
      if (settleMessages) await settleOpeningMessages(page)
      abort.signal.throwIfAborted()
      await page.evaluate(() => {
        if (
          window.testScene !== window.testSceneRef.current ||
          window.testScene.world !== window.testStore.getWorld() ||
          window.testScene.world.inputMask
        )
          throw Error('Mission changed before handoff')
      })
      return introduction
    }
    markWorkPhase('scenario-start')
    return scenario({
      browser,
      context,
      page,
      url,
      root,
      output,
      openMission,
      receipt,
      observeCheckpoint,
      signal: abort.signal,
    })
  }
  const expire = () => abort.abort(Error(`Run exceeded ${options.timeout}ms`))
  const started = process.hrtime.bigint()
  try {
    report?.('start', started, { timeoutMs: options.timeout, source: receipt.source.fingerprint })
    const result = await Promise.race([
      new Promise((_, reject) => {
        timer = setTimeout(expire, options.timeout)
        abort.signal.addEventListener('abort', () => reject(abort.signal.reason), { once: true })
      }),
      work(),
    ])
    // A synchronous callback can finish after the deadline and drain its
    // promise continuations before the host gets to run the timeout.
    const returned = process.hrtime.bigint()
    if (Number(returned - started) / 1e6 >= options.timeout) expire()
    abort.signal.throwIfAborted()
    outcome = { status: 'passed', result }
    report?.('passed', returned)
    markWorkPhase('work-passed')
    workPhasesClosed = true
  } catch (error) {
    outcome = { status: 'failed', failure: error.stack ?? String(error) }
    report?.('failed', process.hrtime.bigint(), { failure: outcome.failure.slice(0, 512) })
    markWorkPhase('work-failed')
    workPhasesClosed = true
    if (rejectedSkips.has(error)) outcome.skipFailure = rejectedSkips.get(error)
    if (browser)
      for (const [index, page] of browser
        .contexts()
        .flatMap(c => c.pages())
        .entries()) {
        await page
          .screenshot({ path: resolve(output, `failure-${index}.png`), timeout: 5000 })
          .catch(() => {})
      }
  } finally {
    markPhase('cleanup-start')
    clearTimeout(timer)
    clearTimeout(startupTimer)
    if (receipt.readiness && !receipt.readiness.ready) {
      receipt.readiness.elapsedMs = Date.now() - readinessStarted
      if (abort.signal.aborted)
        receipt.readiness.abortReason = String(
          abort.signal.reason?.message ?? abort.signal.reason
        ).slice(0, 512)
    }
    abort.abort()
    if (launchPromise) {
      const launched = await launchPromise.catch(() => null)
      if (lease && launched) {
        context = launched
        browser = context.browser()
      } else if (launched) browser = launched
    }
    if (lease && page && !page.isClosed()) {
      try {
        let timeout
        try {
          receipt.profile.checkpointAtEnd = await Promise.race([
            readCommittedCheckpoint(page),
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(Error('Terminal checkpoint read timed out')), 5000)
            }),
          ])
        } finally {
          clearTimeout(timeout)
        }
      } catch (error) {
        receipt.profile.checkpointReadFailure = String(error)
      }
    }
    if (lease && !launchAttempted)
      receipt.profile.checkpointAtEnd = receipt.profile.previousRun?.checkpointAtEnd ?? null
    try {
      if (browser) {
        let timeout
        try {
          await Promise.race([
            lease ? context.close() : browser.close(),
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(Error('Owned browser close timed out')), 10000)
            }),
          ])
        } finally {
          clearTimeout(timeout)
        }
        cleanupVerified = !browser.isConnected()
        if (!cleanupVerified)
          outcome = {
            status: 'failed',
            failure: 'Error: Owned browser remains connected after close',
            previousFailure: outcome.failure,
          }
      } else cleanupVerified = !launchAttempted
    } catch (error) {
      outcome = { status: 'failed', failure: String(error), previousFailure: outcome.failure }
    }
    markPhase('browser-cleanup-settled')
    try {
      await stopServer(server)
    } catch (error) {
      outcome = { status: 'failed', failure: String(error), previousFailure: outcome.failure }
    }
    markPhase('server-cleanup-settled')
    log.end()
    process.removeListener('SIGINT', onSignal)
    process.removeListener('SIGTERM', onSignal)
    const sourceAfter = sourceReceipt(root)
    if (receipt.source.fingerprint !== sourceAfter.fingerprint)
      outcome = {
        status: 'failed',
        failure: 'Source bytes changed during execution',
        previousFailure: outcome.failure,
      }
    if (lease) {
      receipt.profile.cleanupVerified = cleanupVerified
      receipt.profile.continuationVerified =
        (!launchAttempted || checkpointIdentityVerified) &&
        receipt.source.fingerprint === sourceAfter.fingerprint
      try {
        receipt.runtimeAfter = profileRuntimeReceipt(root, receipt.launch.executablePath, require)
        receipt.scenarioAfter = {
          path: receipt.scenario.path,
          sha256: sha256(readFileSync(receipt.scenario.path)),
        }
        if (
          JSON.stringify(receipt.runtimeAfter) !== JSON.stringify(receipt.runtime) ||
          receipt.scenarioAfter.sha256 !== receipt.scenario.sha256
        ) {
          receipt.profile.continuationVerified = false
          outcome = {
            status: 'failed',
            failure: 'Error: Runtime/scenario bytes changed during execution',
            previousFailure: outcome.failure,
          }
        }
      } catch (error) {
        receipt.profile.continuationVerified = false
        outcome = { status: 'failed', failure: String(error), previousFailure: outcome.failure }
      }
      if (
        !cleanupVerified ||
        !receipt.profile.continuationVerified ||
        !Object.hasOwn(receipt.profile, 'checkpointAtEnd')
      )
        outcome = {
          status: 'failed',
          failure: 'Profile cleanup/checkpoint provenance is unverified; lock retained',
          previousFailure: outcome.failure,
        }
    }
    // Detach nested arrays/results from scenario-owned references before writing.
    markPhase('receipt-finalizing')
    finalReceipt = structuredClone({
      ...receipt,
      ...outcome,
      ...(phaseTimings ? { phaseTimings } : {}),
      finishedAt: new Date().toISOString(),
      sourceAfter,
    })
    if (finalReceipt.status !== 'passed') delete finalReceipt.result
    writeFileSync(resolve(output, 'receipt.json'), JSON.stringify(finalReceipt, null, 2) + '\n')
    if (
      lease &&
      cleanupVerified &&
      finalReceipt.profile.continuationVerified &&
      Object.hasOwn(finalReceipt.profile, 'checkpointAtEnd')
    ) {
      try {
        lease.finish(finalReceipt, cleanupVerified)
      } catch (error) {
        finalReceipt.status = 'failed'
        finalReceipt.failure = String(error)
        delete finalReceipt.result
        delete finalReceipt.skipFailure
        writeFileSync(resolve(output, 'receipt.json'), JSON.stringify(finalReceipt, null, 2) + '\n')
      }
    }
  }
  if (finalReceipt.status !== 'passed') throw Error(finalReceipt.failure)
  return finalReceipt
}
export async function smoke({ page, openMission, output, receipt }, mission = 1) {
  const introduction = await openMission(mission, { settleMessages: true })
  const entryTurn = await page.evaluate(() => window.testScene.world.turn)
  const advanced = await page.waitForFunction(turn => window.testScene.world.turn > turn, entryTurn)
  await advanced.dispose()
  const result = await page.evaluate(mission => {
    const scene = window.testScene,
      gl = scene.renderer.getContext(),
      debug = gl.getExtension('WEBGL_debug_renderer_info')
    if (
      scene !== window.testSceneRef.current ||
      scene.world !== window.testStore.getWorld() ||
      scene.world.outcome.level !== mission ||
      scene.world.status !== 'playing' ||
      scene.world.paused ||
      scene.world.inputMask ||
      scene.messageModal ||
      scene.world.messages.slots.some(message => message && message.flags & 0x20002) ||
      !scene.renderer.domElement.isConnected ||
      gl.isContextLost()
    )
      throw Error(`Mission ${mission} did not reach a live battlefield`)
    return {
      level: scene.world.outcome.level,
      turn: scene.world.turn,
      status: scene.world.status,
      webglVersion: gl.getParameter(gl.VERSION),
      renderer: debug
        ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
      canvas: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    }
  }, mission)
  if (!result.webglVersion.startsWith('WebGL 2.0')) throw Error('Actual game did not create WebGL2')
  await page.screenshot({ path: resolve(output, 'mission.png') })
  if (receipt.errors.length) throw Error(`Browser errors during startup: ${receipt.errors[0]}`)
  return { ...result, entryTurn, introduction }
}
export async function runCli(argv, report) {
  const options = parseOptions(argv)
  if (report && options.profile) throw Error('Supervised runs require an ephemeral browser')
  if (options.profile) profileInputReceipt(resolve(options.gameRoot), options.scenario)
  const scenario = options.scenario
    ? (await import(pathToFileURL(resolve(options.scenario)).href)).default
    : args => smoke(args, options.mission)
  return runLocalBrowser(options, scenario, report)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const receipt = await runCli(process.argv.slice(2))
    console.log(
      JSON.stringify({ status: receipt.status, source: receipt.source, result: receipt.result })
    )
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  }
}
