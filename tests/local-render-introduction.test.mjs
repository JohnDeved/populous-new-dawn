import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { errors } from '@playwright/test'
import { createWorld, tick } from '../app/model.ts'
import { missionNumbers } from '../app/mission-data.ts'
import { finishMissionIntroduction, smoke } from '../scripts/local-render/harness.mjs'

// Playwright serializes the predicate. Supply consecutive public UI and scene
// observations separately so a premature return or a click under a modal fails.
function entry(mission, frames, clickError, dispatch) {
  const inputs = []
  const rejectedSkips = new WeakMap()
  const listeners = new Map()
  let context,
    clock = 0,
    observing = false
  let index = 0,
    outstanding = false,
    budget = 45000
  const page = {
    async waitForFunction(predicate, state, { timeout }) {
      assert.equal(outstanding, false)
      assert.equal(observing, false)
      assert.equal(listeners.size, 0)
      assert.ok(timeout > 0 && timeout <= budget)
      budget = timeout
      while (index < frames.length) {
        const {
          mask = 0,
          flags = 16,
          started = false,
          notice,
          pending,
          button,
          replaced,
        } = frames[index++]
        const world = {
          turn: 86,
          outcome: { level: mission },
          inputMask: mask,
          flyby: { flags, warmup: dispatch?.warmup ?? 0, events: started || flags & 1 ? [{}] : [] },
          messages: { slots: [pending ? { flags: pending } : null] },
        }
        const scene = {
          world,
          messageModal: notice !== undefined,
          renderer: { domElement: { isConnected: true } },
        }
        const skip = button && { getClientRects: () => [1], disabled: button === 'disabled' }
        const sandbox = {
          state,
          performance: { now: () => clock },
          window: {
            testScene: scene,
            testSceneRef: { current: replaced ? { ...scene } : scene },
            testStore: { getWorld: () => world },
          },
          document: {
            addEventListener(type, fn, capture = false) {
              assert.equal(type, 'click')
              assert.equal(listeners.has(capture), false)
              listeners.set(capture, fn)
            },
            removeEventListener(type, fn, capture = false) {
              assert.equal(type, 'click')
              assert.equal(listeners.get(capture), fn)
              listeners.delete(capture)
            },
            querySelector(selector) {
              if (selector === 'button.skip-introduction') return skip || null
              assert.equal(selector, '.campaign-messages details[open]')
              return scene.messageModal ? { dataset: { messageSerial: String(notice) } } : null
            },
          },
          getComputedStyle: () => ({ visibility: button === 'hidden' ? 'hidden' : 'visible' }),
        }
        const result = runInNewContext(`(${predicate})(state)`, sandbox)
        if (!result) continue
        context = sandbox
        outstanding = true
        return {
          jsonValue: () => result,
          dispose: () => {
            outstanding = false
          },
        }
      }
      throw Error('Wait exhausted')
    },
    keyboard: { press: key => inputs.push([index, key]) },
    async evaluateHandle(fn, level) {
      const read = runInNewContext(`(${fn})(${level})`, context)
      observing = true
      return {
        evaluate: getter => structuredClone(getter(read)),
        dispose: () => {
          observing = false
        },
      }
    },
    getByRole(role, { name }) {
      assert.equal(role, 'button')
      assert.match('Skip introduction ESC', name)
      return {
        click({ timeout, noWaitAfter }) {
          assert.ok(timeout > 0 && timeout <= 2500 && timeout <= budget)
          assert.equal(noWaitAfter, true)
          inputs.push([index, 'Skip'])
          if (dispatch) {
            const { document, window } = context
            const skip = document.querySelector('button.skip-introduction')
            const event = {
              isTrusted: dispatch.trusted ?? true,
              pointerType: dispatch.pointerType ?? 'mouse',
              defaultPrevented: dispatch.prevented,
              button: dispatch.button ?? 0,
              target: { closest: () => (dispatch.other ? {} : skip) },
            }
            clock = dispatch.ms ?? 640
            // A notice can arrive after the initial poll, while the locator
            // is waiting for the button to stabilize.
            if (dispatch.pending)
              window.testScene.world.messages.slots[0] = { flags: dispatch.pending }
            if (dispatch.modal) window.testScene.messageModal = true
            listeners.get(true)?.(event)
            if (dispatch.replaced) window.testSceneRef.current = {}
            window.testScene.world.flyby.flags = dispatch.flags ?? 93
            if (!dispatch.blocked) listeners.get(false)?.(event)
            if (dispatch.duplicate) listeners.get(true)?.({ ...event })
            dispatch.abort?.()
            clock = 3500 // the driver response arrives after the input budget
          }
          if (clickError) throw clickError
        },
      }
    },
  }
  return {
    inputs,
    rejectedSkips,
    async run(signal) {
      let result
      try {
        result = await finishMissionIntroduction(
          page,
          mission,
          signal,
          errors.TimeoutError,
          rejectedSkips
        )
      } finally {
        assert.equal(listeners.size, 0)
        assert.equal(observing, false)
      }
      assert.equal(index, frames.length, 'Opening returned before the last observation')
      assert.equal(outstanding, false, 'Wait handle leaked')
      return result
    },
  }
}

const flying = { mask: 64, flags: 21, button: true }

test('a late Skip confirmation needs an in-budget trusted transition and real unlock', async () => {
  const timeout = new errors.TimeoutError('late confirmation')
  const scenario = entry(1, [flying, { ...flying, flags: 93 }, { mask: 64 }, {}], timeout, {})
  assert.deepEqual(await scenario.run(), {
    skipClicked: true,
    notices: [],
    skipTimeout: { turn: 86, elapsedMs: 640, before: 21, after: 93 },
  })
  assert.deepEqual(scenario.inputs, [[1, 'Skip']])
  assert.equal(scenario.rejectedSkips.has(timeout), false)
  const warmup = entry(1, [flying, {}], timeout, { warmup: 1, flags: 20 })
  assert.equal((await warmup.run()).skipTimeout.after, 20)
  await assert.rejects(entry(1, [flying, { mask: 64 }], timeout, {}).run(), /Wait exhausted/)
  const controller = new AbortController()
  const cancelled = entry(1, [flying, {}], timeout, {
    abort: () => controller.abort(new Error('Stopped during Skip')),
  })
  await assert.rejects(cancelled.run(controller.signal), /Stopped during Skip/)
  assert.deepEqual(cancelled.inputs, [[1, 'Skip']])
  assert.equal(cancelled.rejectedSkips.has(timeout), false)
})

test('uncertain, blocked, stale and late Skip inputs fail without retry', async () => {
  for (const [dispatch, observedTargetClicks, confirmedElapsedMs = null] of [
    [undefined, 0],
    [{ blocked: true }, 1],
    [{ trusted: false }, 1],
    [{ button: 2 }, 1],
    [{ other: true }, 0],
    [{ flags: 21 }, 1],
    [{ flags: 20 }, 1],
    [{ replaced: true }, 1],
    [{ modal: true }, 1],
    [{ pending: 2 }, 1],
    [{ pending: 0x20000 }, 1],
    [{ ms: 2500 }, 1, 2500],
    [{ ms: 2501 }, 1, 2501],
    [{ prevented: true }, 1],
    [{ duplicate: true }, 2],
    [{ warmup: 1 }, 1],
    [{ pointerType: '' }, 1],
  ]) {
    const timeout = new errors.TimeoutError('unconfirmed Skip')
    const stack = timeout.stack
    const scenario = entry(1, [flying, {}], timeout, dispatch)
    await assert.rejects(scenario.run(), error => error === timeout)
    assert.equal(timeout.stack, stack)
    assert.deepEqual(scenario.rejectedSkips.get(timeout), {
      mission: 1,
      observedTargetClicks,
      timeoutMs: 2500,
      confirmedElapsedMs,
    })
    assert.deepEqual(scenario.inputs, [[1, 'Skip']])
  }
  const failure = Object.assign(new Error('unrelated'), { name: 'TimeoutError' })
  const unrelated = entry(1, [flying, {}], failure, {})
  await assert.rejects(unrelated.run(), error => error === failure)
  assert.equal(unrelated.rejectedSkips.has(failure), false)
})

test('a pending or open box owns Skip, including a notice during the final camera blend', async () => {
  const scenario = entry(1, [
    { mask: 128 },
    { ...flying, pending: 0x20000 },
    { ...flying, pending: 2 },
    { ...flying, notice: 0 },
    { ...flying, button: 'hidden' },
    { ...flying, button: 'disabled' },
    flying,
    flying,
    { ...flying, flags: 93, notice: 1 },
    { ...flying, flags: 93 },
    { button: true },
    { notice: 2 },
  ])
  assert.deepEqual(await scenario.run(), { skipClicked: true, notices: ['0', '1'] })
  assert.deepEqual(scenario.inputs, [
    [4, 'Enter'],
    [7, 'Skip'],
    [9, 'Enter'],
  ])
})

test('handle a pre-flyby notice and wait for the control to mount after the flag', async () => {
  const scenario = entry(5, [
    { mask: 128, notice: 0 },
    { mask: 128 },
    { ...flying, button: false },
    flying,
    {},
  ])
  await scenario.run()
  assert.deepEqual(scenario.inputs, [
    [1, 'Enter'],
    [4, 'Skip'],
  ])
})

test('distinguish delayed introductions from unlocked missions with their own notices', async () => {
  for (const level of missionNumbers) {
    const world = createWorld(level, 'scalable')
    if (world.inputMask || world.flyby.flags & 1) continue
    // Observe the actual early campaign scripts, including Mission 3 on turn 16.
    tick(world, 20 / 12)
    const delayed = !!(world.flyby.flags & 1)
    const opening = { notice: 0 }
    const scenario = entry(level, delayed ? [opening, {}, flying, { started: true }] : [opening])
    await scenario.run()
    assert.deepEqual(
      scenario.inputs,
      delayed
        ? [
            [1, 'Enter'],
            [3, 'Skip'],
          ]
        : [],
      `Mission ${level}`
    )
  }
})

test('natural completion needs no Skip and failures never replay a physical input', async () => {
  const natural = entry(1, [{ ...flying, flags: 93 }, {}])
  assert.deepEqual(await natural.run(), { skipClicked: false, notices: [] })
  const failed = entry(1, [flying, {}], new Error('Uncertain delivery'))
  await assert.rejects(failed.run(), /Uncertain delivery/)
  assert.deepEqual(failed.inputs, [[1, 'Skip']])
  const stuck = entry(5, [
    { mask: 128, notice: 0 },
    { mask: 128, notice: 0 },
  ])
  await assert.rejects(stuck.run(), /stuck on notice 0/)
  assert.deepEqual(stuck.inputs, [[1, 'Enter']])
  await assert.rejects(entry(1, [{ mask: 128 }]).run(), /Wait exhausted/)
  await assert.rejects(entry(1, [{ replaced: true }]).run(), /Mission changed/)
  const aborted = entry(1, [flying])
  await assert.rejects(aborted.run(AbortSignal.abort(new Error('Stopped'))), /Stopped/)
  assert.deepEqual(aborted.inputs, [])
})

test('smoke requires an advancing, live mission before writing a screenshot', async () => {
  for (const fail of ['stalled', 'wrong mission', 'paused', 'pending', 'lost context', null]) {
    const world = {
      outcome: { level: fail === 'wrong mission' ? 2 : 1 },
      turn: 76,
      paused: fail === 'paused',
      inputMask: 0,
      messages: { slots: [fail === 'pending' ? { flags: 2 } : null] },
      status: 'playing',
    }
    const gl = {
      getExtension: () => null,
      getParameter: () => 'WebGL 2.0',
      isContextLost: () => fail === 'lost context',
    }
    const scene = { world, renderer: { domElement: { isConnected: true }, getContext: () => gl } }
    const window = {
      testScene: scene,
      testSceneRef: { current: scene },
      testStore: { getWorld: () => world },
    }
    let captures = 0
    const result = smoke({
      openMission(level, options) {
        assert.equal(level, 1)
        assert.deepEqual(options, { settleMessages: true })
      },
      output: '/supplied',
      receipt: { errors: [] },
      page: {
        evaluate: (fn, arg) => runInNewContext(`(${fn})(arg)`, { window, arg }),
        waitForFunction(fn, arg) {
          if (fail !== 'stalled') world.turn++
          if (!runInNewContext(`(${fn})(arg)`, { window, arg })) throw Error('Wait exhausted')
          return { dispose() {} }
        },
        screenshot: () => captures++,
      },
    })
    if (fail)
      await assert.rejects(result, fail === 'stalled' ? /Wait exhausted/ : /live battlefield/)
    else assert.equal((await result).turn, 77)
    assert.equal(captures, fail ? 0 : 1)
  }
})
