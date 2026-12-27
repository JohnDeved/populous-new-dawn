import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enlarged, pageOf, screenOf } from './screen.ts'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-3, `${a} is not ${b}`)

test('whatever the player sees of the world, the interface keeps its size and place', () => {
  for (const [width, height, fingers] of [
    [640, 480, false],
    [2560, 1440, false],
    [3440, 1440, false],
    [844, 390, true],
    [390, 844, true],
    [1180, 820, true],
  ] as const) {
    const window = {
      width,
      height,
      ratio: 2,
      fingers,
      edges: { left: 47, top: 0, right: 47, bottom: 21 },
    }
    const usual = screenOf(window)
    for (const seen of [1.25, 1.6, 2]) {
      const now = screenOf(window, { seen })
      near(now.width, usual.width * seen)
      near(now.panel * now.scale, usual.panel * usual.scale)
      for (const its of [enlarged, pageOf]) {
        const [one, two] = [its(usual), its(now)]
        near(one.scale, two.scale)
        near(one.width, two.width)
        near(one.panel, two.panel)
        assert.equal(one.fold, two.fold)
      }
      assert.deepEqual(enlarged(now).edges, enlarged(usual).edges)
    }
  }
})
