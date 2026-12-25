/**
 * Compares what our picture finds under the pointer with what the original found in the same
 * memory (judge/pointed.py): person, thing, ground, and the target that the rules make of it.
 *
 *     python judge/pointed.py .tools/game work/pointed      first: ask the original
 *     node judge/pointed.ts                                 all its scenes
 *     node judge/pointed.ts m1 view                         scenes whose name starts so
 *     node judge/pointed.ts m1 --all                        every difference
 */
import { existsSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Ground } from '../app/picture/ground.ts'
import { Pointer } from '../app/picture/pick.ts'
import { Records } from '../app/picture/records.ts'
import { Sprites } from '../app/picture/sprites.ts'
import type { Game } from '../game/game.ts'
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
/** `draw_mode` in the world view. Only the cell counts there. */
const GLOBE = 2
/** At the edge of a Stone Head whose shape changes: the original cuts the way between two shapes. */
const KNOWN = new Set(['build-tower-done 579 120'])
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
  const at = game.rules.address('mesh_render_bounds_related_array') + 4 * (row + 1)
  const { data } = game.rules
  return column >= data.getInt16(at, true) && column < data.getInt16(at + 2, true)
}

let [good, bad, known, lines, beyond, scenesSeen, time, picks] = [0, 0, 0, 0, 0, 0, 0, 0]
for (const { name, moment, stage } of scenes(positionals)) {
  const path = `${values.from}/${name}.json`
  if (!existsSync(path)) continue
  scenesSeen++
  const { game, banks, things } = stage
  const { globals, rules } = game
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
    if (globals.draw_mode === GLOBE) {
      const cell = pointed.ground && (pointed.ground.y & 0xff00) | (pointed.ground.x >> 8)
      if (row[4] && cell !== row[7]) same = false
      found.push(cell ?? 0)
    } else {
      game.point({ ...pointed, screen: { x, y } })
      const point = (at: number) => [
        rules.data.getUint16(at, true),
        rules.data.getUint16(at + 2, true),
      ]
      const more = [
        ...point(rules.address('pointer_point')),
        globals.ground_cell & 0xffff,
        rules.data.getUint16(rules.address('target_cell_x'), true),
        ...point(rules.address('target_point')),
      ]
      found.push(...more)
      const near = (i: number) =>
        Math.abs((((more[i]! - row[5 + i]!) & 0xffff) ^ 0x8000) - 0x8000) <= CLOSE
      if (row[4]) same &&= near(0) && near(1) && more[2] === row[7]
      if (row[4]) same &&= more[3] === row[8] && near(4) && near(5)
    }
    const { cell = 0 } = pointed.ground ?? {}
    if (same) good++
    else if (KNOWN.has(`${name} ${x} ${y}`)) known++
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
console.log(
  `${known} known, ${lines} times it hit a line, ${beyond} times we have land where it draws none`
)
console.log(
  `${scenesSeen} scenes, ${good} places agree, ${bad} differ, ${(time / picks).toFixed(3)} ms for each`
)
process.exitCode = bad || !scenesSeen ? 1 : 0
