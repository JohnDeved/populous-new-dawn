import test from 'node:test'
import assert from 'node:assert/strict'
import { cast, requestTutorial, spellTargetError, ROUTE_FAILURE_TEXT } from '../app/model.ts'
import { createGameStore } from '../app/game-store.ts'
import { drawRouteTooltip } from '../app/route-tooltip.ts'
import { createTooltip, showRouteTooltip, stepTooltip } from '../app/tooltips.ts'
import { tooltipCallerFixture } from './support/tooltip-scene.mjs'
import { createStartedWorld, finishLevelStart } from './level-start-fixture.mjs'

const water = { x: -5, z: 13 },
  waterText = 'Casting on water has no effect.',
  balloonText = 'You cannot cast Landbridge from a Balloon.'
function position(w = createStartedWorld(1)) {
  // Supply the position and stock after Head 29. The browser earns all four.
  Object.assign(
    w.units.find(u => u.id === 30),
    { x: -5, z: 26.75 }
  )
  w.mode = 'bridge'
  w.shots.bridge = 4
  w.lastOrderCell = 0x5a5a
  return w
}

test('invalid water target publishes once per release, never on hover or without stock', () => {
  const w = position(),
    ordinary = w.lastOrderCell,
    messages = structuredClone(w.messages),
    sounds = structuredClone(w.sounds),
    rng = w.randomState,
    cosmetic = structuredClone(w.cosmeticRandom),
    stock = structuredClone(w.manaWorld.spells)
  for (let i = 0; i < 12; i++) assert.equal(spellTargetError(w, 'bridge', water).code, -3)
  assert.equal(w.routeNotice, null)
  w.shots.bridge = 0
  assert.equal(cast(w, 'bridge', water), false)
  assert.equal(w.routeNotice, null)
  assert.equal(w.message, 'Worship the stone head to receive this spell.')
  w.shots.bridge = 4
  requestTutorial(w, 0x200000, 603)
  assert.equal(w.routeNotice.cell, ordinary)
  for (const serial of [2, 3]) {
    assert.equal(cast(w, 'bridge', water), false)
    assert.deepEqual(w.routeNotice, { flags: 0x8000, message: 597, serial, cell: 0xea02 })
    assert.equal(w.lastOrderCell, ordinary)
    assert.equal(w.mode, 'bridge')
    assert.equal(w.shots.bridge, 4)
    assert.equal(w.projectiles.length, 0)
    assert.deepEqual(w.messages, messages)
    assert.deepEqual(w.sounds, sounds)
    assert.equal(w.randomState, rng)
    assert.deepEqual(w.cosmeticRandom, cosmetic)
    assert.deepEqual(w.manaWorld.spells, stock)
  }
  requestTutorial(w, 0x200000, 603)
  assert.deepEqual(w.routeNotice, { flags: 0x200000, message: 603, serial: 4, cell: ordinary })
})

test('fixed warnings honor native suppression and do not consume history', () => {
  const w = position()
  for (const [owner, key, flag, show] of [
    [w.land, 'landFlags', 8, false],
    [w.land, 'landFlags', 0x2000000, false],
    [w.land, 'landFlags', 0x4000000, false],
    [w.manaWorld, 'gameFlags', 2, false],
    [w.messages, 'tutorialHistory', 0x8000, false],
    [w.messages, 'tutorialHistory', 0x8000000, true],
    [w.castingTribes[0], 'flags', 0x80000, false],
    [w.manaWorld, 'manaFlags', 8, true],
  ]) {
    const was = owner[key]
    owner[key] = (was ?? 0) | flag
    w.routeNotice = null
    const history = w.messages.tutorialHistory
    assert.equal(cast(w, 'bridge', water), false)
    assert.equal(w.routeNotice?.message, show ? 597 : undefined, key)
    assert.equal(w.messages.tutorialHistory, history)
    owner[key] = was
  }
  w.routeNotice = null
  assert.equal(cast(w, 'bridge', { x: -50, z: 13 }), false)
  assert.equal(w.routeNotice, null)
  assert.equal(w.shots.bridge, 4)
})

test('a current checkpoint keeps the fixed water cell separate from the last order', async () => {
  const store = createGameStore({ write: async () => true })
  store.startMission(1)
  const w = position(finishLevelStart(store.getWorld()))
  assert.equal(cast(w, 'bridge', water), false)
  const before = structuredClone(w.routeNotice)
  assert.equal(before.message, 597)
  assert.equal(await store.saveCheckpoint(), true)
  requestTutorial(w, 0x200000, 603)
  assert.equal(store.loadCheckpoint(), true)
  const after = store.getWorld()
  assert.equal(after.lastOrderCell, 0x5a5a)
  assert.deepEqual(after.routeNotice, before)
  assert.equal(after.shots.bridge, 4)
  store.restart()
  assert.equal(store.getWorld().routeNotice, null)
})

test('fixed modes 4 and 10 expire at three seconds of eligible tooltip visits', () => {
  for (const [id, expected] of [
    [597, waterText],
    [609, balloonText],
    [603, ROUTE_FAILURE_TEXT],
  ]) {
    for (const rate of [12, 24, 60]) {
      const t = createTooltip()
      showRouteTooltip(t, 0xea02, rate, id)
      assert.deepEqual(
        [t.target, t.text, t.remaining, t.flags, t.fixed],
        [0xea02, expected, 3 * rate, 8, 1]
      )
      for (let v = 1; v < 3 * rate; v++) {
        t.draw = 0
        assert.equal(stepTooltip(t, false, rate), true)
        assert.deepEqual(
          [t.target, t.text, t.remaining, t.draw],
          [0xea02, expected, 3 * rate - v, 1]
        )
      }
      assert.equal(stepTooltip(t, false, rate), true)
      assert.deepEqual([t.target, t.remaining, t.flags, t.fixed], [0, 0, 0, 0])
      assert.equal(stepTooltip(t, false, rate), false)
    }
  }
})

test('one canvas repaints 603, 597 and 609 on text changes at constant resolution', () => {
  let paints = 0
  const canvas = {
      dataset: {},
      getContext: () => ({
        drawImage() {},
        fillRect() {
          paints++
        },
      }),
    },
    ready = { complete: true, naturalWidth: 24 },
    screen = { width: 1024, height: 768 }
  const sizes = []
  for (const text of [ROUTE_FAILURE_TEXT, waterText, balloonText, waterText, ROUTE_FAILURE_TEXT]) {
    drawRouteTooltip(canvas, ready, ready, screen, text)
    sizes.push([canvas.width, canvas.height])
    drawRouteTooltip(canvas, ready, ready, screen, text)
    assert.equal(paints, sizes.length)
  }
  assert.deepEqual(sizes[0], [283, 45])
  assert.deepEqual(sizes[1], [175, 45])
  assert.notDeepEqual(sizes[1], sizes[2])
  assert.deepEqual(sizes[1], sizes[3])
  assert.deepEqual(sizes[0], sizes[4])
})

test('shared tooltip controller updates both the frame and accessible text on replacement', async t => {
  const f = await tooltipCallerFixture(t)
  const { world, scene, hut, api } = f,
    n = api.nativePosition(world, hut),
    cell = ((n.x >>> 8) & 254) | (n.y & 0xfe00)
  world.lastOrderCell = cell
  for (const [flags, id, expected] of [
    [0x200000, 603, ROUTE_FAILURE_TEXT],
    [0x8000, 597, waterText],
    [0x8000000, 609, balloonText],
    [0x200000, 603, ROUTE_FAILURE_TEXT],
  ]) {
    requestTutorial(world, flags, id, cell)
    f.frame()
    assert.equal(scene.tooltip.remaining, 71)
    assert.equal(scene.tooltip.text, expected)
    assert.equal(scene.tooltipElement.hidden, false)
    assert.equal(scene.tooltipCanvas.submissions.at(-1), expected)
  }
})
