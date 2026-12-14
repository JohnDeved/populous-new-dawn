import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Run the actual fixed-turn checker's input handoff. The browser replay
// supplies the real camera, modal, synchronisation and keyboard delivery.
const source = readFileSync(
  new URL('../scripts/check-browser-campaign-natural-victory.mjs', import.meta.url),
  'utf8'
)
const start = source.indexOf('async function dismissFlyby(page)')
const end = source.indexOf('async function selectClass', start)
assert.ok(start !== -1 && end > start)

async function replay({ locked = true, modal = false, endOnClose = false, mustStay = false } = {}) {
  const events = []
  const scene = {
    world: { inputMask: locked ? 64 : 0, flyby: { flags: 17 }, turn: 7430 },
    messageModal: modal,
    animate() {
      events.push('frame')
    },
  }
  const api = { testScene: scene }
  const run = fn =>
    new Function(
      'globalThis',
      'cancelAnimationFrame',
      'performance',
      `return (${fn.toString()})()`
    )(api, () => {}, { now: () => 1 })
  const page = {
    evaluate: async fn => run(fn),
    waitForFunction: async fn => assert.ok(run(fn), 'waited on blocked flight'),
    locator: selector => {
      assert.equal(selector, '.campaign-messages details[open] p')
      return {
        first: () => ({
          waitFor: async ({ state }) => {
            assert.equal(state, 'visible')
            assert.ok(scene.messageModal)
            events.push('read')
          },
        }),
      }
    },
    keyboard: {
      press: async key => {
        events.push(key)
        if (key === 'Enter') {
          assert.ok(scene.messageModal)
          scene.messageModal = false
          if (endOnClose) scene.world.inputMask = 0
        } else if (!scene.messageModal && !mustStay) {
          assert.equal(key, 'Escape')
          scene.world.inputMask = 0
        }
      },
    },
  }
  const action = new Function(
    'suspendOwnedFrame',
    'captureCameraEvidence',
    `${source.slice(start, end)};return dismissFlyby`
  )(
    () => events.push('suspended'),
    () => events.push('observed')
  )
  await action(page)
  return events
}

test('the campaign replay reads the live Shaman message before it tries to resume the flight', async () => {
  assert.deepEqual(await replay({ modal: true }), [
    'frame',
    'Escape',
    'read',
    'observed',
    'Enter',
    'Escape',
    'suspended',
  ])
  assert.deepEqual(await replay({ modal: true, endOnClose: true }), [
    'frame',
    'Escape',
    'read',
    'observed',
    'Enter',
    'suspended',
  ])
})
test('uninterrupted flight and unmasked controls keep the old inputs and assert actual release', async () => {
  assert.deepEqual(await replay(), ['frame', 'Escape', 'suspended'])
  assert.deepEqual(await replay({ locked: false }), [])
  await assert.rejects(replay({ mustStay: true }), /waited on blocked flight/)
})
