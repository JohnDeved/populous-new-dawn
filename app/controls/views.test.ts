import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../../game/game.ts'
import type { Camera } from '../parts.ts'
import { Views } from './views.ts'

/** From `vconfig0.dat`: curvature, scale, pitch, centre and row of the horizon of each view. */
const RECORDS: Record<number, number[]> = {
  0: [46000, 40786, 1932, 16, 195],
  2: [0, 39250, 1732, 16, 0],
  3: [58800, 79186, 1988, 126, 343],
  4: [0, 17746, 1536, -16, 222],
  10: [35248, 40786, 1932, 0, 335],
  12: [0, 31570, 1732, 0, 0],
  13: [58800, 97106, 1988, 130, 500],
  14: [0, 17746, 1536, -16, 222],
  15: [35248, 40786, 1932, -77, 425],
  17: [0, 32594, 1732, 16, 222],
  18: [58800, 97106, 1988, 130, 640],
  19: [0, 17746, 1536, -16, 222],
}
const [NORMAL, HIGH, NEAR] = [0, 2, 3]
const [WIDE, UPRIGHT] = [3 / 4, 844 / 390]

const camera = ([curvature, scale, pitch, centreY, horizon]: number[]) =>
  ({ curvature, scale, pitch, centreY, horizon }) as Camera
const game = {
  rules: { address: () => 0 },
  sizeOf: () => 1,
  view(_: string, at: number) {
    const { centreY, horizon, ...record } = camera(RECORDS[at] ?? RECORDS[at % 5]!)
    return { ...record, centre_offset_y: centreY, horizon_row: horizon }
  },
} as unknown as Game

const near = (a: Camera, b: number[]) => {
  const { curvature, scale, pitch, centreY, horizon } = a
  for (const [i, value] of [curvature, scale, pitch, centreY, horizon].entries())
    assert.ok(Math.abs(value - b[i]!) < 1e-3, `${value} is not ${b[i]}`)
}
/** The horizon of a record in the units of `Camera`: from the middle of the picture as in 480 lines. */
const record = (number: number, lines: number) => {
  const [curvature, scale, pitch, centreY, row] = RECORDS[number]!
  return [curvature!, scale!, pitch!, centreY!, row! - lines / 2 + 240]
}

test('at the sizes of the original a view is the one of that resolution', () => {
  const views = new Views(game)
  for (const [seen, resolution, lines] of [
    [1.6, 10, 768],
    [2, 15, 1024],
  ] as const) {
    for (const view of [NORMAL, HIGH, NEAR]) {
      const shown = camera(RECORDS[view]!)
      assert.equal(views.widen(shown, seen, WIDE), seen)
      near(shown, record(resolution + view, lines))
    }
  }
})

test('on the way between two views it is on the way between those of that resolution', () => {
  const [from, to] = [record(15 + NORMAL, 1024), record(15 + NEAR, 1024)]
  const shown = camera(RECORDS[NORMAL]!.map((value, i) => (value + RECORDS[NEAR]![i]!) / 2))
  assert.equal(new Views(game).widen(shown, 2, WIDE), 2)
  near(
    shown,
    from.map((value, i) => (value + to[i]!) / 2)
  )
})

test('in an upright window only the high view shows less of the world', () => {
  const views = new Views(game)
  assert.equal(views.widen(camera(RECORDS[NORMAL]!), 2, UPRIGHT), 2)
  const seen = views.widen(camera(RECORDS[HIGH]!), 2, UPRIGHT)
  assert.ok(seen > 1 && seen < 1.3, String(seen))
})
