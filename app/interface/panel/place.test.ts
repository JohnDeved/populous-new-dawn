import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cornerOf,
  enlarged,
  HEIGHT,
  pageOf,
  PANEL,
  panelOf,
  screenOf,
  WIDTH,
} from '../../screen.ts'
import { besideAt, inPanel, movedBy } from './place.ts'

const NOTCH = { left: 44, top: 0, right: 44, bottom: 21 }
const ROUND = { left: 0, top: 47, right: 0, bottom: 34 }
/** Phones and tablets, with the bars of the browser and without. */
const WINDOWS = [
  { width: 757, height: 248, ratio: 3 },
  { width: 780, height: 360, ratio: 3 },
  { width: 844, height: 390, ratio: 3 },
  { width: 844, height: 390, ratio: 3, edges: NOTCH },
  { width: 667, height: 280, ratio: 2, edges: NOTCH },
  { width: 390, height: 844, ratio: 3 },
  { width: 390, height: 844, ratio: 3, edges: ROUND },
  { width: 1180, height: 820, ratio: 2 },
].map(window => ({ ...window, fingers: true }))

test('all of the control panel is in the window, and large enough for fingers', () => {
  for (const window of WINDOWS) {
    const { edges = { left: 0, top: 0, right: 0, bottom: 0 } } = window
    const screen = enlarged(screenOf(window))
    const unit = screen.scale / screen.ratio
    assert.ok(unit > 0.7, `${window.width} x ${window.height}: ${unit}`)
    for (const [x, y] of [
      [0, 0],
      [PANEL, 0],
      [0, HEIGHT],
      [PANEL, HEIGHT],
    ] as const) {
      const by = movedBy(screen, y)
      const [right, down] = [(x + by.x) * unit, (y + by.y) * unit]
      assert.ok(right >= edges.left && down >= edges.top)
      assert.ok(right <= screen.panel * unit + 1e-6 && down <= window.height - edges.bottom + unit)
    }
    // Most of the window belongs to the world
    assert.ok(screen.panel < screen.width * 0.4, `${window.width}: ${screen.panel / screen.width}`)
  }
})

test('each place of the panel is found again, and what fills the rest has no buttons', () => {
  for (const window of WINDOWS) {
    const screen = enlarged(screenOf(window))
    for (let y = 0.5; y < HEIGHT; y += 7)
      for (let x = 0.5; x < PANEL; x += 7) {
        const by = movedBy(screen, y)
        assert.deepEqual(inPanel(screen, x + by.x, y + by.y), { x, y })
      }
    assert.equal(inPanel(screen, screen.panel + 1, 100), undefined)
    if (screen.fold)
      assert.deepEqual(inPanel(screen, screen.edges.left + 50, screen.height - 1), {
        x: 1,
        y: HEIGHT - 2,
      })
  }
})

test('a wide panel has the same part of any window as at 640 x 480, with the same buttons', () => {
  const others = [
    { width: 1280, height: 720, ratio: 1 },
    { width: 3440, height: 1440, ratio: 1 },
    { width: 1024, height: 768, ratio: 1 },
    { width: 800, height: 1000, ratio: 1 },
  ]
  for (const window of [...others, ...WINDOWS]) {
    const world = screenOf({ ...window, wide: true })
    const plain = screenOf(window)
    const large = enlarged(world)
    const screen = panelOf(large)
    // All but the panel stays as it is
    assert.deepEqual([world.scale, world.zoom, world.fold], [plain.scale, plain.zoom, plain.fold])
    if (!('fingers' in window)) assert.ok(Math.abs(world.panel / world.width - 100 / 640) < 1e-6)
    assert.ok(world.panel >= plain.panel - 1e-6 && world.panel < world.width * 0.4)
    for (let y = 0.5; y < HEIGHT; y += 31)
      for (let x = 0.5; x < PANEL; x += 7) {
        const at = besideAt(large, x, y)
        assert.ok(at.x < large.panel)
        const found = inPanel(screen, at.x / screen.across, at.y)!
        assert.ok(Math.abs(found.x - x) < 1e-6 && found.y === y)
      }
    assert.equal(inPanel(screen, (large.panel + 0.1) / screen.across, 100), undefined)
  }
})

test('a phone held sideways has a larger panel for a player who wants larger buttons', () => {
  for (const [width, height] of [
    [757, 348],
    [844, 390],
    [932, 430],
  ] as const) {
    const window = { width, height, ratio: 1, fingers: true }
    const [usual, wanted] = [screenOf(window), screenOf({ ...window, finger: 1.5 })]
    assert.equal(usual.fold, 0)
    assert.ok(wanted.fold > 0 && wanted.zoom > usual.zoom * 1.5, `${width}: ${wanted.zoom}`)
    assert.ok(wanted.panel <= wanted.width / 3 + 1e-6)
  }
})

test('with a mouse a small window looks as in the original', () => {
  const { zoom, fold, panel } = screenOf({ width: 757, height: 248, ratio: 1 })
  assert.deepEqual([zoom, fold, panel], [1, 0, PANEL])
})

test('the panel never takes more than a third of a phone', () => {
  for (const [width, height] of [
    [568, 320],
    [667, 331],
    [480, 260],
    [360, 300],
  ] as const) {
    const { panel, width: all } = screenOf({ width, height, ratio: 1, fingers: true })
    assert.ok(panel <= all / 3 + 1e-6, `${width} x ${height}: ${panel / all}`)
  }
})

test('a page of the menus is large enough for fingers, and all of it comes into the window', () => {
  const window = { width: 757, height: 248, ratio: 3, fingers: true }
  const screen = screenOf(window, { panel: 0 })
  const { below, scale } = pageOf(screen)
  assert.equal(scale / window.ratio, 1)
  assert.equal(cornerOf(pageOf(screen)).top, 0)
  const last = pageOf(screen, below)
  assert.equal(last.below, 0)
  assert.equal(cornerOf(last).top + HEIGHT, window.height)
  // Where all of it is large enough, and with a mouse, it stays as it is
  const others = [
    { ...window, height: 390 },
    { ...window, fingers: false },
  ].map(other => screenOf(other))
  for (const other of others) assert.equal(pageOf(other), other)
  // It never gets wider than the window
  const upright = pageOf(screenOf({ ...window, width: 390, height: 844 }))
  assert.ok(upright.width >= WIDTH - 1e-6 && !upright.below)
})
