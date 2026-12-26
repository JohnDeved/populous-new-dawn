// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Clock, SHOW_TURN, TURN } from '../game/clock.ts'
import { Game } from '../game/game.ts'
import { createFiles } from '../app/files/files.ts'
import { Moving } from '../app/picture/moving.ts'
import { Things } from '../app/picture/objects.ts'
import { way } from '../app/picture/view.ts'

const skip = !isBuilt() || !isPacked()
const PERSON = 1

for (const rate of [60, 144]) {
  test(`people start and stop evenly on the maps, ${rate} pictures`, { skip }, async () => {
    const files = createFiles(async name => new Response(readPack(name)))
    const game = new Game(readProgram(), { readFile: files.read })
    await files.load('core', 'mission 1')
    game.boot()
    game.start(1, 'single')
    const things = new Things(game)
    things.mission()
    const moving = new Moving({ game, things, exact: false })
    const clock = new Clock()
    /** By id: where he was in the picture before, and whether he stood in that turn. */
    let before = new Map<number, { x: number; y: number; stood: boolean }>()
    let starts = 0
    for (let picture = 0; picture < 8 * rate; picture++) {
      let turned = false
      for (const due of clock.advance((picture * 1000) / rate, () => 25)) {
        if (due === SHOW_TURN) {
          things.turn()
          turned = true
        } else {
          game.tick({ turn: due.turn })
          things.tick()
        }
      }
      const now: typeof before = new Map()
      game.each(({ address, id }) => {
        moving.locate(address, clock.turnPart)
        const { x, y } = moving
        const [dx, dy] = [things.dx[id]!, things.dy[id]!]
        now.set(id, { x, y, stood: !dx && !dy })
        const last = before.get(id)
        if (!last) return
        if (turned) {
          if (last.stood && (dx || dy)) starts++
          return
        }
        // Between two turns only his share of the way, whatever the memory says
        const share = 1000 / rate / TURN
        const far = Math.hypot(way(x - last.x), way(y - last.y))
        assert.ok(far <= Math.hypot(dx, dy) * share + 0.1, `person ${id}, picture ${picture}`)
      }, PERSON)
      before = now
    }
    assert.ok(starts > 10, `${starts} have started to walk`)
  })
}
