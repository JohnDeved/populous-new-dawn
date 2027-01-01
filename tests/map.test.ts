import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../bridge/game.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { packedFiles } from './packs.ts'
import { Colours } from '../app/picture/colours.ts'
import { Dots } from '../app/picture/dots.ts'
import type { Flat } from '../app/picture/flat.ts'
import { shiftOf } from '../app/picture/map.ts'
import { Things } from '../app/picture/objects.ts'

// Near the edge of the map a dot comes in again at the other side
const inside = ([left, top]: [number, number]) => left > 10 && left < 90 && top > 10 && top < 86

test(
  'dots that are moved with the camera are where new ones would be',
  { skip: !isBuilt() || !isPacked() },
  async () => {
    const files = packedFiles()
    await files.load('core', 'mission 5')
    const game = new Game(readProgram(), { readFile: files.read })
    game.boot()
    game.start(5, 'single')
    game.turn()
    const colours = new Colours(game, files)
    colours.mission()
    const things = new Things(game)
    things.mission()
    /** Left and top of each dot. */
    let found: [number, number][] = []
    const flat = {
      clear: () => void (found = []),
      rectangle: (left: number, top: number) => void found.push([left, top]),
      picture: (_: number, left: number, top: number) => void found.push([left, top]),
    } as unknown as Flat
    const dots = new Dots({ game, colours, things, exact: false }, flat)
    // Over the edge of the world too
    const [from, to] = [
      { x: 65000, y: 300 },
      { x: 900, y: 64900 },
    ]
    dots.draw(from.x, from.y, 1)
    const before = found
    dots.draw(to.x, to.y, 1)
    const { right, down } = shiftOf(from, to)
    assert.ok(right > 2 && down > 1)
    let compared = 0
    for (const [i, [left, top]] of before.entries()) {
      if (!inside([left, top])) continue
      assert.ok(Math.abs(left - right - found[i]![0]) < 1e-6)
      assert.ok(Math.abs(top - down - found[i]![1]) < 1e-6)
      compared++
    }
    assert.ok(compared > 20, `only ${compared} dots`)
  }
)
