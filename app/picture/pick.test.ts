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

/** Every twelfth column is sea. */
const isSea = (column: number) => (column & 127) % 12 === 0

test(
  'what is under a pointer that stays is found again as if it were new, also on land that changes and in waves',
  { skip: !isBuilt() },
  () => {
    const game = new Game(readProgram())
    const things = new Things(game)
    const banks = {} as Banks
    let [lift, wave, looks] = [0, 0, 0]
    const ground = {
      version: 0,
      moves: false,
      isSea,
      bitsAt: () => 0,
      cornerAt(column: number, row: number) {
        looks++
        return isSea(column) ? wave : cornerAt(column & 127, row & 127) + lift
      },
    }
    const view = new View(false)
    const records = new Records(game, banks, things)
    const stage = { game, banks, things, records, view, exact: false }
    const make = () => new Pointer({ ...stage, ground: ground as unknown as Ground })
    const camera = {
      x: 100,
      y: 65000,
      angle: 300,
      centreX: 0,
      horizon: 195,
      globe: 0,
      ...VIEWS[0]!,
    }
    const screen = screenOf({ width: 1280, height: 720, ratio: 1 })
    const pointer = make()
    /** The same as somebody finds who has never looked before, and how often it had to look at the land. */
    const look = (x: number, y: number, turned = 0) => {
      const moment = {
        dt: 0,
        tickPart: 1,
        turnPart: 1,
        screen,
        camera: { ...camera, angle: camera.angle + turned },
      }
      view.look(moment)
      const fresh = make()
      for (const one of [pointer, fresh]) one.look(moment)
      const right = fresh.pick(x, y)
      looks = 0
      assert.deepEqual(pointer.pick(x, y), right)
      return looks
    }
    for (const [x, y] of [
      [640, 400],
      [900, 300],
      [300, 600],
    ] as const) {
      const first = look(x, y)
      look(x, y)
      assert.ok(look(x, y) < first / 1.5, 'most of it is known')
      for (wave = 0; wave < 60; wave += 7) look(x, y)
      lift += 40
      ground.version++
      assert.ok(look(x, y) >= first / 1.2, 'the land is another one')
      look(x, y)
      ground.moves = true
      for (let i = 0; i < 4; i++, lift += 9) look(x, y)
      ground.moves = false
      ground.version++
      for (let i = 0; i < 3; i++) look(x, y)
      for (let i = 0; i < 3; i++) look(x, y, 20)
    }
  }
)
