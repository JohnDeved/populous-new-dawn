import assert from 'node:assert/strict'
import test from 'node:test'
import {
  angelCameraPosition,
  isAngelCameraShortcut,
  nearestCameraAngel,
  trackedCameraAngel,
} from '../app/angel-camera.ts'
import { browserPosition } from '../app/world-coordinates.ts'
import {
  quickCameraAction,
  quickCameraTarget,
  overviewShortcut,
} from '../app/quick-camera-shortcuts.ts'
import { followerGroupShortcut } from '../app/follower-groups.ts'
import { pageEffect, messageBoxBindings, noOp } from './support/follower-nearby-page.mjs'

const key = (overrides = {}) => ({
  code: 'Backslash',
  key: '|',
  shiftKey: true,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  defaultPrevented: false,
  ...overrides,
})
const angel = (id, x, team = 'blue', state = {}) => ({
  id,
  kind: 'angel',
  team,
  age: 0,
  duration: Infinity,
  ...browserPosition({ x, y: 0 }),
  angel: { phase: 'seeking', lifetime: 100, ...state },
})

test('Angel follow is a fresh physical Shift+Backslash press', () => {
  for (const glyph of ['|', '~', "'"])
    assert.equal(isAngelCameraShortcut(key({ key: glyph })), true)
  for (const variant of [
    { shiftKey: false },
    { ctrlKey: true },
    { altKey: true },
    { metaKey: true },
    { repeat: true },
    { defaultPrevented: true },
    { code: 'IntlBackslash', key: '#' },
    { code: 'Period' },
    { code: 'KeyH' },
  ])
    assert.equal(isAngelCameraShortcut(key(variant)), false)
})

test('Angel target uses committed camera coordinates and retains the chosen live ID', () => {
  const first = angel(12, 256)
  const closerWithoutWrap = angel(7, 63000)
  const w = {
    manaWorld: { playerTribe: 0 },
    effects: [
      angel(99, 65088, 'red'),
      closerWithoutWrap,
      first,
      angel(5, 65024, 'blue', { phase: 'dying' }),
      angel(4, 65024, 'blue', { lifetime: 0 }),
    ],
  }
  const camera = { x: 65024, y: 0 }
  assert.equal(nearestCameraAngel(w, camera).id, 12)
  Object.assign(first, browserPosition({ x: 15000, y: 700 }))
  assert.equal(nearestCameraAngel(w, camera).id, 7)
  assert.deepEqual(angelCameraPosition(trackedCameraAngel(w, 12)), { x: 15000, y: 700 })
  first.angel.phase = 'dying'
  assert.equal(trackedCameraAngel(w, 12), undefined)
  assert.equal(trackedCameraAngel(w, 99), undefined)
  assert.equal(nearestCameraAngel({ ...w, effects: [] }, camera), undefined)
})

test('the shipped Page key handler arms only the current active, unblocked scene', () => {
  class Element {
    constructor(editable = false) {
      this.editable = editable
    }
    closest(selector) {
      return selector.includes('[contenteditable]') && this.editable ? this : null
    }
  }
  for (const [label, change, accepted] of [
    ['live', noOp, true],
    ...['repeat', 'altKey', 'metaKey', 'ctrlKey', 'defaultPrevented'].map(key => [
      key,
      f => {
        f.event[key] = true
      },
      false,
    ]),
    [
      'browser pause',
      f => {
        f.world.paused = true
      },
      false,
    ],
    [
      'native pause',
      f => {
        f.world.land.landFlags |= 2
      },
      false,
    ],
    [
      'input mask',
      f => {
        f.world.inputMask = 128
      },
      false,
    ],
    [
      'camera modal',
      f => {
        f.camera.modalSuspended = true
      },
      false,
    ],
    [
      'message modal',
      f => {
        f.camera.messageModal = true
      },
      false,
    ],
    [
      'overview',
      f => {
        f.camera.overviewActive = true
      },
      false,
    ],
    [
      'selector',
      f => {
        f.bindings.selectorOpen = true
      },
      false,
    ],
    [
      'stale scene',
      f => {
        f.camera.world = {}
      },
      false,
    ],
    [
      'editable target',
      f => {
        f.event.target = new Element(true)
      },
      false,
    ],
    [
      'untrusted',
      f => {
        f.event.isTrusted = false
      },
      false,
    ],
  ]) {
    const world = { status: 'playing', land: { landFlags: 0 }, outcome: {}, inputMask: 0 },
      listeners = new Map()
    let portrait = 0,
      tracked = 0,
      prevented = false
    const event = {
      ...key(),
      isTrusted: true,
      target: new Element(),
      preventDefault: () => {
        prevented = true
      },
    }
    const camera = {
      world,
      trackPortrait: () => {
        portrait++
        return true
      },
      trackAngel: () => {
        tracked++
      },
    }
    const bindings = {
      Element,
      world,
      ready: true,
      update: noOp,
      menu: false,
      cheatsOpen: false,
      selectorOpen: false,
      messageDetails: { current: new Map() },
      ...messageBoxBindings,
      SPELLS: [],
      followerGroupShortcut,
      overviewShortcut,
      quickCameraAction,
      quickCameraTarget,
      isAngelCameraShortcut,
      engine: { current: camera },
      store: { getWorld: () => world, change: action => action(world) },
      window: {
        addEventListener: (name, fn) => listeners.set(name, fn),
        removeEventListener: noOp,
      },
    }
    change({ world, camera, bindings, event })
    const cleanup = pageEffect("window.addEventListener('keydown', key)", bindings)()
    listeners.get('keydown')(event)
    assert.equal(tracked, Number(accepted), label)
    assert.equal(prevented, accepted, label)
    assert.equal(portrait, 0)
    prevented = false
    event.shiftKey = false
    event.key = '\\'
    listeners.get('keydown')(event)
    assert.equal(tracked, Number(accepted), label)
    assert.equal(portrait, Number(accepted), label)
    assert.equal(prevented, accepted, label)
    cleanup()
  }
})
