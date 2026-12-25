// Needs `python original/build.py wasm`, but not the game itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, readProgram } from '../../game/built.ts'
import { Game } from '../../game/game.ts'
import { Box } from './box.ts'
import type { Ground } from './ground.ts'
import type { Sorted } from './sorted.ts'
import type { View } from './view.ts'

/** A view straight down on a flat world: a unit of the map is one of the screen. */
class Plan {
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

test(
  'the box covers its whole place once, however the camera is turned',
  { skip: !isBuilt() },
  () => {
    const game = new Game(readProgram())
    game.globals.pointer_tool = 9
    const { data } = game.rules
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
      const stage = { game, view: new Plan() as unknown as View, ground, sorted }
      new Box(stage, x => places.push(x)).draw(angle)
      const turn = (angle * Math.PI) / 1024
      const [x, y] = [TO.x - FROM.x, TO.y - FROM.y]
      const across = x * Math.cos(turn) - y * Math.sin(turn)
      const ahead = x * Math.sin(turn) + y * Math.cos(turn)
      assert.equal(places.length, 4)
      assert.ok(Math.abs(area - Math.abs(across * ahead)) < 1, `${area} at ${angle}`)
    }
  }
)
