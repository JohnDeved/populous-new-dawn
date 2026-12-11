import assert from 'node:assert/strict'
import test from 'node:test'
import { minimapPick } from '../app/minimap.ts'
import { createWorld, nativePosition, browserPosition } from '../app/model.ts'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

// Execute the production listener installer with controlled browser event targets.
const runtime = readFileSync(new URL('../app/scene-input-runtime.ts', import.meta.url), 'utf8')
const source = runtime.match(/^export function installInputListeners\([^]*?^}/m)?.[0]
assert.ok(source, 'production listener installer')
const install = new Function(
  'window',
  'document',
  'browserPosition',
  'nativePosition',
  'minimapPick',
  stripTypeScriptTypes(source.replace(/^export /, '')) + '\nreturn installInputListeners'
)

function scanner() {
  const calls = [],
    rect = { left: 20, top: 30, width: 100, height: 96 },
    minimap = { getBoundingClientRect: () => rect },
    listeners = new Map(),
    world = createWorld(1, 'scalable'),
    viewPoint = browserPosition({ x: 31744, y: 33792 }),
    scene = {
      world,
      viewPoint,
      cameraBearing: Math.PI / 4,
      mini: { width: 100, height: 96 },
      renderer: { domElement: {} },
      focus: (...args) => calls.push(args),
      listen(target, type, listener) {
        if (target === minimap) listeners.set(type, listener)
      },
    }
  install({}, {}, browserPosition, nativePosition, minimapPick)(scene, minimap)
  world.inputMask = 0
  const down = listeners.get('pointerdown')
  assert.equal(typeof down, 'function')
  return {
    calls,
    rect,
    scene,
    click: (x, y, button = 0) => {
      const before = calls.length
      down({ clientX: rect.left + x, clientY: rect.top + y, button })
      return calls.length - before
    },
    expected: (x, y) => [
      browserPosition(
        minimapPick(
          scene.mini.width,
          scene.mini.height,
          nativePosition(world, viewPoint),
          Math.round((scene.cameraBearing * 1024) / Math.PI),
          { x, y }
        )
      ),
      { animate: true },
    ],
  }
}

test('Scanner Map focuses in-radius clicks and includes the exact right boundary', () => {
  const map = scanner()
  assert.equal(map.click(60, 48), 1)
  assert.deepEqual(map.calls.at(-1), map.expected(60, 48))
  assert.equal(map.click(94, 46), 1)
  assert.deepEqual(map.calls.at(-1), map.expected(94, 46))
  assert.equal(map.click(95, 46), 0)
  assert.equal(map.click(10, 10), 0)
})

test('Scanner Map uses backing coordinates when the CSS rectangle is resized', () => {
  const map = scanner()
  Object.assign(map.rect, { width: 200, height: 192 })
  assert.equal(map.click(188, 92), 1)
  assert.deepEqual(map.calls.at(-1), map.expected(94, 46))
  assert.equal(map.click(190, 92), 0)
  assert.equal(map.click(20, 20), 0)
  Object.assign(map.scene.mini, { width: 151, height: 145 })
  Object.assign(map.rect, { width: 302, height: 145 })
  assert.equal(map.click(286, 70), 1)
  assert.deepEqual(map.calls.at(-1), map.expected(143, 70))
  assert.equal(map.click(288, 70), 0)
  assert.equal(map.click(146, 140), 1)
  assert.deepEqual(map.calls.at(-1), map.expected(73, 140))
  Object.assign(map.scene.mini, { width: 96, height: 100 })
  Object.assign(map.rect, { width: 96, height: 100 })
  assert.equal(map.click(46, 94), 1)
  assert.equal(map.click(46, 95), 0)
})

test('Scanner Map keeps button, input mask and message modal gating', () => {
  const map = scanner()
  assert.equal(map.click(60, 48, 2), 0)
  map.scene.world.inputMask = 4
  assert.equal(map.click(60, 48), 0)
  map.scene.world.inputMask = 0
  map.scene.messageModal = {}
  assert.equal(map.click(60, 48), 0)
  map.scene.messageModal = null
  map.rect.width = 0
  assert.equal(map.click(60, 48), 0)
  map.rect.width = Infinity
  assert.equal(map.click(60, 48), 0)
})
