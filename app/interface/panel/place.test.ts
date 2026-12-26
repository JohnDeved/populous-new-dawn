import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enlarged, HEIGHT, PANEL, screenOf } from '../../screen.ts'
import { inPanel, movedBy } from './place.ts'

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

test('with a mouse a small window looks as in the original', () => {
  const { zoom, fold, panel } = screenOf({ width: 757, height: 248, ratio: 1 })
  assert.deepEqual([zoom, fold, panel], [1, 0, PANEL])
})
