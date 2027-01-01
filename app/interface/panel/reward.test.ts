import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../../bridge/game.ts'
import { enlarged, screenOf } from '../../screen.ts'
import { turning } from '../items.ts'
import { inOriginal, isDrawn, shift } from './reward.ts'

/** The judge sees only 640 x 480. */
const SCREENS = [
  { width: 640, height: 480 },
  { width: 853.3, height: 480 },
  { width: 640, height: 1138 },
].map(size => screenOf({ ...size, ratio: 1 }))

test('a reward flies through the middle of any screen to the same button', () => {
  for (const screen of SCREENS) {
    assert.deepEqual(shift(screen, 50), { x: 0, y: 0 })
    const middle = shift(screen, 370)
    assert.ok(Math.abs(370 + middle.x - (100 + screen.width) / 2) <= 1)
    assert.ok(Math.abs(240 + middle.y - screen.height / 2) <= 1)
  }
})

test('on a wide screen it ends on the same button of a wider panel', () => {
  for (const edges of [undefined, { left: 47, top: 0, right: 47, bottom: 21 }]) {
    const window = { width: 1280, height: 720, ratio: 1, wide: true }
    const screen = enlarged(screenOf(edges ? { ...window, edges, fingers: true } : window))
    for (const x of [0, 50, 100])
      assert.ok(Math.abs(x + shift(screen, x).x - (screen.panel - (100 - x) * screen.stretch)) <= 1)
    for (const x of [150, 400, 800]) {
      const start = inOriginal(screen, x, 250)
      assert.ok(Math.abs(start.x + shift(screen, start.x).x - x) <= 2)
    }
  }
})

test('a reward starts where the player sees it', () => {
  for (const screen of SCREENS) {
    for (const [x, y] of [
      [120, 30],
      [400, 250],
      [600, 460],
    ] as const) {
      const start = inOriginal(screen, x, y)
      const more = shift(screen, start.x)
      assert.ok(Math.abs(start.x + more.x - x) <= 2 && Math.abs(start.y + more.y - y) <= 2)
    }
  }
})

test('a reward is drawn up to 39 cells ahead, on a disc of land up to its edge', () => {
  const corners = new DataView(new ArrayBuffer(16))
  corners.setInt16(10, 39, true)
  // Where the camera stood and looked when the original began a flight at a reward, or did not
  for (const [x, y, angle, drawn] of [
    [768, 37632, 0, true],
    [768, 37120, 0, false],
    [51228, 45617, 300, true],
    [49598, 44377, 300, false],
    [46848, 57088, 512, true],
    [45824, 57088, 512, false],
    [17364, 47953, 1700, true],
    [19158, 46965, 1700, false],
  ] as const) {
    const game = {
      player: { camera_x: x, camera_y: y, camera_angle: angle },
      engine: { data: corners, address: () => 0 },
      view: () => ({ corners: 0, bounds_kind: 1 }),
    } as unknown as Game
    assert.equal(isDrawn(game, 768, 57088), drawn, `${x} ${y} ${angle}`)
    const near = { ...game, view: () => ({ corners: 0, bounds_kind: 0, draw_diameter: 50 }) }
    assert.equal(isDrawn(near as unknown as Game, 768, 57088), false)
  }
})

test('what flies turns the shorter way around, and arrives', () => {
  assert.equal(turning(2040, 8, 0.5), 2048)
  assert.equal(turning(8, 2040, 0.25) & 2047, 4)
  assert.equal(turning(1000, 100, 1), 100)
})

test('without a control panel a flight begins where it does with one', () => {
  for (const window of [
    { width: 640, height: 480, ratio: 1 },
    { width: 1920, height: 1080, ratio: 1 },
  ])
    assert.deepEqual(shift(screenOf(window, { panel: 0 }), 370), shift(screenOf(window), 370))
})
