// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { screenOf } from '../screen.ts'
import type { Banks } from './banks.ts'
import type { Ground } from './ground.ts'
import { Things } from './objects.ts'
import { Pointer } from './pick.ts'
import { Records } from './records.ts'
import { View } from './view.ts'

/** Normal, high and near. */
const VIEWS = [
  { preset: 0, curvature: 46000, scale: 40786, pitch: 1932, centreY: 16 },
  { preset: 2, curvature: 0, scale: 40000, pitch: 1732, centreY: 0 },
  { preset: 3, curvature: 46000, scale: 65000, pitch: 1932, centreY: 60 },
]

/** Hills of 300 units. */
const cornerAt = (column: number, row: number) => ((column * 7 + row * 5) % 4) * 100

test(
  'a place of the ground is found again where it is shown, in every view and window',
  { skip: !isBuilt() },
  () => {
    const game = new Game(readProgram())
    const things = new Things(game)
    const banks = {} as Banks
    const ground = { cornerAt, bitsAt: () => 0 } as unknown as Ground
    const view = new View(false)
    const records = new Records(game, banks, things)
    const pointer = new Pointer({ game, banks, things, records, ground, view, exact: false })
    let found = 0
    for (const [width, height] of [
      [640, 480],
      [1920, 1080],
      [3440, 1440],
    ] as const) {
      for (const preset of VIEWS) {
        const camera = {
          x: 100,
          y: 65000,
          angle: 300,
          centreX: 0,
          horizon: 195,
          globe: 0,
          ...preset,
        }
        const screen = screenOf({ width, height, ratio: 1 })
        const moment = { dt: 0, tickPart: 1, turnPart: 1, camera, screen }
        view.look(moment)
        pointer.look(moment)
        for (let i = 0; i < 200; i++) {
          const [x, y] = [
            screen.panel + 7 + ((i * 97) % (screen.width - 110)),
            250 + ((i * 41) % 220),
          ]
          const place = pointer.pick(x, y).ground
          assert.ok(place, `no ground at ${x} ${y}`)
          const [column, row] = [place.x >> 9, place.y >> 9]
          const [u, v] = [(place.x & 511) / 512, (place.y & 511) / 512]
          const [here, across] = [cornerAt(column, row), cornerAt(column + 1, row + 1)]
          const beside = v > u ? cornerAt(column, row + 1) : cornerAt(column + 1, row)
          const level = here + (across - beside) * Math.min(u, v) + (beside - here) * Math.max(u, v)
          const back = pointer.project(place.x, place.y, level)!
          // Straight across the triangle, so a little off
          assert.ok(Math.hypot(back.x - x, back.y - y) < 2, `${x} ${y} became ${back.x} ${back.y}`)
          found++
        }
      }
    }
    assert.equal(found, 1800)
  }
)
