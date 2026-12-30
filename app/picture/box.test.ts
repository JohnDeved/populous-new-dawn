// Needs `python engine/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import type { Moment } from '../parts.ts'
import { Box } from './box.ts'
import type { Ground } from './ground.ts'
import type { Sorted } from './sorted.ts'
import type { View } from './view.ts'

/** A view straight down on a flat world: a unit of the map is one of the screen. */
class Plan {
  readonly shift = 0
  readonly found = { x: 0, y: 0, depth: 0, size: 1 }
  locate(x: number, y: number): boolean {
    Object.assign(this.found, { x, y: -y })
    return true
  }
}

const [FROM, TO] = [
  { x: 65000, y: 900 },
  { x: 67300, y: -1700 },
]
const FILL = 15
const WIDE = { panel: -Infinity, width: Infinity, height: Infinity }
/** The original's table of angles: 2048 in a circle, for 256 steps from 0 to 1. It is not in the build. */
const ANGLES = 0x5861b4

test(
  'the box covers its whole place once, however the camera is turned',
  { skip: !isBuilt() },
  () => {
    const game = new Game(readProgram())
    game.globals.pointer_tool = 9
    const { data } = game.engine
    for (let i = 0; i <= 256; i++) {
      data.setUint16(ANGLES + 2 * i, Math.round((Math.atan(i / 256) * 1024) / Math.PI), true)
    }
    const ends = [FROM.x, FROM.y, TO.x, TO.y]
    ends.forEach((end, i) =>
      data.setUint16(game.player.address + 0x8b3 + 2 * i, end & 0xffff, true)
    )
    for (const angle of [0, 300, 512, 900, 1500, 2047]) {
      let area = 0
      const corners: number[] = []
      let tile = 0
      const sorted = {
        begin: () => {},
        triangle: (number: number) => (tile = number),
        corner(_: number, corner: number, x: number, y: number) {
          corners[2 * corner] = x
          corners[2 * corner + 1] = y
          if (corner < 2 || tile !== FILL) return
          const [ax, ay, bx, by, cx, cy] = corners as [
            number,
            number,
            number,
            number,
            number,
            number,
          ]
          area += ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2
        },
      } as unknown as Sorted
      const ground = {
        bitsAt: (column: number, row: number) => (column + row) & 1,
      } as unknown as Ground
      const places: number[] = []
      const stage: ConstructorParameters<typeof Box>[0] = {
        game,
        view: new Plan() as unknown as View,
        ground,
        sorted,
      }
      const box = new Box(stage, x => places.push(x))
      const moment = { camera: { angle }, screen: WIDE } as Moment
      box.draw(moment)
      const [x, y] = [TO.x - FROM.x, TO.y - FROM.y]
      // The engine knows the diagonal by its angle in whole steps and a whole length
      const steps = Number(BigInt(game.engine.call('calc_angle', x, -y)) & 2047n)
      const turn = ((steps - angle) * Math.PI) / 1024
      const whole = Math.abs(Math.floor(Math.hypot(x, y)) ** 2 * Math.sin(turn) * Math.cos(turn))
      assert.equal(places.length, 4)
      assert.ok(Math.abs(area / whole - 1) < 0.0005, `${area} at ${angle}, not ${whole}`)

      // The pointer is farther than the engine knows
      const [before, shown] = [area, places.length]
      stage.boxEnd = { x: FROM.x + 2 * x, y: FROM.y + 2 * y }
      area = 0
      box.draw(moment)
      assert.ok(Math.abs(area / before - 4) < 0.05, `${area} at ${angle}, not 4 * ${before}`)
      // No side gets longer than in the engine
      stage.boxEnd = { x: FROM.x + 30_000, y: FROM.y + 30_000 }
      area = 0
      box.draw(moment)
      assert.ok(area <= 0x2800 ** 2 * 1.0005, `${area} at ${angle}`)
      assert.equal(places.length, 3 * shown)

      // In the middle of a tick no box begins: its start is still that of the last one
      const half = Object.create(game, { hasRead: { value: true } }) as Game
      new Box({ ...stage, game: half }, () => assert.fail()).draw(moment)
    }
  }
)
