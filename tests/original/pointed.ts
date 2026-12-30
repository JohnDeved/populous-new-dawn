/**
 * Compares what our picture finds under the pointer with what the original found in the same
 * memory (tests/original/pointed.py): person, thing, ground, and the target that the engine makes of it.
 *
 *     python tests/original/pointed.py .tools/game work/pointed      first: ask the original
 *     node tests/original/pointed.ts                                 all its scenes
 *     node tests/original/pointed.ts m1 view                         scenes whose name starts so
 *     node tests/original/pointed.ts m1 --all                        every difference
 */
import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Ground } from '../../app/picture/ground.ts'
import { Pointer } from '../../app/picture/pick.ts'
import { Records } from '../../app/picture/records.ts'
import { Sprites } from '../../app/picture/sprites.ts'
import type { Game } from '../../bridge/game.ts'
import { GLOBE } from '../../bridge/situation.ts'
import { files, scenes } from './scene.ts'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: 'string', default: 'work/pointed' },
    all: { type: 'boolean' },
  },
})
/** x, y, person, thing, ground or not, its point, its cell, cell of the target, its point. */
type Row = [number, number, number, number, number, ...number[]]

/** The points may differ by this, in units of the map: the original cuts more often. */
const CLOSE = 1
/** Side of a cell, and how far from it the original's point lies when it has hit a line. */
const [CELL, BESIDE] = [512, 64]

/**
 * The original rounds the corners of a triangle before it looks. At the horizon some shrink to a
 * line, and it finds a line everywhere along its way, also in the sky. We do not repeat that.
 */
function isLine([, , , , , x, y, cell]: Row): boolean {
  const beside = (point: number, start: number) => {
    const way = (((point - start) & 0xffff) ^ 0x8000) - 0x8000
    return way < -BESIDE || way > CELL + BESIDE
  }
  return beside(x!, (cell! & 0xfe) << 8) || beside(y!, cell! & 0xfe00)
}

/** Column or row in the original's window of 220 cells around the camera. */
const inWindow = (cells: number) => ((cells + 192) & 127) - 64 + 110

/** Does the original draw this cell? It has the first and last column of each row of 220 around the camera. */
function isDrawn(game: Game, x: number, y: number): boolean {
  const { camera_x, camera_y } = game.player
  const column = inWindow(x - (camera_x >> 9))
  const row = inWindow(y - (camera_y >> 9))
  const at = game.engine.address('mesh_render_bounds_related_array') + 4 * (row + 1)
  const { data } = game.engine
  return column >= data.getInt16(at, true) && column < data.getInt16(at + 2, true)
}

let [good, bad, lines, beyond, scenesSeen, time, picks] = [0, 0, 0, 0, 0, 0, 0]
for (const { name, moment, stage } of scenes(positionals)) {
  const path = `${values.from}/${name}.json`
  if (!existsSync(path)) continue
  scenesSeen++
  const { game, banks, things } = stage
  const { globals, engine } = game
  const ground = new Ground(game, files)
  ground.mission()
  const records = new Records(game, banks, things)
  records.update()
  new Sprites(stage).draw(moment)
  const pointer = new Pointer({ ...stage, ground, records })
  pointer.look(moment)
  const noise: string[] = []
  let wrong = 0
  for (const row of JSON.parse(readFileSync(path, 'utf8')) as Row[]) {
    const [x, y] = row
    const began = performance.now()
    const pointed = pointer.pick(x, y)
    time += performance.now() - began
    picks++
    const found = [pointed.person ?? 0, pointed.thing ?? 0, pointed.ground ? 1 : 0]
    let same = found.every((one, i) => one === row[2 + i])
    // Only the cell counts there
    if (globals.draw_mode === GLOBE) {
      const cell = pointed.ground && (pointed.ground.y & 0xff00) | (pointed.ground.x >> 8)
      if (row[4] && cell !== row[7]) same = false
      found.push(cell ?? 0)
    } else {
      game.point({ ...pointed, screen: { x, y } })
      const point = (at: number) => [
        engine.data.getUint16(at, true),
        engine.data.getUint16(at + 2, true),
      ]
      const more = [
        ...point(engine.address('pointer_point')),
        globals.ground_cell & 0xffff,
        engine.data.getUint16(engine.address('target_cell_x'), true),
        ...point(engine.address('target_point')),
      ]
      found.push(...more)
      const near = (i: number) =>
        Math.abs((((more[i]! - row[5 + i]!) & 0xffff) ^ 0x8000) - 0x8000) <= CLOSE
      if (row[4]) same &&= near(0) && near(1) && more[2] === row[7]
      if (row[4]) same &&= more[3] === row[8] && near(4) && near(5)
    }
    const { cell = 0 } = pointed.ground ?? {}
    if (same) good++
    else if (row[4] && isLine(row)) lines++
    // We draw more land than the original
    else if (cell && !isDrawn(game, (cell & 255) >> 1, cell >> 9)) beyond++
    else {
      wrong++
      noise.push(`  ${x} ${y}: the original ${row.slice(2).join(' ')}, we ${found.join(' ')}`)
    }
  }
  if (!wrong) continue
  bad += wrong
  console.log(`${name}: ${wrong} differ`)
  for (const line of noise.slice(0, values.all ? Infinity : 4)) console.log(line)
}
console.log(`${lines} times it hit a line, ${beyond} times we have land where it draws none`)
console.log(
  `${scenesSeen} scenes, ${good} places agree, ${bad} differ, ${(time / picks).toFixed(3)} ms for each`
)
process.exitCode = bad || !scenesSeen ? 1 : 0
